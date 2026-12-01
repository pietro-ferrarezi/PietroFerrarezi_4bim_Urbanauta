(() => {
  const $=s=>document.querySelector(s),codigo=location.pathname.split("/").filter(Boolean).at(-1);
  const valido=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(codigo);
  const botao=$("#ck-confirmar"),status=$("#ck-status");
  async function api(method="GET"){
    const r=await fetch("/iniciativas/checkin/"+encodeURIComponent(codigo),{method,credentials:"same-origin",cache:"no-store",headers:{Accept:"application/json"}});
    const d=await r.json().catch(()=>({}));
    if(r.status===401){$("#ck-login").href="/login?retorno="+encodeURIComponent("/checkin/"+codigo);$("#ck-login").hidden=false;botao.hidden=true;$("#ck-estado").textContent="IDENTIFICAÇÃO NECESSÁRIA";status.textContent="Entre com sua conta. Depois do login, você retornará a esta tela.";return null;}
    if(!r.ok){const e=Error(d.message||"Não foi possível processar o check-in.");e.status=r.status;throw e;}
    return d;
  }
  function exibir(d){
    if(!d)return;
    if(d.titulo){$("#ck-titulo").textContent=d.titulo;$("#ck-local").textContent=d.localizacao;$("#ck-data").textContent=d.data_inicio?new Date(d.data_inicio+"-03:00").toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo"}):"";$("#ck-detalhe").href="/voluntario/iniciativas/"+d.id_iniciativa;$("#ck-detalhe").hidden=false;}
    $("#ck-estado").textContent=d.confirmado?"PRESENÇA CONFIRMADA ✓":d.permitido?"CHECK-IN DISPONÍVEL":"CHECK-IN INDISPONÍVEL";
    status.textContent=d.message;botao.hidden=!d.permitido;$("#ck-passaporte").hidden=!d.confirmado;
  }
  botao.addEventListener("click",async()=>{botao.disabled=true;status.textContent="Confirmando sua presença...";try{exibir(await api("POST"));}catch(e){status.textContent=e.message||"Falha de conexão. Tente novamente.";botao.hidden=e.status===409||e.status===404;$("#ck-estado").textContent="NÃO CONFIRMADO";}finally{botao.disabled=false;}});
  (async()=>{try{if(!valido)throw Error("Código de check-in inválido.");exibir(await api());}catch(e){$("#ck-estado").textContent="CÓDIGO INDISPONÍVEL";status.textContent=e.message;}})();
})();
