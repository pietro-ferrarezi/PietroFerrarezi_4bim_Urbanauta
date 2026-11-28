import { Router } from "express";
const router = Router();
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

import gerenciamentoController from "../controllers/gerenciamento_controller.js";
import gerenciamentoProjetosController from "../controllers/gerenciamento_projetos_controller.js";
import gerenciamentoPeticoesController from "../controllers/gerenciamento_peticoes_controller.js";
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

router.get("/projetos", authMiddleware, gestorMiddleware, (req, res) => {
    return res.sendFile(
    path.join(
      __dirname,
      "..",
      "..",
      "Frontend",
      "paginas",
      "AreaColaborador",
      "projetos",
      "projetos.html",
    ),
  )
})
router.get("/projetos/dados", authAPI, gestorMiddleware, gerenciamentoProjetosController.listar);
router.get("/projetos/opcoes", authAPI, gestorMiddleware, gerenciamentoProjetosController.opcoes);
router.post("/projetos", authAPI, gestorMiddleware, gerenciamentoProjetosController.criar);
router.put("/projetos/:id", authAPI, gestorMiddleware, gerenciamentoProjetosController.editar);
router.delete("/projetos/:id", authAPI, gestorMiddleware, gerenciamentoProjetosController.excluir);

router.get("/peticoes", authMiddleware, gestorMiddleware, (req, res) => {
    return res.sendFile(
    path.join(
      __dirname,
      "..",
      "..",
      "Frontend",
      "paginas",
      "AreaColaborador",
      "peticoes",
      "peticoes.html",
    ),
  )
});
router.get("/peticoes/dados", authAPI, gestorMiddleware, gerenciamentoPeticoesController.listar);
router.post("/peticoes", authAPI, gestorMiddleware, gerenciamentoPeticoesController.criar);
router.put("/peticoes/:id", authAPI, gestorMiddleware, gerenciamentoPeticoesController.editar);
router.delete("/peticoes/:id", authAPI, gestorMiddleware, gerenciamentoPeticoesController.excluir);


export default router;
