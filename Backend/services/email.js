import nodemailer from "nodemailer";

let transporte;

function configuracao() {
  const { SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS, SMTP_FROM } = process.env;
  const port = Number(SMTP_PORT || 587);
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS || !SMTP_FROM ||
      !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("SMTP não configurado. Confira o .env.");
  }
  const secure = SMTP_SECURE === "true" || (SMTP_SECURE !== "false" && port === 465);
  return { host: SMTP_HOST, port, secure, requireTLS: !secure,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
    connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000 };
}

export async function enviarEmail({ to, subject, text, html }) {
  transporte ??= nodemailer.createTransport(configuracao());
  const info = await transporte.sendMail({
    from: process.env.SMTP_FROM,
    to: { address: to, name: "" },
    subject, text, html,
    disableFileAccess: true, disableUrlAccess: true
  });
  if (!info.accepted?.length) throw new Error("Destinatário não aceito pelo SMTP.");
  return info;
}

export function enviarCodigo(email, codigo, minutos) {
  return enviarEmail({
    to: email,
    subject: "Urbanauta | Confirme seu e-mail",
    text: "A cidade não muda sozinha.\n\nSeu código de confirmação é: " + codigo +
      "\nEle expira em " + minutos + " minutos. Não compartilhe este código.\n" +
      "Se você não solicitou o cadastro, ignore esta mensagem.",
    html: '<div style="background:#f5f3ee;padding:28px;font-family:Arial,sans-serif;color:#0a0a0c">' +
      '<div style="max-width:480px;margin:auto;background:#fff;border:1px solid #0a0a0c">' +
      '<div style="background:#0a0a0c;color:#fff;padding:20px;font-weight:bold;font-size:24px"><span style="color:#73f600">URBAN</span>AUTA</div>' +
      '<div style="padding:24px"><p style="font-size:12px;font-weight:bold">IDENTIDADE / 01</p>' +
      '<h1 style="font-size:26px">A CIDADE NÃO MUDA SOZINHA.</h1><p>Confirme seu e-mail para fazer parte.</p>' +
      '<p style="background:#73f600;padding:16px;text-align:center;font-size:32px;font-weight:bold;letter-spacing:6px">' + codigo + '</p>' +
      '<p>O código expira em ' + minutos + ' minutos. Não compartilhe com ninguém.</p>' +
      '<p style="font-size:12px;color:#59585f">Não solicitou o cadastro? Ignore esta mensagem.</p></div></div></div>'
  });
}

export function enviarCodigoRecuperacao(email, codigo, minutos) {
  return enviarEmail({
    to: email,
    subject: "Urbanauta | Recupere sua senha",
    text: "A cidade continua esperando por você.\n\nSeu código de recuperação é: " + codigo +
      "\nEle expira em " + minutos + " minutos e só pode ser usado uma vez. Não compartilhe.\n" +
      "Se você não solicitou a recuperação, ignore este e-mail. Sua senha não foi alterada.",
    html: '<div style="background:#f5f3ee;padding:28px;font-family:Arial,sans-serif;color:#0a0a0c">' +
      '<div style="max-width:480px;margin:auto;background:#fff;border:1px solid #0a0a0c">' +
      '<div style="background:#0a0a0c;color:#fff;padding:20px;font-weight:bold;font-size:24px"><span style="color:#73f600">URBAN</span>AUTA</div>' +
      '<div style="padding:24px"><p style="font-size:12px;font-weight:bold">IDENTIDADE / RECUPERAÇÃO</p>' +
      '<h1 style="font-size:26px">A CIDADE CONTINUA ESPERANDO POR VOCÊ.</h1><p>Use o código abaixo para definir uma nova senha e retomar sua jornada.</p>' +
      '<p style="background:#73f600;padding:16px;text-align:center;font-size:32px;font-weight:bold;letter-spacing:6px">' + codigo + '</p>' +
      '<p>Válido por ' + minutos + ' minutos e para um único uso. Nunca compartilhe este código.</p>' +
      '<p style="font-size:12px;color:#59585f">Não solicitou a recuperação? Ignore este e-mail. Sua senha continua a mesma.</p></div></div></div>'
  });
}
