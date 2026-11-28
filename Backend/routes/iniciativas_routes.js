import { Router } from "express";
const router = Router();

import iniciativasController from "../controllers/iniciativas_controller.js";
import { authAPI } from "../Middleware/auth.js";

router.get("/:id", async (req, res) => {
  await iniciativasController.buscarIniciativa(req, res)
})
router.post("/:id/participar", authAPI, async (req, res) => {
  await iniciativasController.participar(req, res);
});

export default router;
