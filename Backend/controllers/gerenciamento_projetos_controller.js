import { pool } from "../database.js";
import { urlImagem, apagarImagem } from "../services/imagens.js";

const validoId = (valor) =>
  /^\d+$/.test(String(valor)) &&
  Number(valor) > 0 &&
  Number(valor) <= 2147483647;

async function meuColaborador(userId) {
  const { rows } = await pool.query(
    `
    SELECT c.id_colaborador
    FROM Colaborador c
    JOIN Voluntario v ON v.id_voluntario = c.id_voluntario
    WHERE v.id_usuario = $1
  `,
    [userId],
  );
  return rows[0]?.id_colaborador ?? null;
}

function validar(body) {
  const titulo = typeof body?.titulo === "string" ? body.titulo.trim() : "";
  const lead = typeof body?.lead === "string" ? body.lead.trim() : "";
  const descricao =
    typeof body?.descricao === "string" ? body.descricao.trim() : "";
  const categoria = Number(body?.id_categoria);
  const estado = Number(body?.id_estado);
  if (
    !titulo ||
    titulo.length > 100 ||
    !lead ||
    lead.length > 150 ||
    descricao.length > 500 ||
    !validoId(categoria) ||
    !validoId(estado)
  )
    return null;
  return { titulo, lead, descricao, categoria, estado };
}

function erroServidor(res, erro, operacao) {
  console.error(`Erro ao ${operacao} projeto:`, erro);
  if (erro.code === "23503")
    return res
      .status(409)
      .json({
        message:
          "Categoria ou estado inválido, ou registro possui dependências.",
      });
  if (erro.code === "23514")
    return res
      .status(400)
      .json({ message: "Dados fora dos limites permitidos." });
  return res.status(500).json({ message: "Erro interno do servidor." });
}

const listar = async (req, res) => {
  res.set("Cache-Control", "private, no-store");
  try {
    const { rows } = await pool.query(
      `
      SELECT p.id_projeto, p.titulo, p.lead, p.descricao, p.id_categoria, p.id_estado,
             c.nome AS categoria, e.nome AS estado, p.id_colaborador_criador,
             (SELECT COUNT(*)::int FROM Iniciativa i WHERE i.id_projeto = p.id_projeto) AS total_atividades
      FROM Projeto p
      JOIN Categoria c ON c.id_categoria = p.id_categoria
      JOIN Estado_Atividade e ON e.id_estado_ativ = p.id_estado
      WHERE $2::boolean OR p.id_colaborador_criador IN (
        SELECT co.id_colaborador FROM Colaborador co
        JOIN Voluntario v ON v.id_voluntario = co.id_voluntario
        WHERE v.id_usuario = $1
      )
      ORDER BY p.id_projeto DESC
    `,
      [req.session.userId, req.gestor.administrador],
    );
    return res.json({ projetos: await Promise.all(rows.map(async p => ({ ...p, imagem_url: await urlImagem("projetos", p.id_projeto) }))) });
  } catch (erro) {
    return erroServidor(res, erro, "listar");
  }
};

const opcoes = async (req, res) => {
  res.set("Cache-Control", "private, no-store");
  try {
    const [categorias, estados] = await Promise.all([
      pool.query(
        "SELECT id_categoria AS id, nome FROM Categoria ORDER BY nome",
      ),
      pool.query(
        "SELECT id_estado_ativ AS id, nome FROM Estado_Atividade ORDER BY id_estado_ativ",
      ),
    ]);
    return res.json({ categorias: categorias.rows, estados: estados.rows });
  } catch (erro) {
    return erroServidor(res, erro, "consultar opções de");
  }
};

const criar = async (req, res) => {
  const dados = validar(req.body);
  if (!dados)
    return res
      .status(400)
      .json({ message: "Confira os campos e seus limites." });
  try {
    const colaboradorId = await meuColaborador(req.session.userId);
    // Projeto exige FK para Colaborador. Administrador sem registro em Colaborador não pode criá-lo.
    if (!colaboradorId)
      return res
        .status(403)
        .json({
          message:
            "Seu usuário precisa estar cadastrado como colaborador para criar projetos.",
        });
    const { rows } = await pool.query(
      `
      INSERT INTO Projeto (titulo, lead, descricao, id_categoria, id_estado, id_colaborador_criador)
      VALUES ($1, $2, $3, $4, $5, $6) RETURNING id_projeto
    `,
      [
        dados.titulo,
        dados.lead,
        dados.descricao,
        dados.categoria,
        dados.estado,
        colaboradorId,
      ],
    );
    return res
      .status(201)
      .json({
        message: "Projeto criado com sucesso!",
        id_projeto: rows[0].id_projeto,
      });
  } catch (erro) {
    return erroServidor(res, erro, "criar");
  }
};

const editar = async (req, res) => {
  if (!validoId(req.params.id))
    return res.status(400).json({ message: "ID inválido." });
  const dados = validar(req.body);
  if (!dados)
    return res
      .status(400)
      .json({ message: "Confira os campos e seus limites." });
  try {
    const { rows } = await pool.query(
      `
      UPDATE Projeto p SET titulo=$1, lead=$2, descricao=$3, id_categoria=$4, id_estado=$5
      WHERE p.id_projeto=$6 AND ($8::boolean OR p.id_colaborador_criador IN (
        SELECT c.id_colaborador FROM Colaborador c JOIN Voluntario v ON v.id_voluntario=c.id_voluntario
        WHERE v.id_usuario=$7
      )) RETURNING p.id_projeto
    `,
      [
        dados.titulo,
        dados.lead,
        dados.descricao,
        dados.categoria,
        dados.estado,
        Number(req.params.id),
        req.session.userId,
        req.gestor.administrador,
      ],
    );
    if (!rows.length)
      return res
        .status(404)
        .json({
          message: "Projeto não encontrado ou sem permissão para editar.",
        });
    return res.json({ message: "Projeto atualizado com sucesso!" });
  } catch (erro) {
    return erroServidor(res, erro, "editar");
  }
};

const excluir = async (req, res) => {
  if (!validoId(req.params.id))
    return res.status(400).json({ message: "ID inválido." });
  try {
    const { rows } = await pool.query(
      `
      DELETE FROM Projeto p WHERE p.id_projeto=$1 AND ($3::boolean OR p.id_colaborador_criador IN (
        SELECT c.id_colaborador FROM Colaborador c JOIN Voluntario v ON v.id_voluntario=c.id_voluntario
        WHERE v.id_usuario=$2
      )) RETURNING p.id_projeto
    `,
      [Number(req.params.id), req.session.userId, req.gestor.administrador],
    );
    if (!rows.length)
      return res
        .status(404)
        .json({
          message: "Projeto não encontrado ou sem permissão para excluir.",
        });
    // O projeto já foi excluído. Não transforme eventual falha de limpeza em erro de exclusão.
    await apagarImagem("projetos", rows[0].id_projeto).catch(erro => console.error("Falha ao limpar imagem do projeto:", erro.code || erro.name));
    return res.json({ message: "Projeto excluído." });
  } catch (erro) {
    if (erro.code === "23503")
      return res.status(409).json({
        message:
          "Este projeto possui atividades vinculadas e não pode ser excluído. Gerencie essas atividades primeiro.",
      });
    return erroServidor(res, erro, "excluir");
  }
};

export default { listar, opcoes, criar, editar, excluir };
