import multer from "multer";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 0, parts: 2 }
}).single("imagem");

// Sempre depois da autenticação e autorização; não confia na extensão nem no MIME.
export function receberImagem(req, res, next) {
  upload(req, res, erro => {
    if (erro) {
      return res.status(erro.code === "LIMIT_FILE_SIZE" ? 413 : 400).json({
        message: erro.code === "LIMIT_FILE_SIZE" ? "A imagem deve ter até 5 MB." : "Envie somente uma imagem no campo imagem."
      });
    }
    if (!req.file?.buffer) return res.status(400).json({ message: "Selecione uma imagem." });
    return next();
  });
}
