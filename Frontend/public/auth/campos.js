// Validação inline e visualização de senha, compartilhadas na autenticação.
(() => {
  const aviso = document.querySelector("#authMensagem");
  const campos = [...document.querySelectorAll(".auth-field input")];
  const olho = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>';
  const fechado = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m3 3 18 18M10.6 5.1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.3 4M6.2 6.2C3.5 8.4 2 12 2 12s3.5 7 10 7a10 10 0 0 0 4.2-.9"/><path d="M10 10a3 3 0 0 0 4 4"/></svg>';
  function limpar() {
    for (const campo of campos) {
      campo.removeAttribute("aria-invalid");
      const ids=(campo.getAttribute("aria-describedby")||"").split(/\s+/).filter(x=>x&&x!=="authMensagem");
      if(ids.length)campo.setAttribute("aria-describedby",ids.join(" "));
      else campo.removeAttribute("aria-describedby");
    }
    aviso.textContent=""; aviso.removeAttribute("data-tipo");
  }
  function informar(texto, tipo="info", invalidos=[]) {
    limpar();
    aviso.dataset.tipo=tipo;
    aviso.textContent=texto;
    for(const campo of invalidos){
      campo.setAttribute("aria-invalid","true");
      const ids=new Set((campo.getAttribute("aria-describedby")||"").split(/\s+/).filter(Boolean));
      ids.add("authMensagem"); campo.setAttribute("aria-describedby",[...ids].join(" "));
    }
  }
  function validar(form) {
    const invalidos=[...form.querySelectorAll("input")].filter(c=>!c.validity.valid || (c.required&&!c.value.trim()&&!c.autocomplete.includes("password")));
    if(!invalidos.length)return true;
    const c=invalidos[0];
    const texto=c.validity.valueMissing||!c.value.trim()?"Preencha os campos obrigatórios.":c.validity.typeMismatch?"Informe um e-mail válido.":c.validity.tooShort?"Confira o tamanho mínimo do campo.":c.validity.patternMismatch&&c.id==="codigo"?"Informe o código de seis dígitos.":"Confira os campos destacados.";
    informar(texto,"erro",invalidos);c.focus();return false;
  }
  for(const campo of campos) {
    campo.addEventListener("input",()=>{if(aviso.dataset.tipo==="erro")limpar();});
    if(campo.type!=="password")continue;
    const wrapper=document.createElement("div");wrapper.className="auth-password";
    campo.before(wrapper);wrapper.append(campo);
    const botao=document.createElement("button");botao.type="button";botao.className="auth-password__toggle";
    botao.setAttribute("aria-controls",campo.id);
    const definir=visivel=>{
      campo.type=visivel?"text":"password";
      botao.innerHTML=visivel?fechado:olho;
      botao.setAttribute("aria-label",visivel?"Ocultar senha":"Mostrar senha");
      botao.title=visivel?"Ocultar senha":"Mostrar senha";
    };
    definir(false);
    botao.addEventListener("click",()=>definir(campo.type==="password"));
    campo.form?.addEventListener("reset",()=>definir(false));
    wrapper.append(botao);
  }
  window.UrbanautaAuth={informar,limpar,validar};
})();
