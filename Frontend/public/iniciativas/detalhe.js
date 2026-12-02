(() => {
const {$,ponto,data,api,mapa,marcador,cor,rota,localizar}=window.Atlas;const id=location.pathname.split("/").filter(Boolean).at(-1);let i,m,map=null,origem=null,camada=null,pinOrigem=null,escolhendo=false,sequencia=0,buscaOrigem=0;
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
  else if(!d.inscricoes_abertas){b.disabled=true;b.textContent="INSCRIÇÕES ENCERRADAS";}
  $("#in-conteudo").hidden=false;$("#in-status").textContent="";
  const p=ponto(i);
  if(p){map=mapa("in-mapa",16);if(map){map.setView(p,17);marcador(map,p,cor(i.id_categoria));}$("#in-mapa-aviso").textContent="Ponto de encontro confirmado pelo responsável.";}
  else{$("#in-mapa").hidden=true;$("#in-mapa-aviso").textContent="O ponto exato ainda não foi confirmado. A rota usará o endereço informado; confirme o local com a organização.";}
  const atualizar=()=>{$("#in-rota").href=rota(i,$("#in-modo").value);};
  atualizar();$("#in-rota").hidden=false;
  if(d.rota_interna&&map&&p){
    $("#in-rota-interna").hidden=false;
    map.attributionControl.addAttribution('<a href="https://www.geoapify.com/">Geoapify</a>');
    map.on("click",e=>{if(escolhendo){escolhendo=false;void calcular([e.latlng.lat,e.latlng.lng]);}});
    $("#in-escolher-origem").addEventListener("click",()=>{buscaOrigem++;escolhendo=true;$("#in-rota-resumo").textContent="Clique no mapa para marcar a origem."});
    $("#in-origem").addEventListener("click",async()=>{
      escolhendo=false;
      const botao=$("#in-origem"),resumo=$("#in-rota-resumo"),vez=++buscaOrigem;
      botao.disabled=true;resumo.textContent="Buscando sua localização pelo navegador...";
      try{
        const {ponto:p,precisao}=await localizar();
        if(vez!==buscaOrigem)return;
        // Uma localização muito imprecisa não é uma boa origem para navegação.
        if(precisao!==null&&precisao>1000){
          map.setView(p,13);escolhendo=true;
          resumo.textContent="A localização estimada tem margem superior a 1 km. Clique no mapa para confirmar sua partida.";
          return;
        }
        await calcular(p);
      }catch(e){if(vez===buscaOrigem)resumo.textContent=e.message+" Você também pode escolher a partida no mapa.";}
      finally{botao.disabled=false;}
    });
  }
  $("#in-modo").addEventListener("change",()=>{atualizar();if(origem&&!$("#in-rota-interna").hidden)void calcular(origem);});
}
async function calcular(p){
  origem=p;const vez=++sequencia,resumo=$("#in-rota-resumo"),modo=$("#in-modo").value;
  camada?.remove();camada=null;pinOrigem?.remove();
  pinOrigem=L.circleMarker(p,{radius:7,color:"#fff",weight:3,fillColor:"#0a0a0c",fillOpacity:1}).addTo(map).bindPopup("Seu ponto de partida");
  if(modo==="transit"){resumo.textContent="Para transporte público, consulte a rota no Google Maps.";return;}
  resumo.textContent="Calculando trajeto...";
  try{
    const r=await api("/iniciativas/"+id+"/rota",{method:"POST",body:JSON.stringify({latitude:p[0],longitude:p[1],modo})});
    if(vez!==sequencia)return;
    camada=L.geoJSON(r.geometria,{style:{color:"#304bff",weight:5,opacity:.85}}).addTo(map);
    map.fitBounds(camada.getBounds(),{padding:[25,25]});
    resumo.textContent=new Intl.NumberFormat("pt-BR",{maximumFractionDigits:1}).format(r.distancia/1000)+" km · "+Math.max(1,Math.round(r.segundos/60))+" min estimados";
  }catch(e){if(vez===sequencia)resumo.textContent=e.message;}
}
$("#in-participar").addEventListener("click",async()=>{const b=$("#in-participar");b.disabled=true;try{const r=await api("/iniciativas/"+id+"/participar",{method:"POST"});b.textContent="SOLICITAÇÃO ENVIADA ✓";$("#in-feedback").textContent=r.message;}catch(e){$("#in-feedback").textContent=e.message;b.disabled=false;}});
(async()=>{try{if(!/^\d+$/.test(id))throw Error("Iniciativa inválida.");exibir(await api("/iniciativas/"+id));}catch(e){$("#in-status").textContent=e.message;$("#in-titulo").textContent="INICIATIVA INDISPONÍVEL.";}})();
})();
