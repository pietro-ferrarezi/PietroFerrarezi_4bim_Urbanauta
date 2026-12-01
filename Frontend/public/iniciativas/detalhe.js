(() => {
const {$,ponto,data,api,mapa,marcador,cor,rota}=window.Atlas;const id=location.pathname.split("/").filter(Boolean).at(-1);let i,m;
function exibir(d){
  i=d.iniciativa;m=d.manifestacao;
  $("#in-titulo").textContent=i.titulo;document.title=i.titulo+" | Urbanauta";
  $("#in-categoria").textContent=i.categoria+" / INICIATIVA #"+i.id_iniciativa;
  $("#in-projeto").textContent=i.projeto;$("#in-link-projeto").href="/voluntario/projetos/"+i.id_projeto;
  $("#in-descricao").textContent=i.descricao||"Esta iniciativa ainda não possui descrição.";
  $("#in-data").textContent=data(i.data_inicio)+(i.data_fim?" até "+data(i.data_fim):"");
  $("#in-vagas").textContent=i.vagas_restantes+" / "+i.vagas;$("#in-estado").textContent=i.estado;$("#in-endereco").textContent=i.localizacao;
  const b=$("#in-participar");
  if(m){b.disabled=true;b.textContent=m.estado_participacao===2?"PRESENÇA CONFIRMADA ✓":"INSCRIÇÃO: "+m.estado.toUpperCase();}
  else if(![1,2].includes(i.id_estado)||new Date((i.data_fim||i.data_inicio)+"-03:00").getTime()+(i.data_fim?0:12*3600000)<Date.now()){b.disabled=true;b.textContent="INSCRIÇÕES ENCERRADAS";}
  $("#in-conteudo").hidden=false;$("#in-status").textContent="";
  const p=ponto(i);
  if(p){const map=mapa("in-mapa",16);if(map){map.setView(p,17);marcador(map,p,cor(i.id_categoria));}$("#in-mapa-aviso").textContent="Ponto de encontro confirmado pelo responsável.";}
  else{$("#in-mapa").hidden=true;$("#in-mapa-aviso").textContent="O ponto exato ainda não foi confirmado. A rota usará o endereço informado; confirme o local com a organização.";}
  const atualizar=()=>{$("#in-rota").href=rota(i,$("#in-modo").value);};
  atualizar();$("#in-rota").hidden=false;$("#in-modo").addEventListener("change",atualizar);
}
$("#in-participar").addEventListener("click",async()=>{const b=$("#in-participar");b.disabled=true;try{const r=await api("/iniciativas/"+id+"/participar",{method:"POST"});b.textContent="SOLICITAÇÃO ENVIADA ✓";$("#in-feedback").textContent=r.message;}catch(e){$("#in-feedback").textContent=e.message;b.disabled=false;}});
(async()=>{try{if(!/^\d+$/.test(id))throw Error("Iniciativa inválida.");exibir(await api("/iniciativas/"+id));}catch(e){$("#in-status").textContent=e.message;$("#in-titulo").textContent="INICIATIVA INDISPONÍVEL.";}})();
})();
