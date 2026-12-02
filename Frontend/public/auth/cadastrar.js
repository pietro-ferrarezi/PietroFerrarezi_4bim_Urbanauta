const form = document.querySelector("#loginForm");
const { informar, validar } = window.UrbanautaAuth;
form.noValidate = true;
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!validar(form)) return;
  const nome = form.nome.value.trim();
  const email = form.email.value.trim();
  const pass = form.senha.value;
  if (pass !== form.senhaconf.value) return informar("As senhas não coincidem.", "erro", [form.senha, form.senhaconf]);
  if (pass.length < 8 || new TextEncoder().encode(pass).length > 72) return informar("A senha precisa ter pelo menos 8 caracteres e até 72 bytes.", "erro", [form.senha]);
  const botao = form.querySelector('button[type="submit"]');
  if (botao.disabled) return;
  botao.disabled = true;
  informar("Preparando sua conta e enviando o código...");
  try {
    const resposta = await fetch("/usuarios/cadastro", {
      method: "POST", headers: { "Content-Type": "application/json" },
      credentials: "same-origin", body: JSON.stringify({ nome, email, pass })
    });
    const data = await resposta.json();
    if (!resposta.ok) return informar(data.message || "Não foi possível cadastrar.", "erro", resposta.status===409 ? [form.email] : []);
    if (data.verificarEmail) {
      window.location.assign("/verificar-email" + (data.enviado ? "?envio=ok" : "?envio=falhou"));
      return;
    }
    informar("Resposta inesperada do servidor. Tente entrar na sua conta.", "erro");
  } catch { informar("Não foi possível conectar ao servidor. Se a conta já foi criada, tente entrar.", "erro"); }
  finally { botao.disabled = false; }
});
