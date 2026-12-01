(() => {
const {$,el,centro,cor,ponto,data,api,mapa,marcador,linkIniciativa}=window.Atlas;
const m=mapa("atlas-mapa");let itens=[],pins=[],usuario=null,selecionado=null;
const lista=$("#atlas-lista");
function exibir(ajustar=true){
  const q=$("#atlas-busca").value.trim().toLocaleLowerCase("pt-BR"),cat=$("#atlas-categoria").value,dias=Number($("#atlas-data").value),vagas=$("#atlas-vagas").checked;
  const limite=Date.now()+dias*86400000;
  const filtrados=itens.filter(i=>(!q||[i.titulo,i.projeto,i.localizacao,i.categoria].join(" ").toLocaleLowerCase("pt-BR").includes(q))&&(!cat||String(i.id_categoria)===cat)&&(!vagas||i.vagas_restantes>0)&&(!dias||new Date(i.data_inicio+"-03:00").getTime()<=limite));
  pins.forEach(p=>p.remove());pins=[];lista.replaceChildren();const pontos=[];
  const categorias=new Map();
  for(const i of filtrados){
    const p=ponto(i),box=el("article","atlas-item");
    const marca=el("span","atlas-item__categoria",i.categoria);marca.style.color=cor(i.id_categoria);
    const titulo=el("h3","",i.titulo);
    box.append(marca,titulo,el("p","",data(i.data_inicio)),el("p","",i.localizacao),el("small","",i.vagas_restantes+" vagas disponíveis"+(!p?" · Ponto ainda não confirmado":"")));
    const acao=el("div","atlas-acoes");acao.append(linkIniciativa(i));box.append(acao);
    if(p&&m){
      categorias.set(i.id_categoria,i.categoria);
      const pin=marcador(m,p,cor(i.id_categoria));pins.push(pin);pontos.push(p);
      const popup=el("div","atlas-popup");popup.append(el("strong","",i.titulo),el("p","",data(i.data_inicio)),el("p","",i.localizacao),linkIniciativa(i));pin.bindPopup(popup);
      const localizar=el("button","atlas-btn","◎ Mostrar no mapa");localizar.type="button";localizar.addEventListener("click",()=>{m.setView(p,16);pin.openPopup();box.classList.add("atlas-item--selecionado");if(selecionado&&selecionado!==box)selecionado.classList.remove("atlas-item--selecionado");selecionado=box;});acao.prepend(localizar);
      pin.on("click",()=>{selecionado?.classList.remove("atlas-item--selecionado");selecionado=box;box.classList.add("atlas-item--selecionado");lista.scrollTop=box.offsetTop-lista.offsetTop;});
    }
    lista.append(box);
  }
  if(!filtrados.length)lista.append(el("p","atlas-vazio","Nenhuma iniciativa corresponde aos filtros."));
  $("#atlas-contador").textContent=filtrados.length+" iniciativas encontradas";
  $("#atlas-pontos").textContent=pontos.length+" no mapa";
  $("#atlas-legenda").replaceChildren(...[...categorias].map(([id,nome])=>{const n=el("span","atlas-legenda-item");const dot=el("i");dot.style.background=cor(id);n.append(dot,document.createTextNode(nome));return n;}));
  if(m&&ajustar){if(pontos.length)m.fitBounds(pontos,{padding:[35,35],maxZoom:15});else m.setView(centro,13);}
}
for(const id of ["atlas-busca","atlas-categoria","atlas-data","atlas-vagas"])$("#"+id).addEventListener(id==="atlas-busca"?"input":"change",()=>exibir());
$("#atlas-localizar").addEventListener("click",()=>{
  const aviso=$("#atlas-mapa-aviso");
  if(!m||!navigator.geolocation){aviso.textContent="Localização indisponível neste navegador.";return;}
  aviso.textContent="Buscando sua localização...";
  navigator.geolocation.getCurrentPosition(p=>{
    usuario?.remove();usuario=L.circleMarker([p.coords.latitude,p.coords.longitude],{radius:8,color:"#fff",weight:3,fillColor:"#304bff",fillOpacity:1}).addTo(m);
    usuario.bindPopup("Você está aqui").openPopup();m.setView(usuario.getLatLng(),15);aviso.textContent="Sua localização é exibida apenas neste navegador.";
  },()=>{aviso.textContent="Não foi possível acessar sua localização. Autorize a permissão e use HTTPS ou localhost.";},{timeout:10000,maximumAge:60000});
});
(async()=>{try{const r=await api("/iniciativas/mapa");itens=r.iniciativas;const categorias=new Map(itens.map(i=>[i.id_categoria,i.categoria]));for(const [id,nome] of [...categorias].sort((a,b)=>a[1].localeCompare(b[1],"pt-BR"))){const o=el("option","",nome);o.value=id;$("#atlas-categoria").append(o);}exibir();}catch(e){$("#atlas-contador").textContent=e.message;}})();
})();
