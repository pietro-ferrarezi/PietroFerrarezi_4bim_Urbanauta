const form = document.querySelector("#loginForm");
const mensagem = document.querySelector("#authMensagem");
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = form.email.value.trim();
  const pass = form.senha.value;
  const botao = form.querySelector('button[type="submit"]');
  botao.disabled = true;
  mensagem.textContent = "Entrando...";
  try {
    const resposta = await fetch("/usuarios/login", {
      method: "POST", headers: { "Content-Type": "application/json" },
      credentials: "same-origin", body: JSON.stringify({ email, pass })
    });
    const data = await resposta.json();
    if (!resposta.ok) { mensagem.textContent = data.message || "Não foi possível entrar."; return; }
    window.location.assign(data.verificarEmail ? "/verificar-email" : "/voluntario");
  } catch { mensagem.textContent = "Não foi possível conectar ao servidor."; }
  finally { botao.disabled = false; }
});
