(() => {
  const $ = s => document.querySelector(s);
  const emailForm = $("#form-email");
  const senhaForm = $("#form-senha");
  const aviso = $("#authMensagem");
  const reenviar = $("#reenviar");
  const trocar = $("#trocar-email");
  let email = "", etapa = "email", ocupado = false, esperaAte = 0;

  function mensagem(texto) { aviso.textContent = texto; }

  function atualizarBotoes() {
    const restante = Math.max(0, Math.ceil((esperaAte - Date.now()) / 1000));
    for (const botao of document.querySelectorAll("form button[type=submit]")) botao.disabled = ocupado;
    reenviar.disabled = ocupado || restante > 0 || etapa !== "senha";
    reenviar.textContent = restante ? "Reenviar em " + restante + "s" : "Reenviar código";
    trocar.disabled = ocupado;
  }

  function esperar(segundos = 60) {
    esperaAte = Date.now() + (Number(segundos) || 60) * 1000;
    atualizarBotoes();
  }

  function mostrar(nome) {
    etapa = nome;
    for (const id of ["email", "senha", "sucesso"]) $("#recuperacao-" + id).hidden = nome !== id;
    for (const marcador of document.querySelectorAll("[data-etapa]")) {
      if (marcador.dataset.etapa === nome) marcador.setAttribute("aria-current", "step");
      else marcador.removeAttribute("aria-current");
    }
    $(".recuperacao-etapas").hidden = nome === "sucesso";
    $("#voltar-login").hidden = nome === "sucesso";
    $("#titulo-" + nome).focus({ preventScroll: true });
    atualizarBotoes();
  }

  async function api(url, dados) {
    const r = await fetch(url, {
      method: "POST", credentials: "same-origin", cache: "no-store",
      headers: { "Content-Type": "application/json" }, body: JSON.stringify(dados)
    });
    const data = await r.json().catch(() => ({}));
    return { r, data };
  }

  async function solicitar(novoEmail, inicial) {
    if (ocupado) return;
    ocupado = true; atualizarBotoes(); mensagem("Solicitando código...");
    try {
      const { r, data } = await api("/usuarios/recuperar-senha", { email: novoEmail });
      if (!r.ok) {
        if (r.status === 429) esperar(r.headers.get("Retry-After") || 60);
        mensagem(data.message || "Não foi possível solicitar o código. Tente novamente.");
        return;
      }
      email = novoEmail;
      $("#email-destino").textContent = email;
      $("#codigo").value = "";
      if (inicial) mostrar("senha");
      esperar(data.retryAfter || 60);
      mensagem(data.message || "Se houver uma conta ativa e confirmada, enviaremos o código.");
    } catch { mensagem("Não foi possível conectar ao servidor. Tente novamente."); }
    finally { ocupado = false; atualizarBotoes(); }
  }

  emailForm.addEventListener("submit", e => {
    e.preventDefault();
    if (ocupado) return;
    void solicitar($("#email").value.trim(), true);
  });

  reenviar.addEventListener("click", () => {
    if (ocupado || Date.now() < esperaAte || etapa !== "senha") return;
    void solicitar(email, false);
  });

  trocar.addEventListener("click", () => {
    if (ocupado) return;
    senhaForm.reset(); mensagem(""); mostrar("email"); $("#email").focus();
  });

  senhaForm.addEventListener("submit", async e => {
    e.preventDefault();
    if (ocupado) return;
    const senha = $("#nova-senha").value;
    const codigo = $("#codigo").value;
    if (senha !== $("#confirmar-senha").value) {
      mensagem("As senhas não coincidem."); $("#confirmar-senha").focus(); return;
    }
    if (senha.length < 8 || new TextEncoder().encode(senha).length > 72) {
      mensagem("A senha deve ter pelo menos 8 caracteres e no máximo 72 bytes."); return;
    }
    if (!/^\d{6}$/.test(codigo)) { mensagem("Informe o código de seis dígitos."); return; }
    ocupado = true; atualizarBotoes(); mensagem("Redefinindo sua senha...");
    try {
      const { r, data } = await api("/usuarios/redefinir-senha", { email, codigo, senha });
      if (!r.ok) { mensagem(data.message || "Não foi possível redefinir a senha."); return; }
      senhaForm.reset(); emailForm.reset(); email = ""; $("#email-destino").textContent = "";
      mensagem(""); mostrar("sucesso");
    } catch { mensagem("Não foi possível conectar ao servidor. Tente novamente."); }
    finally { ocupado = false; atualizarBotoes(); }
  });
  setInterval(atualizarBotoes, 1000);
  atualizarBotoes();
})();
