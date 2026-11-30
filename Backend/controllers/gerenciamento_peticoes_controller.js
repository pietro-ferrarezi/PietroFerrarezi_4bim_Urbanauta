import { pool } from "../database.js";

const idValido = (v) =>
  /^\d+$/.test(String(v)) && Number(v) > 0 && Number(v) <= 2147483647;

function validar(body) {
  const titulo = typeof body?.titulo === "string" ? body.titulo.trim() : "";
  const lead = typeof body?.lead === "string" ? body.lead.trim() : "";
  const descricao =
    typeof body?.descricao === "string" ? body.descricao.trim() : "";
  const meta = Number(body?.meta_assinatura);
  if (
    !titulo ||
    titulo.length > 100 ||
    lead.length > 150 ||
    descricao.length > 500 ||
    !Number.isInteger(meta) ||
    meta < 1 ||
    meta > 2147483647
  )
    return null;
  return { titulo, lead, descricao, meta };
}

function erro(res, e) {
  console.error("Erro no gerenciamento de petições:", e);
  if (e.code === "23503")
    return res.status(409).json({
      message:
        "Esta petição possui registros vinculados e não pode ser excluída.",
    });
  if (e.code === "23514" || e.code === "22001")
    return res
      .status(400)
      .json({ message: "Valores fora dos limites permitidos." });
  return res.status(500).json({ message: "Erro interno do servidor." });
}

async function listar(req, res) {
  res.set("Cache-Control", "private, no-store");
  try {
    const { rows } = await pool.query(
      `
      SELECT p.id_peticao, p.titulo, p.lead, p.descricao, p.meta_assinatura,
             p.data_criacao, p.id_colaborador_criador,
             (SELECT COUNT(*)::int FROM Assinatura a WHERE a.id_peticao = p.id_peticao) AS qtd_assinaturas
      FROM Peticao p
      WHERE p.ativo = TRUE AND ($2::boolean OR EXISTS (
        SELECT 1 FROM Colaborador c JOIN Voluntario v ON v.id_voluntario = c.id_voluntario
        WHERE c.id_colaborador = p.id_colaborador_criador AND v.id_usuario = $1
    ))
      ORDER BY p.data_criacao DESC, p.id_peticao DESC
    `,
      [req.session.userId, req.gestor.administrador],
    );
    return res.json({ peticoes: rows });
  } catch (e) {
    return erro(res, e);
  }
}

async function criar(req, res) {
  const dados = validar(req.body);
  if (!dados)
    return res.status(400).json({
      message: "Confira o título, a descrição e a meta de assinaturas.",
    });
  try {
    const { rows } = await pool.query(
      `
      INSERT INTO Peticao (titulo, lead, descricao, meta_assinatura, data_criacao, id_colaborador_criador)
      SELECT $1, $2, $3, $4, NOW(), c.id_colaborador
      FROM Colaborador c JOIN Voluntario v ON v.id_voluntario = c.id_voluntario
      WHERE v.id_usuario = $5
      RETURNING id_peticao
    `,
      [
        dados.titulo,
        dados.lead,
        dados.descricao,
        dados.meta,
        req.session.userId,
      ],
    );
    if (!rows.length)
      return res.status(403).json({
        message:
          "Para criar uma petição, sua conta precisa estar cadastrada como colaborador.",
      });
    return res.status(201).json({
      message: "Petição criada com sucesso!",
      id_peticao: rows[0].id_peticao,
    });
  } catch (e) {
    return erro(res, e);
  }
}

async function editar(req, res) {
  if (!idValido(req.params.id))
    return res.status(400).json({ message: "ID inválido." });
  const dados = validar(req.body);
  if (!dados)
    return res.status(400).json({
      message: "Confira o título, a descrição e a meta de assinaturas.",
    });
  try {
    const { rows } = await pool.query(
      `
      UPDATE Peticao p
      SET titulo=$1, lead=$2, descricao=$3, meta_assinatura=$4
      WHERE p.id_peticao=$5 AND p.ativo = TRUE AND (
        $7::boolean OR EXISTS (
          SELECT 1 FROM Colaborador c JOIN Voluntario v ON v.id_voluntario=c.id_voluntario
          WHERE c.id_colaborador=p.id_colaborador_criador AND v.id_usuario=$6
        )
      )
      RETURNING p.id_peticao
    `,
      [
        dados.titulo,
        dados.lead,
        dados.descricao,
        dados.meta,
        Number(req.params.id),
        req.session.userId,
        req.gestor.administrador,
      ],
    );
    if (!rows.length)
      return res.status(404).json({
        message: "Petição não encontrada ou sem permissão para editar.",
      });
    return res.json({ message: "Petição atualizada com sucesso!" });
  } catch (e) {
    return erro(res, e);
  }
}

async function excluir(req, res) {
  const id = req.params.id;
  if (!idValido(id)) return res.status(400).json({ message: "ID inválido." });
  try {
    // Não apaga assinaturas. Exclui apenas se a petição não possuir assinaturas vinculadas.
    const resultado = await pool.query(
      `
    UPDATE Peticao p
    SET ativo = FALSE
    WHERE p.id_peticao = $1
      AND p.ativo = TRUE
      AND (
        $3::boolean
        OR EXISTS (
          SELECT 1
          FROM Colaborador c
          JOIN Voluntario v
            ON v.id_voluntario = c.id_voluntario
          WHERE c.id_colaborador = p.id_colaborador_criador
            AND v.id_usuario = $2
        )
      )
    RETURNING p.id_peticao
`,
      [id, req.session.userId, req.gestor.administrador],
    );
    if (resultado.rowCount === 0) {
      return res.status(404).json({
        message: "Petição não encontrada ou sem permissão.",
      });
    }

    return res.status(200).json({
      message: "Petição arquivada com sucesso!",
    });
  } catch (e) {
    return erro(res, e);
  }
}

export default { listar, criar, editar, excluir };
