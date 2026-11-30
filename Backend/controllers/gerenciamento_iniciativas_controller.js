import { pool } from "../database.js";

const idValido = valor => /^\d+$/.test(String(valor)) && Number(valor) > 0 && Number(valor) <= 2147483647;
const numero = valor => idValido(valor) ? Number(valor) : null;
const gerente = req => [req.session.userId, req.gestor.administrador];

// Administrador: todas as iniciativas. Colaborador: apenas onde está em Responsavel_Iniciativa.
const acessoIniciativa = `($2::boolean OR EXISTS (
  SELECT 1 FROM Responsavel_Iniciativa ri
  JOIN Colaborador c ON c.id_colaborador = ri.id_colaborador
  JOIN Voluntario v ON v.id_voluntario = c.id_voluntario
  WHERE ri.id_iniciativa = i.id_iniciativa AND v.id_usuario = $1
))`;
// Administração e vínculo de projeto seguem a mesma política usada pelo CRUD de Projetos.
const acessoProjeto = `($2::boolean OR EXISTS (
  SELECT 1 FROM Colaborador c JOIN Voluntario v ON v.id_voluntario = c.id_voluntario
  WHERE c.id_colaborador = p.id_colaborador_criador AND v.id_usuario = $1
))`;

const falha = (res, err) => {
  console.error("Gerenciamento de iniciativas:", err);
  if (err.code === "23503") return res.status(409).json({ message: "Existem registros relacionados ou uma referência não é válida." });
  if (["23514", "22001", "22007", "22008"].includes(err.code)) return res.status(400).json({ message: "Confira os limites, datas e valores informados." });
  return res.status(500).json({ message: "Erro interno no gerenciamento de iniciativas." });
};

function validar(body) {
  const titulo = typeof body?.titulo === "string" ? body.titulo.trim() : "";
  const descricao = typeof body?.descricao === "string" ? body.descricao.trim() : "";
  const localizacao = typeof body?.localizacao === "string" ? body.localizacao.trim() : "";
  const inicio = typeof body?.data_inicio === "string" ? body.data_inicio.trim() : "";
  const fim = typeof body?.data_fim === "string" ? body.data_fim.trim() : "";
  const vagas = Number(body?.vagas);
  const projeto = numero(body?.id_projeto);
  const estado = numero(body?.id_estado);
  const formato = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
  if (!titulo || titulo.length > 100 || descricao.length > 500 || !localizacao || localizacao.length > 500 ||
      !formato.test(inicio) || (fim && !formato.test(fim)) ||
      !Number.isInteger(vagas) || vagas < 1 || vagas > 2147483647 || !projeto || !estado ||
      Number.isNaN(Date.parse(inicio)) || (fim && (Number.isNaN(Date.parse(fim)) || fim < inicio))) return null;
  return { titulo, descricao, localizacao, inicio, fim: fim || null, vagas, projeto, estado };
}

async function projetos(req, res) {
  res.set("Cache-Control", "private, no-store");
  try {
    const [lista, estados] = await Promise.all([
      pool.query(`SELECT p.id_projeto AS id, p.titulo AS nome FROM Projeto p
        WHERE ${acessoProjeto} ORDER BY p.titulo`, gerente(req)),
      pool.query(`SELECT id_estado_ativ AS id, nome FROM Estado_Atividade ORDER BY id_estado_ativ`)
    ]);
    return res.json({ projetos: lista.rows, estados: estados.rows });
  } catch (e) { return falha(res, e); }
}

