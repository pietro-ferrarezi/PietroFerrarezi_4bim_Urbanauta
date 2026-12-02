const form = document.querySelector("#verificacaoForm");
const codigo = document.querySelector("#codigo");
const confirmar = document.querySelector("#confirmar");
const reenviar = document.querySelector("#reenviar");
const mensagem = document.querySelector("#authMensagem");
let carregando = false, pronto = false, esperaAte = 0;

const { informar, validar } = window.UrbanautaAuth;
form.noValidate=true;
function atualizar() {
  const restante = Math.max(0, Math.ceil((esperaAte - Date.now()) / 1000));
  reenviar.disabled = !pronto || carregando || restante > 0;
  confirmar.disabled = !pronto || carregando;
  codigo.disabled = !pronto || carregando;
  reenviar.textContent = restante > 0 ? "Reenviar em " + restante + "s" : "Reenviar código";
}
function esperar(s) { esperaAte = Date.now() + Math.max(0, Number(s) || 0) * 1000; atualizar(); }
setInterval(atualizar, 1000);
const envio = new URLSearchParams(location.search).get("envio");
if (envio === "ok") { informar("Código enviado. Confira sua caixa de entrada."); esperar(60); }
else if (envio === "falhou") informar("Não conseguimos enviar o código. Use a opção de reenvio.","erro");
else informar("Se ainda não recebeu um código, solicite o envio abaixo.");

async function requisicao(url, body) {
  const r = await fetch(url, {
    method: "POST", headers: { "Content-Type": "application/json" },
    credentials: "same-origin", body: JSON.stringify(body)
  });
  const data = await r.json();
  if (r.status === 401) {
    pronto = false;
    informar(data.message || "Entre novamente para confirmar seu e-mail.","erro");
  }
  return { r, data };
}
(async () => {
  try {
    const r = await fetch("/usuarios/verificacao-email", { credentials: "same-origin", cache: "no-store" });
    const data = await r.json();
    if (!r.ok) { informar(data.message || "Entre novamente.","erro"); return; }
    document.querySelector("#emailDestino").textContent = data.email;
    pronto = true;
  } catch { informar("Não foi possível consultar a confirmação. Recarregue a página.","erro"); }
  finally { atualizar(); }
})();
form.addEventListener("submit", async e => {
  e.preventDefault();
  if (!pronto || carregando || !validar(form)) return;
  if(!/^\d{6}$/.test(codigo.value)){informar("Informe o código de seis dígitos.","erro",[codigo]);return;}
  carregando = true; atualizar(); informar("Confirmando...");
  try {
    const { r, data } = await requisicao("/usuarios/verificar-email", { codigo: codigo.value });
    if (r.ok) {
      const retorno = new URLSearchParams(location.search).get("retorno") || "";
      location.assign(/^\/checkin\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(retorno) ? retorno : "/voluntario");
      return;
    }
    informar(data.message || "Não foi possível confirmar.","erro",r.status===400?[codigo]:[]);
  } catch { informar("Falha de conexão. Tente novamente.","erro"); }
  finally { carregando = false; atualizar(); }
});
reenviar.addEventListener("click", async () => {
  if (!pronto || carregando || Date.now() < esperaAte) return;
  carregando = true; atualizar(); informar("Enviando código...");
  try {
    const { r, data } = await requisicao("/usuarios/reenviar-codigo", {});
    informar(data.message || "Não foi possível reenviar.",r.ok?"sucesso":"erro");
    if (r.ok) { codigo.value = ""; esperar(data.retryAfter || 60); }
    else if (r.status === 429) esperar(data.retryAfter || r.headers.get("Retry-After") || 60);
    else if (r.status === 503) esperar(60);
  } catch { informar("Falha de conexão. Tente novamente.","erro"); }
  finally { carregando = false; atualizar(); }
});
atualizar();
