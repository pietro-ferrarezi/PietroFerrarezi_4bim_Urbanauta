import bcrypt from "bcrypt";
import { urlImagem } from "../services/imagens.js";
import { pool } from "../database.js";
import { emitirCodigo, confirmarCodigo } from "../services/verificacao_email.js";

const PENDENCIA_MS = 30 * 60 * 1000;
const erroInterno = (res, err) => {
  console.error("Erro na conta:", err.code || err.name);
  return res.status(500).json({ message: "Erro interno no servidor." });
};

function regenerar(req) {
  return new Promise((resolve, reject) => req.session.regenerate(err => err ? reject(err) : resolve()));
}
function salvar(req) {
  return new Promise((resolve, reject) => req.session.save(err => err ? reject(err) : resolve()));
}
async function iniciarPendencia(req, id, senhaVersao = 0) {
  await regenerar(req);
  req.session.verificacao = { id, senhaVersao, expiraEm: Date.now() + PENDENCIA_MS };
  await salvar(req);
}
async function iniciarSessao(req, id, senhaVersao = 0) {
  await regenerar(req);
  req.session.userId = id;
  req.session.senhaVersao = senhaVersao;
  await salvar(req);
}
function pendencia(req) {
  const p = req.session?.verificacao;
  return p?.id && p.expiraEm > Date.now() ? p.id : null;
}
function semPendencia(res) {
  return res.status(401).json({ message: "Sessão de confirmação expirada. Entre com sua senha novamente." });
}
const emailValido = email => /^[^\s@<>,;:"\\]+@[^\s@<>,;:"\\]+\.[^\s@<>,;:"\\]+$/.test(email) && email.length <= 254;

const auth = async (req, res) => {
  const { email, pass } = req.body ?? {};
  if (typeof email !== "string" || typeof pass !== "string" ||
      !email.trim() || !pass || email.length > 254 || Buffer.byteLength(pass) > 72) {
    return res.status(400).json({ message: "E-mail e senha inválidos." });
  }
  try {
    const { rows: [user] } = await pool.query(
      "SELECT * FROM Usuario WHERE email=$1", [email.trim().toLowerCase()]);
    if (!user || !(await bcrypt.compare(pass, user.senha))) {
      return res.status(401).json({ message: "Credenciais inválidas." });
    }
    if (!user.ativo) return res.status(403).json({ message: "Esta conta está desativada." });
    if (!user.email_verificado_em) {
      await iniciarPendencia(req, user.id_usuario, user.senha_versao);
      return res.status(202).json({ verificarEmail: true, message: "Confirme seu e-mail para entrar." });
    }
    await iniciarSessao(req, user.id_usuario, user.senha_versao);
    return res.json({ message: "Login realizado com sucesso", user: { id: user.id_usuario, nome: user.nome, email: user.email } });
  } catch (err) { return erroInterno(res, err); }
};

const logout = (req, res) => {
  req.session.destroy(err => {
    if (err) return erroInterno(res, err);
    res.clearCookie("connect.sid", { path: "/" });
    return res.json({ message: "Logout realizado" });
  });
};

const me = async (req, res) => {
  try {
    const { rows: [usuario] } = await pool.query(
      `SELECT u.id_usuario AS id, u.nome, u.email,
        EXISTS (SELECT 1 FROM Colaborador c WHERE c.id_voluntario=v.id_voluntario) AS colaborador,
        EXISTS (SELECT 1 FROM Administrador a WHERE a.id_voluntario=v.id_voluntario) AS administrador
        FROM Usuario u INNER JOIN Voluntario v ON v.id_usuario=u.id_usuario
        WHERE u.id_usuario=$1 AND u.ativo AND u.email_verificado_em IS NOT NULL`,
      [req.session.userId]);
    if (!usuario) return res.status(401).json({ message: "Usuário não encontrado" });
    return res.json({ ...usuario, avatar_url: await urlImagem('perfis', usuario.id) });
  } catch (err) { return erroInterno(res, err); }
};

const cadastrarVoluntario = async (req, res) => {
  const { nome, email, pass } = req.body ?? {};
  if (typeof nome !== "string" || !nome.trim() || nome.trim().length > 100 ||
      typeof email !== "string" || !emailValido(email.trim().toLowerCase()) ||
      typeof pass !== "string" || pass.length < 8 || Buffer.byteLength(pass) > 72) {
    return res.status(400).json({ message: "Informe nome, e-mail válido e senha de pelo menos 8 caracteres (até 72 bytes)." });
  }
  let id;
  try {
    const senhaHash = await bcrypt.hash(pass, 12);
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const { rows: [usuario] } = await client.query(
        "INSERT INTO Usuario(nome,email,senha) VALUES($1,$2,$3) RETURNING id_usuario",
        [nome.trim(), email.trim().toLowerCase(), senhaHash]);
      id = usuario.id_usuario;
      await client.query("INSERT INTO Voluntario(id_usuario) VALUES($1)", [id]);
      await client.query("COMMIT");
    } catch (err) {
      await client.query("ROLLBACK");
      if (err.code === "23505") return res.status(409).json({ message: "E-mail já cadastrado. Entre para continuar a confirmação, se necessário." });
      throw err;
    } finally { client.release(); }

    // Uma sessão provisória não contém userId e não acessa rotas autenticadas.
    await iniciarPendencia(req, id);
    let resultado;
    try { resultado = await emitirCodigo(id); }
    catch (err) {
      console.error("Falha na emissão:", err.code || err.name);
      resultado = { estado: "falha_envio" };
    }
    return res.status(202).json({
      verificarEmail: true, enviado: resultado.estado === "enviado",
      message: resultado.estado === "enviado" ? "Código enviado." :
        "Conta criada, mas não foi possível enviar o código. Tente reenviar."
    });
  } catch (err) { return erroInterno(res, err); }
};