async function listar(req, res) {
  res.set("Cache-Control", "private, no-store");
  try {
    const { rows } = await pool.query(`
      SELECT i.id_iniciativa, i.titulo, i.descricao, i.localizacao,
        to_char(i.data_inicio, 'YYYY-MM-DD"T"HH24:MI') AS data_inicio,
        to_char(i.data_fim, 'YYYY-MM-DD"T"HH24:MI') AS data_fim,
        i.vagas, i.id_projeto, i.id_estado, p.titulo AS projeto, e.nome AS estado,
        COUNT(mi.id_manifestacao) FILTER (WHERE mi.id_estado = 1)::int AS pendentes,
        COUNT(mi.id_manifestacao) FILTER (WHERE mi.id_estado = 2)::int AS aceitas,
        COUNT(mi.id_manifestacao) FILTER (WHERE mi.id_estado = 3)::int AS negadas
      FROM Iniciativa i
      JOIN Projeto p ON p.id_projeto = i.id_projeto
      JOIN Estado_Atividade e ON e.id_estado_ativ = i.id_estado
      LEFT JOIN Manifestacao_Interesse mi ON mi.id_iniciativa = i.id_iniciativa
      WHERE ${acessoIniciativa}
      GROUP BY i.id_iniciativa, p.titulo, e.nome
      ORDER BY i.data_inicio DESC, i.id_iniciativa DESC
    `, gerente(req));
    return res.json({ iniciativas: rows });
  } catch (e) { return falha(res, e); }
}

async function criar(req, res) {
  const d = validar(req.body);
  if (!d) return res.status(400).json({ message: "Confira título, descrição, localização, datas, vagas, projeto e estado." });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows: autor } = await client.query(`SELECT c.id_colaborador FROM Colaborador c
      JOIN Voluntario v ON v.id_voluntario = c.id_voluntario WHERE v.id_usuario = $1`, [req.session.userId]);
    if (!autor.length) { await client.query("ROLLBACK"); return res.status(403).json({ message: "Sua conta precisa estar vinculada a um colaborador." }); }
    const { rows: perm } = await client.query(`SELECT p.id_projeto FROM Projeto p
      WHERE p.id_projeto = $3 AND ${acessoProjeto}`, [...gerente(req), d.projeto]);
    if (!perm.length) { await client.query("ROLLBACK"); return res.status(403).json({ message: "Você não pode criar atividades neste projeto." }); }
    const { rows: estados } = await client.query("SELECT 1 FROM Estado_Atividade WHERE id_estado_ativ = $1", [d.estado]);
    if (!estados.length) { await client.query("ROLLBACK"); return res.status(400).json({ message: "Estado inválido." }); }
    const { rows } = await client.query(`INSERT INTO Iniciativa
      (titulo, descricao, localizacao, data_inicio, data_fim, vagas, id_projeto, id_estado)
      VALUES ($1,$2,$3,$4::timestamp,$5::timestamp,$6,$7,$8) RETURNING id_iniciativa`,
      [d.titulo,d.descricao,d.localizacao,d.inicio,d.fim,d.vagas,d.projeto,d.estado]);
    await client.query(`INSERT INTO Responsavel_Iniciativa (id_iniciativa,id_colaborador) VALUES ($1,$2)`,
      [rows[0].id_iniciativa,autor[0].id_colaborador]);
    await client.query("COMMIT");
    return res.status(201).json({ message: "Atividade criada e vinculada à sua responsabilidade.", id_iniciativa: rows[0].id_iniciativa });
  } catch (e) { await client.query("ROLLBACK"); return falha(res,e); }
  finally { client.release(); }
}

