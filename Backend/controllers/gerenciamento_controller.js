import { pool } from "../database.js";

// Contagens e pendências são sempre calculadas pelo servidor, considerando o papel do usuário.
async function resumo(req, res) {
  res.set("Cache-Control", "private, no-store");
  const userId = req.session.userId;
  const admin = req.gestor.administrador;
  try {
    const indicadores = await pool.query(
      `
      WITH meus_colaboradores AS (
        SELECT c.id_colaborador
        FROM Colaborador c
        JOIN Voluntario v ON v.id_voluntario = c.id_voluntario
        WHERE v.id_usuario = $1
      ),
      projetos_visiveis AS (
        SELECT p.id_projeto FROM Projeto p
        WHERE $2::boolean OR p.id_colaborador_criador IN (SELECT id_colaborador FROM meus_colaboradores)
      ),
      iniciativas_visiveis AS (
        SELECT i.id_iniciativa FROM Iniciativa i
        WHERE $2::boolean OR EXISTS (
          SELECT 1 FROM Responsavel_Iniciativa ri
          WHERE ri.id_iniciativa = i.id_iniciativa
            AND ri.id_colaborador IN (SELECT id_colaborador FROM meus_colaboradores)
        )
      )
      SELECT
        (SELECT COUNT(*)::int FROM projetos_visiveis) AS projetos,
        (SELECT COUNT(*)::int FROM iniciativas_visiveis) AS atividades,
        (SELECT COUNT(*)::int FROM Peticao p WHERE $2::boolean OR p.id_colaborador_criador IN (SELECT id_colaborador FROM meus_colaboradores)) AS peticoes,
        (SELECT COUNT(*)::int FROM Manifestacao_Interesse mi
          JOIN iniciativas_visiveis iv ON iv.id_iniciativa = mi.id_iniciativa
          WHERE mi.id_estado = 1) AS pendentes
    `,
      [userId, admin],
    );

    const pendencias = await pool.query(
      `
      WITH meus_colaboradores AS (
        SELECT c.id_colaborador FROM Colaborador c
        JOIN Voluntario v ON v.id_voluntario = c.id_voluntario
        WHERE v.id_usuario = $1
      )
      SELECT i.id_iniciativa, i.titulo, p.titulo AS projeto,
             COUNT(mi.id_manifestacao)::int AS pendentes
      FROM Iniciativa i
      JOIN Projeto p ON p.id_projeto = i.id_projeto
      JOIN Manifestacao_Interesse mi ON mi.id_iniciativa = i.id_iniciativa AND mi.id_estado = 1
      WHERE $2::boolean OR EXISTS (
        SELECT 1 FROM Responsavel_Iniciativa ri
        WHERE ri.id_iniciativa = i.id_iniciativa
          AND ri.id_colaborador IN (SELECT id_colaborador FROM meus_colaboradores)
      )
      GROUP BY i.id_iniciativa, i.titulo, p.titulo
      ORDER BY pendentes DESC, i.id_iniciativa DESC
      LIMIT 5
    `,
      [userId, admin],
    );

    return res.json({
      indicadores: indicadores.rows[0],
      pendencias: pendencias.rows,
    });
  } catch (erro) {
    console.error("Erro no resumo do gerenciamento:", erro);
    return res
      .status(500)
      .json({ message: "Não foi possível carregar o resumo." });
  }
}

export default { resumo };
