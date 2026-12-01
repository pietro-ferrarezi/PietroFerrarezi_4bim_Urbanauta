import { Router } from "express";
import usuarioController from "../controllers/usuario_controller.js";
import { authAPI } from "../Middleware/auth.js";
import { limitarRequisicoes } from "../Middleware/limite.js";

const router = Router();
router.use((_req, res, next) => { res.set("Cache-Control", "no-store"); next(); });
router.post("/login", limitarRequisicoes(30, 15 * 60_000), usuarioController.auth);
router.post("/cadastro", limitarRequisicoes(10, 60 * 60_000), usuarioController.cadastrarVoluntario);
router.post("/logout", usuarioController.logout);
router.get("/me", authAPI, usuarioController.me);
router.get("/verificacao-email", usuarioController.statusVerificacao);
router.post("/verificar-email", limitarRequisicoes(50, 15 * 60_000), usuarioController.verificarEmail);
router.post("/reenviar-codigo", limitarRequisicoes(20, 60 * 60_000), usuarioController.reenviar);
export default router;