const statusVerificacao = async (req, res) => {
  const id = pendencia(req);
  if (!id) return semPendencia(res);
  try {
    const { rows: [user] } = await pool.query(
      "SELECT email FROM Usuario WHERE id_usuario=$1 AND ativo AND email_verificado_em IS NULL", [id]);
    if (!user) return semPendencia(res);
    return res.json({ email: user.email });
  } catch (err) { return erroInterno(res, err); }
};

const reenviar = async (req, res) => {
  const id = pendencia(req);
  if (!id) return semPendencia(res);
  try {
    const r = await emitirCodigo(id);
    if (r.estado === "limite") {
      res.set("Retry-After", String(r.retryAfter));
      return res.status(429).json({ message: "Aguarde antes de solicitar outro código.", retryAfter: r.retryAfter });
    }
    if (r.estado === "indisponivel") return semPendencia(res);
    if (r.estado === "falha_envio") return res.status(503).json({ message: "Não foi possível enviar o e-mail. Tente novamente depois." });
    return res.json({ message: "Novo código enviado. O anterior não é mais válido.", retryAfter: 60 });
  } catch (err) { return erroInterno(res, err); }
};

const verificarEmail = async (req, res) => {
  const id = pendencia(req);
  if (!id) return semPendencia(res);
  const { codigo } = req.body ?? {};
  if (typeof codigo !== "string" || !/^\d{6}$/.test(codigo)) {
    return res.status(400).json({ message: "Informe os seis dígitos do código." });
  }
  try {
    const estado = await confirmarCodigo(id, codigo);
    if (estado === "indisponivel") return semPendencia(res);
    if (estado === "expirado") return res.status(410).json({ message: "Código expirado. Solicite outro." });
    if (estado === "bloqueado") return res.status(429).json({ message: "Limite de tentativas atingido. Solicite outro código." });
    if (estado === "incorreto") return res.status(400).json({ message: "Código incorreto." });
    await iniciarSessao(req, id, req.session.verificacao?.senhaVersao ?? 0);
    return res.json({ message: "E-mail confirmado. Bem-vindo ao Urbanauta!" });
  } catch (err) { return erroInterno(res, err); }
};

export default { auth, logout, me, cadastrarVoluntario, statusVerificacao, reenviar, verificarEmail };
