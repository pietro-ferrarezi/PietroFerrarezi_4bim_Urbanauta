import { pool } from "../database.js";

// Revalida contas ativas, confirmação de e-mail e versão da senha.
async function validar(req, res, next, api) {
  const negar = () => api
    ? res.status(401).json({ message: "Usuário não autenticado ou e-mail não confirmado." })
    : res.redirect("/login");
  if (!req.session?.userId) return negar();
  try {
    const { rowCount } = await pool.query(
      "SELECT 1 FROM Usuario WHERE id_usuario=$1 AND ativo AND email_verificado_em IS NOT NULL AND senha_versao=$2",
      [req.session.userId, req.session.senhaVersao ?? 0]);
    if (!rowCount) {
      delete req.session.userId;
      delete req.session.senhaVersao;
      return negar();
    }
    return next();
  } catch (err) {
    console.error("Falha ao validar sessão:", err.code || err.name);
    return res.status(500).json({ message: "Erro ao validar sessão." });
  }
}
export function authMiddleware(req, res, next) {
  return validar(req, res, next, false);
}
export function authAPI(req, res, next) {
  return validar(req, res, next, true);
}
