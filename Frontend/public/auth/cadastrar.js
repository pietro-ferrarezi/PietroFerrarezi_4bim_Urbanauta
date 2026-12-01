const form = document.querySelector("#loginForm");
const mensagem = document.querySelector("#authMensagem");
function informar(texto) { mensagem.textContent = texto; }
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const nome = form.nome.value.trim();
  const email = form.email.value.trim();
  const pass = form.senha.value;
  if (pass !== form.senhaconf.value) return informar("As senhas não coincidem.");
  if (pass.length < 8 || new TextEncoder().encode(pass).length > 72) return informar("A senha precisa ter pelo menos 8 caracteres e até 72 bytes.");
  const botao = form.querySelector('button[type="submit"]');
  botao.disabled = true;
  informar("Preparando sua conta e enviando o código...");
  try {
    const resposta = await fetch("/usuarios/cadastro", {
      method: "POST", headers: { "Content-Type": "application/json" },
      credentials: "same-origin", body: JSON.stringify({ nome, email, pass })
    });
    const data = await resposta.json();
    if (!resposta.ok) return informar(data.message || "Não foi possível cadastrar.");
    if (data.verificarEmail) {
      window.location.assign("/verificar-email" + (data.enviado ? "?envio=ok" : "?envio=falhou"));
      return;
    }
    informar("Resposta inesperada do servidor. Tente entrar na sua conta.");
  } catch { informar("Não foi possível conectar ao servidor. Se a conta já foi criada, tente entrar."); }
  finally { botao.disabled = false; }
});
