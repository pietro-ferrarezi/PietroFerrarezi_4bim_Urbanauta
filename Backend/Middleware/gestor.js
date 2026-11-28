
import { pool } from "../database.js";

async function gestorMiddleware(req, res, next) {
  try {
    const { rows } = await pool.query(`
      SELECT
        EXISTS (
          SELECT 1
          FROM Voluntario v
          JOIN Colaborador c
            ON c.id_voluntario = v.id_voluntario
          WHERE v.id_usuario = $1
        ) AS colaborador,

        EXISTS (
          SELECT 1
          FROM Voluntario v
          JOIN Administrador a
            ON a.id_voluntario = v.id_voluntario
          WHERE v.id_usuario = $1
        ) AS administrador
    `, [req.session.userId]);

    const papel = rows[0];

    if (!papel.colaborador && !papel.administrador) {
      return res.status(403).json({
        message: "Acesso restrito a colaboradores e administradores."
      });
    }

    req.gestor = papel;
    next();

  } catch (erro) {
    console.error(erro);

    return res.status(500).json({
      message: "Erro ao verificar permissões."
    });
  }
}

export default gestorMiddleware;
