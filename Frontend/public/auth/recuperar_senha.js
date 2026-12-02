(() => {
  const $ = s => document.querySelector(s);
  const emailForm = $("#form-email");
  const senhaForm = $("#form-senha");
  const aviso = $("#authMensagem");
  const reenviar = $("#reenviar");
  const trocar = $("#trocar-email");
  let email = "", etapa = "email", ocupado = false, esperaAte = 0;

  const { informar: mensagem, validar } = window.UrbanautaAuth;
  emailForm.noValidate=true; senhaForm.noValidate=true;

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
        mensagem(data.message || "Não foi possível solicitar o código. Tente novamente.", "erro");
        return;
      }
      email = novoEmail;
      $("#email-destino").textContent = email;
      $("#codigo").value = "";
      if (inicial) mostrar("senha");
      esperar(data.retryAfter || 60);
      mensagem(data.message || "Se houver uma conta ativa e confirmada, enviaremos o código.");
    } catch { mensagem("Não foi possível conectar ao servidor. Tente novamente.", "erro"); }
    finally { ocupado = false; atualizarBotoes(); }
  }

  emailForm.addEventListener("submit", e => {
    e.preventDefault();
    if (ocupado || !validar(emailForm)) return;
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
    if (ocupado || !validar(senhaForm)) return;
    const senha = $("#nova-senha").value;
    const codigo = $("#codigo").value;
    if (senha !== $("#confirmar-senha").value) {
      mensagem("As senhas não coincidem.", "erro", [$("#nova-senha"),$("#confirmar-senha")]); $("#confirmar-senha").focus(); return;
    }
    if (senha.length < 8 || new TextEncoder().encode(senha).length > 72) {
      mensagem("A senha deve ter pelo menos 8 caracteres e no máximo 72 bytes.", "erro", [$("#nova-senha")]); return;
    }
    if (!/^\d{6}$/.test(codigo)) { mensagem("Informe o código de seis dígitos.", "erro", [$("#codigo")]); return; }
    ocupado = true; atualizarBotoes(); mensagem("Redefinindo sua senha...");
    try {
      const { r, data } = await api("/usuarios/redefinir-senha", { email, codigo, senha });
      if (!r.ok) { mensagem(data.message || "Não foi possível redefinir a senha.", "erro"); return; }
      senhaForm.reset(); emailForm.reset(); email = ""; $("#email-destino").textContent = "";
      mensagem(""); mostrar("sucesso");
    } catch { mensagem("Não foi possível conectar ao servidor. Tente novamente.", "erro"); }
    finally { ocupado = false; atualizarBotoes(); }
  });
  setInterval(atualizarBotoes, 1000);
  atualizarBotoes();
})();
