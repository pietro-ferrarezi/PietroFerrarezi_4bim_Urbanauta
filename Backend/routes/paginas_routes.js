import {Router} from "express"
import { authMiddleware } from "../Middleware/auth.js"
const router = Router()
import path from "path"
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

router.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "..", "..", "Frontend", "paginas", "Home", "index.html"))
})

router.get("/login", (req, res) => {
    return res.sendFile(path.join(__dirname, "..", "..", "Frontend", "paginas", "Auth", "login.html"))
})
router.get("/cadastrar", (req, res) => {
    return res.sendFile(path.join(__dirname, "..", "..", "Frontend", "paginas" ,"Auth", "cadastro.html"))
})

router.get("/verificar-email", (req, res) => {
    if (!req.session?.verificacao?.id || req.session.verificacao.expiraEm <= Date.now()) {
        return res.redirect("/login")
    }
    res.set("Cache-Control", "no-store")
    return res.sendFile(path.join(__dirname, "..", "..", "Frontend", "paginas", "Auth", "verificar_email.html"))
})

router.get("/passaporte", authMiddleware, (_req, res) => {
    res.set("Cache-Control", "private, no-store")
    return res.sendFile(path.join(__dirname, "..", "..", "Frontend", "paginas", "Passaporte", "passaporte.html"))
})

router.get("/recuperar-senha", (_req, res) => {
    res.set("Cache-Control", "no-store")
    return res.sendFile(path.join(__dirname, "..", "..", "Frontend", "paginas", "Auth", "recuperar_senha.html"))
})

router.get("/checkin/:codigo",(_req,res)=>{
    res.set("Cache-Control","private, no-store")
    res.set("Referrer-Policy","no-referrer")
    return res.sendFile(path.join(__dirname,"..","..","Frontend","paginas","Auth","checkin.html"))
})

export default router