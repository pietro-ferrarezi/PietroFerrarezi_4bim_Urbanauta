const form = document.querySelector("#loginForm");
const { informar, validar } = window.UrbanautaAuth;
form.noValidate = true;
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!validar(form)) return;
  const email = form.email.value.trim();
  const pass = form.senha.value;
  const botao = form.querySelector('button[type="submit"]');
  if (botao.disabled) return;
  botao.disabled = true;
  informar("Entrando...");
  try {
    const resposta = await fetch("/usuarios/login", {
      method: "POST", headers: { "Content-Type": "application/json" },
      credentials: "same-origin", body: JSON.stringify({ email, pass })
    });
    const data = await resposta.json();
    if (!resposta.ok) {
      const credenciais = [400,401].includes(resposta.status);
      informar(resposta.status === 401 ? "E-mail ou senha incorretos. Confira seus dados e tente novamente." : data.message || "Não foi possível entrar.", "erro", credenciais ? [form.email, form.senha] : []);
      return;
    }
    const retorno = new URLSearchParams(location.search).get("retorno") || "";
    const seguro = /^\/checkin\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(retorno);
    window.location.assign(data.verificarEmail ? "/verificar-email" + (seguro ? "?retorno=" + encodeURIComponent(retorno) : "") : seguro ? retorno : "/voluntario");
  } catch { informar("Não foi possível conectar ao servidor. Tente novamente.", "erro"); }
  finally { botao.disabled = false; }
});
