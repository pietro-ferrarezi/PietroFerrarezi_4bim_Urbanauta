(() => {
const {$,el,coords,ponto,centro,api,mapa,marcador,data}=window.Atlas;
const base="/gerenciamento/iniciativas",id=location.pathname.split("/").filter(Boolean).at(-1),novo=id==="nova";
const form=$("#g-form"),f=form.elements;
let iniciativa=null,m=null,pin=null,confirmado=null,publica="",manifestacoes=[],ocupado=false,geo=false,qrPronto=false,alterado=false,consultando=false;
const salvar=$("#g-salvar"),localStatus=$("#g-local-status"),lat=$("#g-lat"),lon=$("#g-lon");
const json=(method,body)=>({method,body:JSON.stringify(body)});
function preencher(select,items){select.replaceChildren(...items.map(i=>{const o=el("option","",i.nome);o.value=i.id;return o;}));}
function pontoAtual(){return coords(lat.value,lon.value)?[Number(lat.value),Number(lon.value)]:null;}
function sugerir(p,confirmar=false,zoom=false){
  if(!p||ocupado)return;
  lat.value=p[0].toFixed(6);lon.value=p[1].toFixed(6);confirmado=confirmar?pontoAtual():null;
  if(m){
    if(!pin){pin=marcador(m,p,"#304bff",true);pin.on("dragend",()=>{const pos=pin.getLatLng();sugerir([pos.lat,pos.lng]);alterado=true;});}
    else pin.setLatLng(p);
    if(zoom)m.setView(p,16);
  }
  localStatus.textContent=confirmar?"Ponto confirmado. Salve a iniciativa para publicar a localização.":"Ponto sugerido. Ajuste e clique em CONFIRMAR PONTO.";
}
function limpar(){confirmado=null;lat.value="";lon.value="";pin?.remove();pin=null;localStatus.textContent="Sem ponto confirmado. Selecione a localização no mapa.";}
function atualizarBusca(){const url=new URL("https://www.google.com/maps/search/");url.searchParams.set("api","1");url.searchParams.set("query",f.localizacao.value.trim()||"Campo Mourão, PR");$("#g-maps").href=url.href;}
function mudarEndereco(){if(confirmado){confirmado=null;localStatus.textContent="Endereço alterado. Confirme novamente o ponto.";}atualizarBusca();alterado=true;}
f.localizacao.addEventListener("input",mudarEndereco);
form.addEventListener("input",()=>{alterado=true;});
for(const campo of [lat,lon])campo.addEventListener("input",()=>{confirmado=null;const p=pontoAtual();if(p){if(pin)pin.setLatLng(p);else if(m){pin=marcador(m,p,"#304bff",true);pin.on("dragend",()=>{const pos=pin.getLatLng();sugerir([pos.lat,pos.lng]);alterado=true;});}}else{pin?.remove();pin=null;}localStatus.textContent="Confirme as coordenadas antes de salvar.";});
$("#g-confirmar-ponto").addEventListener("click",()=>{const p=pontoAtual();if(!p){localStatus.textContent="Selecione um ponto válido primeiro.";return;}sugerir(p,true,true);alterado=true;});
$("#g-limpar-ponto").addEventListener("click",()=>{limpar();alterado=true;});
function iniciarMapa(){m=mapa("g-mapa");if(m)m.on("click",e=>{if(ocupado)return;sugerir([e.latlng.lat,e.latlng.lng]);alterado=true;});const p=iniciativa&&ponto(iniciativa);if(p){sugerir(p,true,true);localStatus.textContent="Localização salva. Você pode ajustar o marcador.";}atualizarBusca();}
function cepLimpo(){return $("#g-cep").value.replace(/\D/g,"");}
$("#g-cep").addEventListener("input",()=>{const c=cepLimpo().slice(0,8);$("#g-cep").value=c.length>5?c.slice(0,5)+"-"+c.slice(5):c;});
async function buscarCep(){
  const c=cepLimpo();if(c.length!==8){localStatus.textContent="Informe os oito dígitos do CEP.";return;}
  if(consultando||ocupado)return;
  consultando=true;$("#g-buscar-cep").disabled=true;localStatus.textContent="Consultando CEP...";
  const anterior=f.localizacao.value;
  try{
    const d=await api(base+"/cep/"+c);
    if(cepLimpo()!==c||f.localizacao.value!==anterior){localStatus.textContent="Endereço alterado durante a busca. Consulte novamente.";return;}
    f.localizacao.value=d.endereco;
    mudarEndereco();limpar();alterado=true;
    if(coords(d.ponto?.latitude,d.ponto?.longitude)){
      sugerir([d.ponto.latitude,d.ponto.longitude],false,true);
      localStatus.textContent="Endereço preenchido e ponto aproximado encontrado. Acrescente o número, ajuste e confirme.";
    }else localStatus.textContent="Endereço preenchido! Acrescente o número ou referência e localize pelo endereço ou no mapa.";
  }catch(e){localStatus.textContent=e.message||"Consulta indisponível. Digite o endereço manualmente.";}
  finally{consultando=false;$("#g-buscar-cep").disabled=false;}
}
$("#g-buscar-cep").addEventListener("click",buscarCep);
$("#g-cep").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();void buscarCep();}});
$("#g-geocodificar").addEventListener("click",async()=>{
  if(!geo){localStatus.textContent="A busca completa requer GEOAPIFY_API_KEY. Use o CEP, consulte no Maps ou marque manualmente.";return;}
  const endereco=f.localizacao.value.trim();if(endereco.length<5){localStatus.textContent="Preencha o endereço completo.";return;}
  const b=$("#g-geocodificar");b.disabled=true;$("#g-resultados").replaceChildren();localStatus.textContent="Localizando endereço...";
  try{
    const d=await api(base+"/geocodificar?endereco="+encodeURIComponent(endereco));
    if(f.localizacao.value.trim()!==endereco)return;
    if(!d.resultados.length){localStatus.textContent="Nenhum resultado. Confira o endereço ou marque manualmente.";return;}
    for(const x of d.resultados){const btn=el("button","atlas-resultado",x.endereco);btn.type="button";btn.addEventListener("click",()=>{sugerir([x.latitude,x.longitude],false,true);$("#g-resultados").replaceChildren();alterado=true;});$("#g-resultados").append(btn);}
    localStatus.textContent="Escolha um resultado e confirme o ponto de encontro.";
  }catch(e){localStatus.textContent=e.message;}finally{b.disabled=false;}
});
form.addEventListener("submit",async e=>{
  e.preventDefault();if(ocupado||consultando)return;
  const p=pontoAtual();
  if((lat.value||lon.value)&&(!p||!confirmado||Math.abs(p[0]-confirmado[0])>1e-7||Math.abs(p[1]-confirmado[1])>1e-7)){$("#g-feedback").textContent="Confirme o ponto no mapa ou remova as coordenadas antes de salvar.";return;}
  ocupado=true;salvar.disabled=true;$("#g-feedback").textContent="Salvando...";
  const d={titulo:f.titulo.value.trim(),descricao:f.descricao.value.trim(),localizacao:f.localizacao.value.trim(),data_inicio:f.data_inicio.value,data_fim:f.data_fim.value,vagas:Number(f.vagas.value),id_projeto:Number(f.id_projeto.value),id_estado:Number(f.id_estado.value),latitude:confirmado?.[0]??null,longitude:confirmado?.[1]??null};
  const controles=[...form.querySelectorAll("input,select,textarea,button")].filter(e=>!e.disabled);
  controles.forEach(e=>e.disabled=true);
  try{
    const r=await api(novo?base:base+"/"+id,json(novo?"POST":"PUT",d));alterado=false;
    if(novo){location.assign(base+"/"+r.id_iniciativa);return;}
    $("#g-feedback").textContent=r.message;
    const atual=await api(base+"/"+id+"/dados");iniciativa=atual.iniciativa;exibirCabecalho();atualizarCheckin();gerarCartao();await carregarInscricoes();
  }catch(e){$("#g-feedback").textContent=e.message;}finally{ocupado=false;salvar.disabled=false;controles.forEach(e=>e.disabled=false);}
});
window.addEventListener("beforeunload",e=>{if(alterado){e.preventDefault();e.returnValue="";}});
function exibirCabecalho(){$("#g-titulo").textContent=iniciativa.titulo;$("#g-subtitulo").textContent=iniciativa.projeto+" · "+iniciativa.estado+" · #"+iniciativa.id_iniciativa;document.title=iniciativa.titulo+" | Gestão Urbanauta";}
function atualizarCheckin(){
  const aberto=iniciativa.checkin_aberto;$("#g-checkin-estado").textContent=aberto?"CHECK-IN ABERTO":"CHECK-IN FECHADO";$("#g-checkin-estado").classList.toggle("atlas-chip--aberto",aberto);
  const b=$("#g-checkin-toggle");b.textContent=aberto?"FECHAR CHECK-IN":"ABRIR CHECK-IN";b.disabled=!aberto&&![1,2].includes(iniciativa.id_estado);
}
$("#g-checkin-toggle").addEventListener("click",async()=>{
  if(alterado||ocupado){$("#g-qr-feedback").textContent="Salve as alterações da iniciativa antes de mudar o check-in.";return;}
  const b=$("#g-checkin-toggle");b.disabled=true;
  try{const d=await api(base+"/"+id+"/checkin",json("PATCH",{aberto:!iniciativa.checkin_aberto}));iniciativa.checkin_aberto=d.aberto;$("#g-qr-feedback").textContent=d.message;if(d.aberto)void carregarInscricoes(true);}catch(e){$("#g-qr-feedback").textContent=e.message;}finally{atualizarCheckin();}
});
function urlCheckin(){
  const entrada=$("#g-url-base").value.trim();
  if(entrada.length>250)throw Error("Endereço do site muito longo para o cartão.");
  const url=new URL(entrada);
  if(!["https:","http:"].includes(url.protocol)||url.username||url.password||url.pathname!=="/"||url.search||url.hash)throw Error("Informe apenas a origem do site, como https://urbanauta.exemplo ou http://192.168.1.10"+(location.port?":"+location.port:"")+".");
  return new URL("/checkin/"+iniciativa.codigo_checkin,url.origin);
}
function linhas(ctx,texto,x,y,max,passo,limite){
  let linha="",n=0;
  for(const palavra of String(texto).split(/\s+/)){const proxima=linha?linha+" "+palavra:palavra;if(ctx.measureText(proxima).width>max&&linha){ctx.fillText(linha,x,y+n*passo,max);linha=palavra;n++;if(n>=limite-1)break;}else linha=proxima;}
  if(n<limite&&linha)ctx.fillText(linha+(n===limite-1&&String(texto).length>80?"…":""),x,y+n*passo,max);
}
function gerarCartao(){
  if(!iniciativa)return;qrPronto=false;
  const aviso=$("#g-qr-aviso"),canvas=$("#g-cartao"),ctx=canvas.getContext("2d");
  $("#g-qr-link").value="";$("#g-copiar").disabled=true;$("#g-baixar").disabled=true;$("#g-imprimir").disabled=true;
  ctx.fillStyle="#f0edff";ctx.fillRect(0,0,1000,620);
  try{
    const url=urlCheckin();$("#g-qr-link").value=url.href;$("#g-copiar").disabled=false;
    aviso.textContent=["localhost","127.0.0.1","[::1]","0.0.0.0"].includes(url.hostname)?"Atenção: localhost não funciona em outro celular. Use o IP da máquina na mesma rede ou a URL publicada.":"Confira se essa URL abre no celular antes de imprimir.";
    if(typeof window.qrcode!=="function")throw Error("Biblioteca QR indisponível. Recarregue a página; o link ainda pode ser copiado.");
    const qr=window.qrcode(0,"M");qr.addData(url.href);qr.make();
    ctx.fillStyle="#0a0a0c";ctx.fillRect(0,0,1000,94);
    ctx.font="bold 42px Arial";ctx.fillStyle="#73f600";ctx.fillText("URBAN",40,60);ctx.fillStyle="#fff";ctx.fillText("AUTA",190,60);
    ctx.font="bold 21px Arial";ctx.textAlign="right";ctx.fillText("CIDADE VIVA / PRESENÇA",960,57);ctx.textAlign="left";
    ctx.fillStyle="#304bff";ctx.font="bold 23px Arial";ctx.fillText("CHECK-IN / INICIATIVA #"+iniciativa.id_iniciativa,40,145);
    ctx.fillStyle="#0a0a0c";ctx.font="bold 43px Arial";linhas(ctx,iniciativa.titulo.toUpperCase(),40,205,500,51,3);
    ctx.font="24px Arial";linhas(ctx,data(iniciativa.data_inicio),40,368,500,29,2);
    ctx.font="20px Arial";linhas(ctx,iniciativa.localizacao,40,435,500,26,3);
    const n=qr.getModuleCount(),size=Math.floor(370/(n+8)),total=size*(n+8),x=600+Math.floor((370-total)/2),y=125+Math.floor((370-total)/2);
    ctx.fillStyle="#fff";ctx.fillRect(x,y,total,total);
    ctx.fillStyle="#000";for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(qr.isDark(r,c))ctx.fillRect(x+(c+4)*size,y+(r+4)*size,size,size);
    ctx.fillStyle="#0a0a0c";ctx.font="bold 19px Arial";ctx.textAlign="center";ctx.fillText("ESCANEIE COM A CÂMERA",785,516);ctx.textAlign="left";
    ctx.fillStyle="#73f600";ctx.fillRect(0,551,1000,69);
    ctx.fillStyle="#0a0a0c";ctx.font="bold 24px Arial";ctx.fillText("A CIDADE NÃO MUDA SOZINHA.",40,594);
    ctx.font="16px Arial";ctx.textAlign="right";ctx.fillText("ENTRE E CONFIRME SUA PRESENÇA",960,594);ctx.textAlign="left";
    qrPronto=true;$("#g-baixar").disabled=false;$("#g-imprimir").disabled=false;
  }catch(e){ctx.fillStyle="#141416";ctx.font="bold 23px Arial";ctx.fillText("QR indisponível. Confira a URL.",40,70,900);aviso.textContent=e.message;}
}
$("#g-url-base").addEventListener("input",gerarCartao);
$("#g-copiar").addEventListener("click",async()=>{const campo=$("#g-qr-link");try{await navigator.clipboard.writeText(campo.value);$("#g-qr-feedback").textContent="Link copiado.";}catch{campo.focus();campo.select();$("#g-qr-feedback").textContent="Copie o link selecionado (Ctrl+C).";}});
$("#g-baixar").addEventListener("click",()=>{if(!qrPronto)return;const a=el("a");a.href=$("#g-cartao").toDataURL("image/png");a.download="urbanauta-checkin-"+id+".png";a.click();});
$("#g-imprimir").addEventListener("click",()=>{if(qrPronto)window.print();});
function exibirInscricoes(){
  const q=$("#g-busca").value.toLowerCase().trim(),filtro=$("#g-filtro").value;
  const items=manifestacoes.filter(m=>(!q||(m.nome+" "+m.email).toLowerCase().includes(q))&&(!filtro||(filtro==="presenca"?m.estado_participacao===2:String(m.id_estado)===filtro)));
  const lista=$("#g-lista");lista.replaceChildren();
  for(const m of items){
    const row=el("article","atlas-inscrito"),info=el("div"),acoes=el("div","atlas-acoes");
    info.append(el("h3","",m.nome),el("p","",m.email),el("small","",m.estado+(m.estado_participacao===2?" · PRESENÇA CONFIRMADA ✓":m.estado_participacao===3?" · DESISTIU":"")));
    const botao=(rotulo,acao,primary=false)=>{const b=el("button","atlas-btn"+(primary?" atlas-btn--primary":""),rotulo);b.type="button";b.disabled=acaoInscricao;b.addEventListener("click",()=>void acao(b));acoes.append(b);};
    if(m.id_estado===1){botao("ACEITAR",b=>decidir(b,m,"aceitar"),true);botao("NEGAR",b=>decidir(b,m,"negar"));}
    if(m.id_estado===2&&![2,3].includes(m.estado_participacao))botao("CONFIRMAR PRESENÇA",b=>presenca(b,m));
    row.append(info,acoes);lista.append(row);
  }
  if(!items.length)lista.append(el("p","atlas-vazio","Nenhuma inscrição corresponde aos filtros."));
}
let consultandoInscricoes=false,acaoInscricao=false,assinaturaLista="",carregamentoInscricoes=null,aceitarPendentesDisponivel=false;
async function carregarInscricoes(silencioso=false){
  if(!iniciativa)return;
  if(consultandoInscricoes)return carregamentoInscricoes;
  consultandoInscricoes=true;
  const atualizar=$("#g-atualizar-presencas");atualizar.disabled=true;
  carregamentoInscricoes=(async()=>{try{
    const d=await api(base+"/"+id+"/manifestacoes");const assinatura=JSON.stringify(d);manifestacoes=d.manifestacoes;
    const pendentes=manifestacoes.filter(m=>m.id_estado===1).length,presencas=manifestacoes.filter(m=>m.estado_participacao===2).length;
    $("#g-resumo").textContent=d.aceitas+"/"+d.vagas+" vagas ocupadas · "+pendentes+" pendentes · "+presencas+" presenças confirmadas";
    aceitarPendentesDisponivel=pendentes>0&&d.aceitas<d.vagas;
    $("#g-aceitar-todos").disabled=!aceitarPendentesDisponivel||acaoInscricao;
    if(assinatura!==assinaturaLista||!silencioso){assinaturaLista=assinatura;exibirInscricoes();}
  }catch(e){if(!silencioso)feedbackInscricao(e.message,"erro");}
  finally{consultandoInscricoes=false;atualizar.disabled=false;}})();
  return carregamentoInscricoes;
}
$("#g-atualizar-presencas").addEventListener("click",()=>void carregarInscricoes());
setInterval(()=>{if(iniciativa?.checkin_aberto&&!document.hidden&&!acaoInscricao&&!ocupado)void carregarInscricoes(true);},5000);
function feedbackInscricao(texto,tipo="info"){
  const aviso=$("#g-inscricao-feedback");
  aviso.dataset.tipo=tipo;aviso.textContent=texto;
}
async function executar(b,url,opcoes){
  if(acaoInscricao)return;
  acaoInscricao=true;
  const lista=$("#g-lista"),lote=$("#g-aceitar-todos");
  lista.setAttribute("aria-busy","true");
  for(const botao of lista.querySelectorAll("button"))botao.disabled=true;
  lote.disabled=true;
  feedbackInscricao("Atualizando inscrição...");
  try{
    if(consultandoInscricoes)await carregamentoInscricoes;
    const d=await api(url,opcoes);
    feedbackInscricao(d.message||"Inscrição atualizada.","sucesso");
  }catch(e){feedbackInscricao(e.message,"erro");}
  finally{
    // Mantém a lista bloqueada durante a atualização, inclusive em filtros.
    await carregarInscricoes();
    acaoInscricao=false;
    lista.setAttribute("aria-busy","false");
    // Se a consulta falhar, não deixe a lista travada.
    for(const botao of lista.querySelectorAll("button"))botao.disabled=false;
    lote.disabled=!aceitarPendentesDisponivel;
  }
}
function decidir(b,m,acao){return executar(b,base+"/"+id+"/manifestacoes/"+m.id_manifestacao,json("PATCH",{acao}));}
function presenca(b,m){return executar(b,base+"/"+id+"/manifestacoes/"+m.id_manifestacao+"/presenca",{method:"POST"});}
$("#g-aceitar-todos").addEventListener("click",e=>void executar(e.currentTarget,base+"/"+id+"/aceitar-pendentes",{method:"POST"}));
$("#g-busca").addEventListener("input",exibirInscricoes);$("#g-filtro").addEventListener("change",exibirInscricoes);
(async()=>{
  try{
    if(!novo&&!/^\d+$/.test(id))throw Error("Iniciativa inválida.");
    const [opcoes,d]=await Promise.all([api(base+"/opcoes"),novo?Promise.resolve(null):api(base+"/"+id+"/dados")]);
    iniciativa=d?.iniciativa||null;publica=d?.public_base_url||location.origin;geo=d?.geocodificacao??opcoes.geocodificacao??false;
    const projetos=opcoes.projetos.slice();
    if(iniciativa&&!projetos.some(p=>Number(p.id)===iniciativa.id_projeto))projetos.push({id:iniciativa.id_projeto,nome:iniciativa.projeto});
    preencher(f.id_projeto,projetos);preencher(f.id_estado,opcoes.estados);
    if(!projetos.length)throw Error("Crie um projeto antes de cadastrar uma iniciativa.");
    if(iniciativa){
      for(const campo of ["titulo","descricao","localizacao","data_inicio","data_fim","vagas","id_projeto","id_estado"])f[campo].value=iniciativa[campo]??"";
      exibirCabecalho();for(const e of document.querySelectorAll("[data-existente]"))e.hidden=false;
      $("#g-url-base").value=publica;$("#g-publico").href="/voluntario/iniciativas/"+id;atualizarCheckin();
    }else f.id_estado.value="1";
    $("#g-conteudo").hidden=false;$("#g-status").textContent="";iniciarMapa();if(iniciativa){gerarCartao();await carregarInscricoes();}
    alterado=false;
    if(location.hash==="#g-inscricoes")document.getElementById("g-inscricoes").scrollIntoView();
  }catch(e){$("#g-status").textContent=e.message;}
})();
})();
