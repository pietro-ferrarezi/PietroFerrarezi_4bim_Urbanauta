import { Router } from "express";
const router = Router();
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

import gerenciamentoController from "../controllers/gerenciamento_controller.js";
import gerenciamentoProjetosController from "../controllers/gerenciamento_projetos_controller.js";
import gerenciamentoPeticoesController from "../controllers/gerenciamento_peticoes_controller.js";
import gerenciamentoColaboradoresController from "../controllers/gerenciamento_colaboradores_controller.js";
import gerenciamentoIniciativasController from "../controllers/gerenciamento_iniciativas_controller.js";
import imagemProjeto from "../controllers/imagem_projeto_controller.js";
import geocodificacao from "../controllers/geocodificacao_controller.js";
import { receberImagem } from "../Middleware/upload.js";
import { limitarRequisicoes } from "../Middleware/limite.js";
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
router.post("/projetos/:id/imagem", authAPI, gestorMiddleware, limitarRequisicoes(20, 60 * 60_000), imagemProjeto.autorizar, receberImagem, imagemProjeto.enviar);
router.delete("/projetos/:id/imagem", authAPI, gestorMiddleware, limitarRequisicoes(20, 60 * 60_000), imagemProjeto.autorizar, imagemProjeto.remover);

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

function somenteAdmin(req, res, next) {
  if (!req.gestor?.administrador) {
    return res.status(403).json({ message: "Acesso exclusivo de administradores." });
  }
  next();
}

router.get("/colaboradores", authMiddleware, gestorMiddleware, somenteAdmin, (req, res) => {
  res.set("Cache-Control", "private, no-store");
  res.sendFile(path.join(__dirname, "..", "..", "Frontend", "paginas", "AreaColaborador", "colaboradores", "colaboradores.html"));
});
router.get("/colaboradores/dados", authAPI, gestorMiddleware, somenteAdmin, gerenciamentoColaboradoresController.listar);
router.get("/colaboradores/buscar", authAPI, gestorMiddleware, somenteAdmin, gerenciamentoColaboradoresController.buscarVoluntarios);
router.post("/colaboradores/:id", authAPI, gestorMiddleware, somenteAdmin, gerenciamentoColaboradoresController.adicionar);
router.delete("/colaboradores/:id", authAPI, gestorMiddleware, somenteAdmin, gerenciamentoColaboradoresController.remover);
router.post("/colaboradores/:id/administrador", authAPI, gestorMiddleware, somenteAdmin, gerenciamentoColaboradoresController.promoverAdministrador);
router.delete("/colaboradores/:id/administrador", authAPI, gestorMiddleware, somenteAdmin, gerenciamentoColaboradoresController.rebaixarAdministrador);

router.get("/iniciativas", authMiddleware, gestorMiddleware, (req, res) => {
  return res.sendFile(path.join(__dirname, "..", "..", "Frontend", "paginas", "AreaColaborador", "iniciativas", "iniciativas.html"));
});
router.get("/iniciativas/dados", authAPI, gestorMiddleware, gerenciamentoIniciativasController.listar);
router.get("/iniciativas/opcoes", authAPI, gestorMiddleware, gerenciamentoIniciativasController.projetos);
router.post("/iniciativas", authAPI, gestorMiddleware, gerenciamentoIniciativasController.criar);
router.put("/iniciativas/:id", authAPI, gestorMiddleware, gerenciamentoIniciativasController.editar);
router.delete("/iniciativas/:id", authAPI, gestorMiddleware, gerenciamentoIniciativasController.excluir);
router.get("/iniciativas/:id/manifestacoes", authAPI, gestorMiddleware, gerenciamentoIniciativasController.manifestacoes);
router.patch("/iniciativas/:id/manifestacoes/:manifestacaoId", authAPI, gestorMiddleware, gerenciamentoIniciativasController.decidir);
router.post("/iniciativas/:id/aceitar-pendentes", authAPI, gestorMiddleware, gerenciamentoIniciativasController.aceitarPendentes);

router.get("/iniciativas/cep/:cep", authAPI, gestorMiddleware, limitarRequisicoes(30,60_000), geocodificacao.buscarCep);
router.get("/iniciativas/geocodificar", authAPI, gestorMiddleware, limitarRequisicoes(30,60_000), geocodificacao.buscar);
router.get("/iniciativas/:id/dados", authAPI, gestorMiddleware, gerenciamentoIniciativasController.detalhe);
router.patch("/iniciativas/:id/checkin", authAPI, gestorMiddleware, gerenciamentoIniciativasController.checkin);
router.post("/iniciativas/:id/manifestacoes/:manifestacaoId/presenca", authAPI, gestorMiddleware, gerenciamentoIniciativasController.confirmarPresenca);
router.get("/iniciativas/:id", authMiddleware, gestorMiddleware, (req,res)=>{
  if(req.params.id!=="nova" && !/^\d+$/.test(req.params.id))return res.status(404).send("Iniciativa não encontrada.");
  res.set("Cache-Control","private, no-store");
  return res.sendFile(path.join(__dirname,"..","..","Frontend","paginas","AreaColaborador","iniciativas","gerenciar.html"));
});
export default router;
