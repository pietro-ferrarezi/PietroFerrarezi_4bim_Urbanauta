import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

export const VALIDADE_MIN = 10;
export const LIMITE_TENTATIVAS = 5;
export const LIMITE_ENVIOS = 5;
export const INTERVALO_ENVIO_SEG = 60;

export function gerarCodigo() {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

export function hashCodigo(id, codigo, secret = process.env.EMAIL_CODE_SECRET) {
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new Error("EMAIL_CODE_SECRET precisa ter pelo menos 32 bytes.");
  }
  return createHmac("sha256", secret)
    .update(String(id) + ":" + codigo)
    .digest("hex");
}

export function codigoConfere(id, codigo, hash, secret) {
  if (typeof codigo !== "string" || !/^\d{6}$/.test(codigo) ||
      typeof hash !== "string" || !/^[a-f0-9]{64}$/.test(hash)) return false;
  return timingSafeEqual(
    Buffer.from(hashCodigo(id, codigo, secret), "hex"),
    Buffer.from(hash, "hex")
  );
}

export function avaliarEnvio(registro, agora = Date.now()) {
  if (!registro) return { permitido: true, reiniciarJanela: true };
  const ultimo = new Date(registro.criado_em).getTime();
  const inicio = new Date(registro.janela_envio_em).getTime();
  const espera = Math.ceil((ultimo + INTERVALO_ENVIO_SEG * 1000 - agora) / 1000);
  if (espera > 0) return { permitido: false, retryAfter: espera };
  const janela = Math.ceil((inicio + 3_600_000 - agora) / 1000);
  if (janela > 0 && registro.envios_na_janela >= LIMITE_ENVIOS) {
    return { permitido: false, retryAfter: janela };
  }
  return { permitido: true, reiniciarJanela: janela <= 0 };
}
