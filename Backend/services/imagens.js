import sharp from "sharp";
import { mkdir, stat, rename, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";

const raiz = fileURLToPath(new URL("../../Frontend/public/uploads/", import.meta.url));
const formatos = new Set(["jpeg", "png", "webp"]);
const configuracoes = {
  perfis: { width: 256, height: 256, fit: "cover" },
  projetos: { width: 1600, height: 1000, fit: "inside", withoutEnlargement: true }
};

function destino(tipo, id) {
  if (!Object.hasOwn(configuracoes, tipo) || !Number.isSafeInteger(Number(id)) ||
      Number(id) <= 0 || Number(id) > 2147483647) throw new Error("Identificador de imagem inválido.");
  const nome = Number(id) + ".webp";
  return { pasta: path.join(raiz, tipo), arquivo: path.join(raiz, tipo, nome), url: "/uploads/" + tipo + "/" + nome };
}

export async function urlImagem(tipo, id) {
  const d = destino(tipo, id);
  try {
    const info = await stat(d.arquivo);
    return info.isFile() ? d.url + "?v=" + Math.trunc(info.mtimeMs) : null;
  } catch (erro) {
    if (erro.code === "ENOENT") return null;
    throw erro;
  }
}

export async function converterImagem(tipo, buffer) {
  if (!Object.hasOwn(configuracoes, tipo)) throw new Error("Tipo de imagem inválido.");
  const erroImagem = () => Object.assign(new Error("Envie uma imagem JPEG, PNG ou WebP válida, de até 20 megapixels, sem animação."), { status: 400 });
  if (!Buffer.isBuffer(buffer) || buffer.length === 0 || buffer.length > 5 * 1024 * 1024) throw erroImagem();
  try {
    const imagem = sharp(buffer, { limitInputPixels: 20_000_000, failOn: "error" });
    const meta = await imagem.metadata();
    if (!formatos.has(meta.format) || (meta.pages || 1) > 1 || !meta.width || !meta.height) throw erroImagem();
    return await imagem.rotate().resize(configuracoes[tipo]).webp({ quality: 85 }).toBuffer();
  } catch { throw erroImagem(); }
}

export async function salvarImagem(tipo, id, webp) {
  const d = destino(tipo, id);
  await mkdir(d.pasta, { recursive: true });
  // Arquivo temporário único + rename atômico: o avatar anterior não fica parcialmente gravado.
  const temp = path.join(d.pasta, "." + randomUUID() + ".tmp");
  try {
    await writeFile(temp, webp, { flag: "wx", mode: 0o644 });
    await rename(temp, d.arquivo);
  } finally {
    await unlink(temp).catch(erro => { if (erro.code !== "ENOENT") console.error("Falha ao limpar imagem temporária:", erro.code); });
  }
  return urlImagem(tipo, id);
}

export async function apagarImagem(tipo, id) {
  try { await unlink(destino(tipo, id).arquivo); }
  catch (erro) { if (erro.code !== "ENOENT") throw erro; }
}
