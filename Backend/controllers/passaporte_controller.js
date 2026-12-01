import bcrypt from "bcrypt";
import { pool } from "../database.js";
import { calcularJornada } from "../services/jornada.js";
import { converterImagem, salvarImagem, apagarImagem, urlImagem } from "../services/imagens.js";

function falha(res, erro) {
  console.error("Erro no Passaporte:", erro.code || erro.name);
  return res.status(erro.status || 500).json({ message: erro.status === 400 ? erro.message : "Não foi possível concluir a operação." });
}
async function consultar(req, res) {
  try {
    const id = req.session.userId;
    const { rows: [usuario] } = await pool.query(`
      SELECT u.id_usuario AS id, u.nome, u.email, u.criado_em, u.email_verificado_em,
        v.id_voluntario, EXISTS (SELECT 1 FROM Colaborador c WHERE c.id_voluntario=v.id_voluntario) AS colaborador,
        EXISTS (SELECT 1 FROM Administrador a WHERE a.id_voluntario=v.id_voluntario) AS administrador
      FROM Usuario u JOIN Voluntario v ON v.id_usuario=u.id_usuario
      WHERE u.id_usuario=$1 AND u.ativo AND u.email_verificado_em IS NOT NULL
    `, [id]);
    if (!usuario) return res.status(401).json({ message: "Conta indisponível." });
    const [inscricoes, assinaturas, avatar] = await Promise.all([
      pool.query(`
        SELECT m.id_manifestacao, m.data AS inscrito_em, m.id_estado AS id_estado_manifestacao,
          em.nome AS estado_manifestacao, i.id_iniciativa, i.titulo AS iniciativa, i.localizacao,
          i.data_inicio, p.id_projeto, p.titulo AS projeto, c.id_categoria, c.nome AS categoria,
          pa.id_estado AS id_estado_participacao, ep.nome AS estado_participacao, pa.data_confirmacao
        FROM Manifestacao_Interesse m JOIN Iniciativa i ON i.id_iniciativa=m.id_iniciativa
        JOIN Projeto p ON p.id_projeto=i.id_projeto JOIN Categoria c ON c.id_categoria=p.id_categoria
        JOIN Estado_Manifestacao em ON em.id_estado_manis=m.id_estado
        LEFT JOIN Participacao pa ON pa.id_manifestacao=m.id_manifestacao
        LEFT JOIN Estado_Participacao ep ON ep.id_estado_part=pa.id_estado
        WHERE m.id_voluntario=$1 ORDER BY m.data DESC, m.id_manifestacao DESC
      `, [usuario.id_voluntario]),
      pool.query(`
        SELECT a.id_peticao, p.titulo, p.ativo, a.data FROM Assinatura a
        JOIN Peticao p ON p.id_peticao=a.id_peticao
        WHERE a.id_voluntario=$1 ORDER BY a.data DESC, a.id_peticao DESC
      `, [usuario.id_voluntario]),
      urlImagem("perfis", id)
    ]);
    const jornada = calcularJornada(inscricoes.rows, assinaturas.rows);
    return res.json({ usuario: { ...usuario, avatar_url: avatar }, ...jornada,
      inscricoes: inscricoes.rows, assinaturas: assinaturas.rows });
  } catch (erro) { return falha(res, erro); }
}
async function editarNome(req, res) {
  const nome = typeof req.body?.nome === "string" ? req.body.nome.trim() : "";
  if (!nome || nome.length > 100) return res.status(400).json({ message: "Informe um nome de 1 a 100 caracteres." });
  try {
    const { rows: [usuario] } = await pool.query("UPDATE Usuario SET nome=$1 WHERE id_usuario=$2 AND ativo AND email_verificado_em IS NOT NULL RETURNING nome", [nome, req.session.userId]);
    if (!usuario) return res.status(401).json({ message: "Conta indisponível." });
    return res.json({ message: "Nome atualizado.", nome: usuario.nome });
  } catch (erro) { return falha(res, erro); }
}
async function editarAvatar(req, res) {
  try {
    const webp = await converterImagem("perfis", req.file.buffer);
    const url = await salvarImagem("perfis", req.session.userId, webp);
    return res.json({ message: "Foto atualizada.", avatar_url: url });
  } catch (erro) { return falha(res, erro); }
}
async function removerAvatar(req, res) {
  try {
    await apagarImagem("perfis", req.session.userId);
    return res.json({ message: "Foto removida.", avatar_url: null });
  } catch (erro) { return falha(res, erro); }
}
async function desativar(req, res) {
  const senha = req.body?.senha;
  if (typeof senha !== "string" || !senha || Buffer.byteLength(senha) > 72) return res.status(400).json({ message: "Confirme sua senha." });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // Serializa desativações concorrentes: não deixa a administração sem um membro ativo.
    await client.query("SELECT pg_advisory_xact_lock(867521)");
    const { rows: [usuario] } = await client.query(`
      SELECT u.senha, EXISTS (SELECT 1 FROM Voluntario v JOIN Administrador a ON a.id_voluntario=v.id_voluntario WHERE v.id_usuario=u.id_usuario) AS administrador
      FROM Usuario u WHERE u.id_usuario=$1 AND u.ativo AND u.email_verificado_em IS NOT NULL FOR UPDATE OF u
    `, [req.session.userId]);
    if (!usuario || !(await bcrypt.compare(senha, usuario.senha))) {
      await client.query("ROLLBACK");
      return res.status(403).json({ message: "Senha incorreta ou conta indisponível." });
    }
    if (usuario.administrador) {
      const { rows: [outros] } = await client.query(`
        SELECT COUNT(*)::int AS total FROM Administrador a JOIN Voluntario v ON v.id_voluntario=a.id_voluntario
        JOIN Usuario u ON u.id_usuario=v.id_usuario WHERE u.id_usuario<>$1 AND u.ativo AND u.email_verificado_em IS NOT NULL
      `, [req.session.userId]);
      if (!outros.total) {
        await client.query("ROLLBACK");
        return res.status(409).json({ message: "A última conta administradora ativa não pode ser desativada. Primeiro habilite outra administração." });
      }
    }
    await client.query("UPDATE Usuario SET ativo=FALSE WHERE id_usuario=$1", [req.session.userId]);
    await client.query("COMMIT");
    // Mesmo se destruir a sessão falhar, o middleware rejeitará esta conta.
    req.session.destroy(erro => {
      if (erro) console.error("Falha ao encerrar sessão:", erro.code || erro.name);
      res.clearCookie("connect.sid", { path: "/" });
      return res.json({ message: "Conta desativada. Seu histórico foi preservado." });
    });
  } catch (erro) { await client.query("ROLLBACK"); return falha(res, erro); }
  finally { client.release(); }
}
export default { consultar, editarNome, editarAvatar, removerAvatar, desativar };
