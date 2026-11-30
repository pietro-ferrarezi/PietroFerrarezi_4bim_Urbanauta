import { pool } from "../database.js";

function idValido(valor) {
  return /^\d+$/.test(String(valor)) && Number(valor) > 0 && Number(valor) <= 2147483647;
}

async function listar(req, res) {
  res.set("Cache-Control", "private, no-store");
  try {
    const { rows } = await pool.query(`
      SELECT u.id_usuario, u.nome, u.email, u.ativo,
             v.id_voluntario, c.id_colaborador,
             (a.id_administrador IS NOT NULL) AS administrador,
             (c.id_colaborador IS NOT NULL) AS colaborador
      FROM Usuario u
      JOIN Voluntario v ON v.id_usuario = u.id_usuario
      JOIN Colaborador c ON c.id_voluntario = v.id_voluntario
      LEFT JOIN Administrador a ON a.id_voluntario = v.id_voluntario
      ORDER BY u.nome, u.id_usuario
    `);
    return res.json({ colaboradores: rows });
  } catch (erro) {
    console.error("Erro ao listar colaboradores:", erro);
    return res.status(500).json({ message: "Não foi possível carregar a equipe." });
  }
}

// Busca sob demanda: nunca carrega a base inteira de voluntários no navegador.
async function buscarVoluntarios(req, res) {
  res.set("Cache-Control", "private, no-store");
  const termo = typeof req.query.q === "string" ? req.query.q.trim() : "";
  if (termo.length < 2 || termo.length > 100) {
    return res.status(400).json({ message: "Digite de 2 a 100 caracteres para buscar." });
  }
  try {
    const { rows } = await pool.query(`
      SELECT u.id_usuario, u.nome, u.email, u.ativo
      FROM Usuario u
      JOIN Voluntario v ON v.id_usuario = u.id_usuario
      WHERE u.ativo = TRUE
        AND NOT EXISTS (
          SELECT 1 FROM Colaborador c WHERE c.id_voluntario = v.id_voluntario
        )
        AND (u.nome ILIKE '%' || $1 || '%' OR u.email ILIKE '%' || $1 || '%')
      ORDER BY
        CASE WHEN LOWER(u.email) = LOWER($1) THEN 0 ELSE 1 END,
        u.nome, u.id_usuario
      LIMIT 10
    `, [termo]);
    return res.json({ voluntarios: rows });
  } catch (erro) {
    console.error("Erro ao buscar voluntários:", erro);
    return res.status(500).json({ message: "Não foi possível buscar voluntários." });
  }
}

async function adicionar(req, res) {
  const id = req.params.id;
  if (!idValido(id)) return res.status(400).json({ message: "Identificador inválido." });
  try {
    const resultado = await pool.query(`
      INSERT INTO Colaborador (id_voluntario)
      SELECT v.id_voluntario FROM Voluntario v
      JOIN Usuario u ON u.id_usuario = v.id_usuario
      WHERE v.id_usuario = $1 AND u.ativo = TRUE
      ON CONFLICT (id_voluntario) DO NOTHING
      RETURNING id_colaborador
    `, [Number(id)]);
    if (resultado.rowCount) return res.status(201).json({ message: "Voluntário promovido a colaborador." });
    const { rows } = await pool.query(`
      SELECT EXISTS(SELECT 1 FROM Voluntario WHERE id_usuario = $1) AS existe,
             EXISTS(SELECT 1 FROM Colaborador c JOIN Voluntario v USING (id_voluntario)
                    WHERE v.id_usuario = $1) AS colaborador
    `, [Number(id)]);
    if (!rows[0].existe) return res.status(404).json({ message: "Voluntário não encontrado." });
    const ativo = await pool.query("SELECT ativo FROM Usuario WHERE id_usuario = $1", [Number(id)]);
    if (!ativo.rows[0]?.ativo) return res.status(409).json({ message: "Não é possível promover uma conta desativada." });
    return res.status(409).json({ message: "Este usuário já é colaborador." });
  } catch (erro) {
    console.error("Erro ao adicionar colaborador:", erro);
    return res.status(500).json({ message: "Não foi possível adicionar o colaborador." });
  }
}