async function editar(req, res) {
  const id = numero(req.params.id), d = validar(req.body);
  if (!id || !d) return res.status(400).json({ message: "ID ou informações inválidas." });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows: perm } = await client.query(`SELECT i.id_iniciativa FROM Iniciativa i
      WHERE i.id_iniciativa = $3 AND ${acessoIniciativa} FOR UPDATE OF i`, [...gerente(req),id]);
    if (!perm.length) { await client.query("ROLLBACK"); return res.status(404).json({ message: "Atividade não encontrada ou sem permissão." }); }
    const { rows: proj } = await client.query(`SELECT p.id_projeto FROM Projeto p
      WHERE p.id_projeto = $3 AND ${acessoProjeto}`, [...gerente(req),d.projeto]);
    if (!proj.length) { await client.query("ROLLBACK"); return res.status(403).json({ message: "Você não pode vincular a atividade a esse projeto." }); }
    const { rows: atual } = await client.query("SELECT id_projeto FROM Iniciativa WHERE id_iniciativa = $1", [id]);
    if (atual[0].id_projeto !== d.projeto) {
      const { rows: depend } = await client.query("SELECT 1 FROM Manifestacao_Interesse WHERE id_iniciativa = $1 LIMIT 1", [id]);
      if (depend.length) { await client.query("ROLLBACK"); return res.status(409).json({ message: "Não é possível mudar de projeto uma atividade com manifestações registradas." }); }
    }
    const { rows: ocupadas } = await client.query("SELECT COUNT(*)::int AS total FROM Manifestacao_Interesse WHERE id_iniciativa = $1 AND id_estado = 2", [id]);
    if (d.vagas < ocupadas[0].total) { await client.query("ROLLBACK"); return res.status(409).json({ message: `Já existem ${ocupadas[0].total} solicitações aceitas. Aumente o número de vagas.` }); }
    await client.query(`UPDATE Iniciativa SET titulo=$1, descricao=$2, localizacao=$3,
      data_inicio=$4::timestamp, data_fim=$5::timestamp, vagas=$6, id_projeto=$7, id_estado=$8
      WHERE id_iniciativa=$9`, [d.titulo,d.descricao,d.localizacao,d.inicio,d.fim,d.vagas,d.projeto,d.estado,id]);
    await client.query("COMMIT");
    return res.json({ message: "Atividade atualizada." });
  } catch(e) { await client.query("ROLLBACK"); return falha(res,e); }
  finally { client.release(); }
}

async function excluir(req,res) {
  const id = numero(req.params.id);
  if (!id) return res.status(400).json({ message: "ID inválido." });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query(`SELECT i.id_iniciativa FROM Iniciativa i
      WHERE i.id_iniciativa=$3 AND ${acessoIniciativa} FOR UPDATE OF i`, [...gerente(req),id]);
    if (!rows.length) { await client.query("ROLLBACK"); return res.status(404).json({message:"Atividade não encontrada ou sem permissão."}); }
    const deps = await client.query("SELECT 1 FROM Manifestacao_Interesse WHERE id_iniciativa=$1 LIMIT 1", [id]);
    if (deps.rowCount) { await client.query("ROLLBACK"); return res.status(409).json({ message: "A atividade possui manifestações. Não é possível excluí-la e perder esse histórico." }); }
    await client.query("DELETE FROM Responsavel_Iniciativa WHERE id_iniciativa=$1", [id]);
    await client.query("DELETE FROM Iniciativa WHERE id_iniciativa=$1", [id]);
    await client.query("COMMIT");
    return res.json({ message: "Atividade excluída." });
  } catch(e) { await client.query("ROLLBACK"); return falha(res,e); }
  finally { client.release(); }
}

async function manifestacoes(req,res) {
  const id = numero(req.params.id);
  if (!id) return res.status(400).json({ message: "ID inválido." });
  res.set("Cache-Control", "private, no-store");
  try {
    const perm = await pool.query(`SELECT i.id_iniciativa, i.vagas FROM Iniciativa i
      WHERE i.id_iniciativa=$3 AND ${acessoIniciativa}`, [...gerente(req),id]);
    if (!perm.rowCount) return res.status(404).json({ message: "Atividade não encontrada ou sem permissão." });
    const { rows } = await pool.query(`SELECT mi.id_manifestacao, mi.id_estado, em.nome AS estado,
      mi.data, u.id_usuario, u.nome, u.email
      FROM Manifestacao_Interesse mi JOIN Voluntario v ON v.id_voluntario=mi.id_voluntario
      JOIN Usuario u ON u.id_usuario=v.id_usuario
      JOIN Estado_Manifestacao em ON em.id_estado_manis=mi.id_estado
      WHERE mi.id_iniciativa=$1 ORDER BY mi.id_estado, mi.data, mi.id_manifestacao`, [id]);
    return res.json({ manifestacoes: rows, vagas: perm.rows[0].vagas, aceitas: rows.filter(x=>x.id_estado===2).length });
  } catch(e) { return falha(res,e); }
}

