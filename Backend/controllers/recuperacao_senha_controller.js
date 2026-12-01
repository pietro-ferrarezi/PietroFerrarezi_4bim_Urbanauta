import { emitirRecuperacao, redefinirSenha } from "../services/recuperacao_senha.js";
import { emailRecuperacao, senhaValida } from "../services/regras_recuperacao.js";
import { VALIDADE_MIN } from "../services/codigos_email.js";
import { enviarCodigoRecuperacao } from "../services/email.js";

const mensagemGenerica = "Se houver uma conta ativa e confirmada com esse e-mail, enviaremos um código. Confira também o spam.";
const falha = (res, erro) => {
  console.error("Falha na recuperação:", erro.code || erro.name);
  return res.status(500).json({ message: "Não foi possível concluir a solicitação. Tente novamente." });
};

async function solicitar(req, res) {
  const email = emailRecuperacao(req.body?.email);
  if (!email) return res.status(400).json({ message: "Informe um e-mail válido." });
  try {
    const envio = await emitirRecuperacao(email);
    // Responde igual para contas inexistentes, inativas, não verificadas e limitadas.
    // O envio fora do ciclo de resposta evita expor o tempo do SMTP.
    res.status(202).json({ message: mensagemGenerica, retryAfter: 60 });
    if (envio) {
      void enviarCodigoRecuperacao(envio.email, envio.codigo, VALIDADE_MIN).catch(erro => {
        console.error("Falha SMTP de recuperação:", erro.code || erro.name);
      });
    }
  } catch (erro) { return falha(res, erro); }
}

async function redefinir(req, res) {
  const { email: bruto, codigo, senha } = req.body ?? {};
  const email = emailRecuperacao(bruto);
  if (!email || typeof codigo !== "string" || !/^\d{6}$/.test(codigo) || !senhaValida(senha)) {
    return res.status(400).json({ message: "Confira o e-mail, o código de seis dígitos e a senha (mínimo de 8 caracteres e máximo de 72 bytes)." });
  }
  try {
    if (!(await redefinirSenha(email, codigo, senha))) {
      return res.status(400).json({ message: "Código inválido, expirado ou sem tentativas restantes. Confira o código ou solicite outro." });
    }
    // Nenhuma sessão autenticada é criada pela recuperação. A versão anterior
    // da senha deixa de ser aceita pelo middleware, inclusive em outros dispositivos.
    return res.json({ message: "Senha redefinida! Entre com sua nova senha." });
  } catch (erro) { return falha(res, erro); }
}
export default { solicitar, redefinir };
