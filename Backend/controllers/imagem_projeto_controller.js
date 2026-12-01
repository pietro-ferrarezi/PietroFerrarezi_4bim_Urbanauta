import { pool } from "../database.js";
import { converterImagem, salvarImagem, apagarImagem } from "../services/imagens.js";

function idValido(id) { return /^\d+$/.test(String(id)) && Number(id) > 0 && Number(id) <= 2147483647; }
const filtro = `SELECT p.id_projeto FROM Projeto p WHERE p.id_projeto=$1 AND
  ($3::boolean OR EXISTS (SELECT 1 FROM Colaborador c JOIN Voluntario v ON v.id_voluntario=c.id_voluntario
    WHERE c.id_colaborador=p.id_colaborador_criador AND v.id_usuario=$2))`;
const parametros = req => [Number(req.params.id), req.session.userId, req.gestor.administrador];
function indisponivel(res) { return res.status(404).json({ message: "Projeto não encontrado ou sem permissão." }); }
function falha(res, erro) {
  console.error("Erro de imagem do projeto:", erro.code || erro.name);
  return res.status(erro.status || 500).json({ message: erro.status === 400 ? erro.message : "Não foi possível alterar a imagem." });
}
async function autorizar(req, res, next) {
  if (!idValido(req.params.id)) return res.status(400).json({message:"ID inválido."});
  try {
    if (!(await pool.query(filtro, parametros(req))).rowCount) return indisponivel(res);
    return next();
  } catch (erro) { return falha(res, erro); }
}
async function alterar(req, res, remover) {
  let client;
  try {
    const webp = remover ? null : await converterImagem("projetos", req.file.buffer);
    client = await pool.connect();
    await client.query("BEGIN");
    // Revalida a autorização após a conversão; impede upload em projeto excluído.
    if (!(await client.query(filtro + " FOR UPDATE OF p", parametros(req))).rowCount) {
      await client.query("ROLLBACK");
      return indisponivel(res);
    }
    const id = Number(req.params.id);
    let url = null;
    if (remover) await apagarImagem("projetos", id);
    else url = await salvarImagem("projetos", id, webp);
    await client.query("COMMIT");
    return res.json({ message: remover ? "Foto removida." : "Foto atualizada.", imagem_url: url });
  } catch (erro) {
    if (client) await client.query("ROLLBACK").catch(() => {});
    return falha(res, erro);
  } finally { client?.release(); }
}
export default { autorizar, enviar: (req,res) => alterar(req,res,false), remover: (req,res) => alterar(req,res,true) };