// Bloqueio na linha da iniciativa serializa decisões concorrentes e impede superar as vagas.
async function decidir(req,res) {
  const id = numero(req.params.id), manifestacaoId=numero(req.params.manifestacaoId);
  const acao = req.body?.acao;
  if (!id || !manifestacaoId || !["aceitar", "negar"].includes(acao)) return res.status(400).json({message:"Solicitação ou ação inválida."});
  const client=await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows: iniciativa } = await client.query(`SELECT i.id_iniciativa, i.vagas FROM Iniciativa i
      WHERE i.id_iniciativa=$3 AND ${acessoIniciativa} FOR UPDATE OF i`, [...gerente(req),id]);
    if (!iniciativa.length) { await client.query("ROLLBACK"); return res.status(404).json({message:"Atividade não encontrada ou sem permissão."}); }
    const {rows: manis}=await client.query(`SELECT id_manifestacao FROM Manifestacao_Interesse
      WHERE id_manifestacao=$1 AND id_iniciativa=$2 AND id_estado=1 FOR UPDATE`,[manifestacaoId,id]);
    if (!manis.length) { await client.query("ROLLBACK"); return res.status(409).json({message:"Esta solicitação não está mais pendente."}); }
    if (acao==="aceitar") {
      const {rows:[ocupacao]}=await client.query(`SELECT COUNT(*)::int AS total FROM Manifestacao_Interesse
        WHERE id_iniciativa=$1 AND id_estado=2`,[id]);
      if (ocupacao.total>=iniciativa[0].vagas) { await client.query("ROLLBACK"); return res.status(409).json({message:"Todas as vagas já estão preenchidas."}); }
    }
    await client.query(`UPDATE Manifestacao_Interesse SET id_estado=$1 WHERE id_manifestacao=$2`,[acao==="aceitar"?2:3,manifestacaoId]);
    await client.query("COMMIT");
    return res.json({message:acao==="aceitar"?"Solicitação aceita.":"Solicitação negada."});
  } catch(e) {await client.query("ROLLBACK");return falha(res,e);} finally {client.release();}
}

async function aceitarPendentes(req,res) {
  const id=numero(req.params.id);
  if (!id) return res.status(400).json({message:"ID inválido."});
  const client=await pool.connect();
  try {
    await client.query("BEGIN");
    const {rows: iniciativas}=await client.query(`SELECT i.id_iniciativa, i.vagas FROM Iniciativa i
      WHERE i.id_iniciativa=$3 AND ${acessoIniciativa} FOR UPDATE OF i`,[...gerente(req),id]);
    if (!iniciativas.length) {await client.query("ROLLBACK");return res.status(404).json({message:"Atividade não encontrada ou sem permissão."});}
    const {rows:[ocupacao]}=await client.query(`SELECT COUNT(*)::int AS total FROM Manifestacao_Interesse
      WHERE id_iniciativa=$1 AND id_estado=2`,[id]);
    const restantes=Math.max(0,iniciativas[0].vagas-ocupacao.total);
    if (!restantes) {await client.query("ROLLBACK");return res.status(409).json({message:"Não há vagas disponíveis para aprovar novas solicitações."});}
    const {rows: atualizadas}=await client.query(`WITH escolhidas AS (
        SELECT id_manifestacao FROM Manifestacao_Interesse
        WHERE id_iniciativa=$1 AND id_estado=1
        ORDER BY data ASC,id_manifestacao ASC LIMIT $2 FOR UPDATE
      )
      UPDATE Manifestacao_Interesse mi SET id_estado=2
      FROM escolhidas e WHERE mi.id_manifestacao=e.id_manifestacao
      RETURNING mi.id_manifestacao`,[id,restantes]);
    await client.query("COMMIT");
    return res.json({message:`${atualizadas.length} solicitação(ões) aceita(s).`,aceitas:atualizadas.length});
  } catch(e) {await client.query("ROLLBACK");return falha(res,e);} finally {client.release();}
}

export default {projetos,listar,criar,editar,excluir,manifestacoes,decidir,aceitarPendentes};
