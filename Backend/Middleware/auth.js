export function authMiddleware(req, res, next) {
  if (!req.session.userId) {
    return res.redirect("/login")
  }

  next();
}

export function authAPI(req, res, next) {
  if (!req.session?.userId) {
    return res.status(401).json({
      message: "Usuário não autenticado."
    });
  }

  next();
}