async function remover(req, res) {
  const id = req.params.id;
  if (!idValido(id)) return res.status(400).json({ message: "Identificador inválido." });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // Trava o registro para evitar decisões conflitantes durante a remoção.
    const { rows } = await client.query(`
      SELECT c.id_colaborador,
             EXISTS(SELECT 1 FROM Administrador a WHERE a.id_voluntario = v.id_voluntario) AS administrador
      FROM Voluntario v
      JOIN Colaborador c ON c.id_voluntario = v.id_voluntario
      WHERE v.id_usuario = $1
      FOR UPDATE OF c
    `, [Number(id)]);
    if (!rows.length) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Este usuário não é colaborador." });
    }
    const { id_colaborador, administrador } = rows[0];
    if (administrador) {
      await client.query("ROLLBACK");
      return res.status(409).json({ message: "Não é permitido remover a função de um administrador." });
    }
    const vinculos = await client.query(`
      SELECT
        EXISTS(SELECT 1 FROM Projeto WHERE id_colaborador_criador = $1) AS projetos,
        EXISTS(SELECT 1 FROM Peticao WHERE id_colaborador_criador = $1) AS peticoes,
        EXISTS(SELECT 1 FROM Responsavel_Iniciativa WHERE id_colaborador = $1) AS atividades
    `, [id_colaborador]);
    const impedimentos = [];
    if (vinculos.rows[0].projetos) impedimentos.push("projetos criados");
    if (vinculos.rows[0].peticoes) impedimentos.push("petições criadas");
    if (vinculos.rows[0].atividades) impedimentos.push("atividades sob responsabilidade");
    if (impedimentos.length) {
      await client.query("ROLLBACK");
      return res.status(409).json({ message: `Não é possível remover: há ${impedimentos.join(", ")}. Reatribua esses vínculos antes.` });
    }
    await client.query("DELETE FROM Colaborador WHERE id_colaborador = $1", [id_colaborador]);
    await client.query("COMMIT");
    return res.json({ message: "Função de colaborador removida. A conta de voluntário foi preservada." });
  } catch (erro) {
    await client.query("ROLLBACK");
    console.error("Erro ao remover colaborador:", erro);
    if (erro.code === "23503") return res.status(409).json({ message: "Este colaborador ainda possui registros vinculados." });
    return res.status(500).json({ message: "Não foi possível remover o colaborador." });
  } finally {
    client.release();
  }
}

// A promoção direta garante que todo administrador também seja colaborador.
// A transação impede que apenas uma das funções seja atribuída em caso de erro.
async function promoverAdministrador(req, res) {
  if (!idValido(req.params.id)) return res.status(400).json({ message: "Identificador inválido." });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const usuario = await client.query(`
      SELECT v.id_voluntario, u.ativo
      FROM Usuario u JOIN Voluntario v ON v.id_usuario = u.id_usuario
      WHERE u.id_usuario = $1 FOR UPDATE OF u
    `, [Number(req.params.id)]);
    if (!usuario.rowCount) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Voluntário não encontrado." });
    }
    if (!usuario.rows[0].ativo) {
      await client.query("ROLLBACK");
      return res.status(409).json({ message: "Não é possível promover uma conta desativada." });
    }
    const voluntarioId = usuario.rows[0].id_voluntario;
    const existente = await client.query("SELECT 1 FROM Administrador WHERE id_voluntario = $1", [voluntarioId]);
    if (existente.rowCount) {
      await client.query("ROLLBACK");
      return res.status(409).json({ message: "Este usuário já é administrador." });
    }
    await client.query(`
      INSERT INTO Colaborador (id_voluntario) VALUES ($1)
      ON CONFLICT (id_voluntario) DO NOTHING
    `, [voluntarioId]);
    await client.query("INSERT INTO Administrador (id_voluntario) VALUES ($1)", [voluntarioId]);
    await client.query("COMMIT");
    return res.status(201).json({ message: "Usuário promovido a administrador!" });
  } catch (erro) {
    await client.query("ROLLBACK");
    console.error("Erro ao promover administrador:", erro);
    if (erro.code === "23505") return res.status(409).json({ message: "Este usuário já é administrador." });
    return res.status(500).json({ message: "Não foi possível promover o usuário." });
  } finally {
    client.release();
  }
}

// Rebaixar admin mantém a função de colaborador e todos os vínculos existentes.
async function rebaixarAdministrador(req, res) {
  if (!idValido(req.params.id)) return res.status(400).json({ message: "Identificador inválido." });
  if (Number(req.params.id) === Number(req.session.userId)) {
    return res.status(409).json({ message: "Você não pode retirar sua própria função de administrador." });
  }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // Serializa alterações de administradores, evitando dois rebaixamentos simultâneos.
    await client.query("LOCK TABLE Administrador IN SHARE ROW EXCLUSIVE MODE");
    const total = await client.query("SELECT COUNT(*)::int AS quantidade FROM Administrador");
    if (total.rows[0].quantidade <= 1) {
      await client.query("ROLLBACK");
      return res.status(409).json({ message: "O sistema precisa manter pelo menos um administrador." });
    }
    const removido = await client.query(`
      DELETE FROM Administrador a USING Voluntario v
      WHERE a.id_voluntario = v.id_voluntario AND v.id_usuario = $1
      RETURNING a.id_administrador
    `, [Number(req.params.id)]);
    if (!removido.rowCount) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Este usuário não é administrador." });
    }
    await client.query("COMMIT");
    return res.json({ message: "Administrador rebaixado a colaborador. Seus projetos e atividades foram preservados." });
  } catch (erro) {
    await client.query("ROLLBACK");
    console.error("Erro ao rebaixar administrador:", erro);
    return res.status(500).json({ message: "Não foi possível rebaixar o administrador." });
  } finally {
    client.release();
  }
}

export default { listar, buscarVoluntarios, adicionar, remover, promoverAdministrador, rebaixarAdministrador };
