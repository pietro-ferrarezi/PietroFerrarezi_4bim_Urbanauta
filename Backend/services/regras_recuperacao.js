import { hashCodigo, codigoConfere, LIMITE_TENTATIVAS } from "./codigos_email.js";

export function emailRecuperacao(valor) {
  if (typeof valor !== "string") return null;
  const email = valor.trim().toLowerCase();
  return email.length <= 254 && /^[^\s@<>,;:"\\]+@[^\s@<>,;:"\\]+\.[^\s@<>,;:"\\]+$/.test(email) ? email : null;
}

export function senhaValida(senha) {
  return typeof senha === "string" && senha.length >= 8 && Buffer.byteLength(senha) <= 72;
}

// Mesmo segredo do e-mail, mas domínio criptográfico distinto.
export function hashRecuperacao(id, codigo, segredo) {
  return hashCodigo("recuperacao:" + id, codigo, segredo);
}

export function avaliarCodigoRecuperacao(id, codigo, registro, agora = Date.now(), segredo) {
  if (!registro || registro.utilizado_em || new Date(registro.expira_em).getTime() <= agora ||
      registro.tentativas >= LIMITE_TENTATIVAS) return "indisponivel";
  return codigoConfere("recuperacao:" + id, codigo, registro.codigo_hash, segredo) ? "valido" : "incorreto";
}
