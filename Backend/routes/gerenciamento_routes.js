import { Router } from "express";
const router = Router();
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

import gerenciamentoController from "../controllers/gerenciamento_controller.js";
import gestorMiddleware from "../Middleware/gestor.js";
import { authMiddleware, authAPI } from "../Middleware/auth.js";

router.get("/", authMiddleware, gestorMiddleware, (req, res) => {
  return res.sendFile(
    path.join(
      __dirname,
      "..",
      "..",
      "Frontend",
      "paginas",
      "AreaColaborador",
      "colaborador.html",
    ),
  );
});

router.get("/resumo", authAPI, gestorMiddleware, (req, res) => {
  gerenciamentoController.resumo(req, res);
});

export default router;
