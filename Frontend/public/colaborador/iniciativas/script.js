// Catálogo de iniciativas: cada atividade tem sua própria central de gestão.
(() => {
  const $=s=>document.querySelector(s);
  const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!=null)n.textContent=String(txt);return n;};
  const base="/gerenciamento/iniciativas",lista=$("#lista-iniciativas");
  let iniciativas=[],idExclusao=null;
  const paginador=window.UrbanautaPaginacao.criarPaginador({lista,controles:$("#paginacao-iniciativas"),renderizarItem:linha,porPagina:8});
  async function api(url,opts={}){
    const r=await fetch(url,{credentials:"same-origin",cache:"no-store",headers:{Accept:"application/json"},...opts});
    const d=await r.json().catch(()=>({}));
    if(r.status===401){location.assign("/login");throw Error("Sessão encerrada.");}
    if(!r.ok)throw Error(d.message||"Não foi possível concluir a operação.");
    return d;
  }
  function linha(i){
    const row=el("article","gi-linha"),info=el("div","gi-linha-info"),acoes=el("div","gi-linha-acoes");
    info.append(el("span","gi-sobre","INICIATIVA #"+i.id_iniciativa),el("h3","",i.titulo),el("p","",i.projeto+" · "+i.localizacao));
    const tags=el("div","gi-tags");
    for(const [txt,cls] of [[i.estado,"gi-tag"],[i.aceitas+"/"+i.vagas+" vagas aceitas","gi-tag"],[i.pendentes+" pendentes",i.pendentes?"gi-tag gi-tag--atencao":"gi-tag"],[i.latitude!=null&&i.longitude!=null?"LOCAL CONFIRMADO":"SEM PONTO NO MAPA","gi-tag"]])tags.append(el("span",cls,txt));
    info.append(tags);
    const abrir=el("a","gi-botao primary-btt","GERENCIAR →");abrir.href=base+"/"+i.id_iniciativa;
    const excluir=el("button","gi-botao gi-perigo","EXCLUIR");excluir.type="button";excluir.addEventListener("click",()=>{idExclusao=i.id_iniciativa;$("#feedback-exclusao").hidden=true;$("#exclusao-texto").textContent="Excluir “"+i.titulo+"”? Só será permitido se não houver manifestações registradas.";$("#confirmar-exclusao").showModal();});
    acoes.append(abrir,excluir);row.append(info,acoes);return row;
  }
  function filtrar(){
    const q=$("#busca-iniciativas").value.trim().toLocaleLowerCase("pt-BR"),p=$("#filtro-projeto").value,pend=$("#filtro-pendencias").value==="pendente";
    const itens=iniciativas.filter(i=>[i.titulo,i.projeto,i.localizacao].join(" ").toLocaleLowerCase("pt-BR").includes(q)&&(!p||String(i.id_projeto)===p)&&(!pend||i.pendentes>0));
    $("#contador-iniciativas").textContent=itens.length+" INICIATIVA(S) ENCONTRADA(S)";
    paginador.definirItens(itens);if(!itens.length)lista.append(el("p","gi-vazio","Nenhuma iniciativa encontrada."));
  }
  async function carregar(){
    try{
      const d=await api(base+"/dados");iniciativas=d.iniciativas;
      const select=$("#filtro-projeto"),atual=select.value;select.replaceChildren();const todos=el("option","","Todos os projetos");todos.value="";select.append(todos);
      for(const [id,nome] of new Map(iniciativas.map(i=>[i.id_projeto,i.projeto]))){const o=el("option","",nome);o.value=id;select.append(o);}select.value=atual;
      const destaque=new URLSearchParams(location.search).get("atividade");
      if(destaque&&iniciativas.some(i=>String(i.id_iniciativa)===destaque)){location.replace(base+"/"+destaque+"#g-inscricoes");return;}
      filtrar();
    }catch(e){lista.replaceChildren(el("p","gi-erro",e.message));$("#contador-iniciativas").textContent="FALHA AO CARREGAR";}
  }
  $("#busca-iniciativas").addEventListener("input",filtrar);$("#filtro-projeto").addEventListener("change",filtrar);$("#filtro-pendencias").addEventListener("change",filtrar);
  $("#cancelar-excluir").addEventListener("click",()=>$("#confirmar-exclusao").close());
  $("#confirmar-excluir").addEventListener("click",async()=>{
    const b=$("#confirmar-excluir");b.disabled=true;try{await api(base+"/"+idExclusao,{method:"DELETE"});$("#confirmar-exclusao").close();idExclusao=null;await carregar();}
    catch(e){$("#feedback-exclusao").textContent=e.message;$("#feedback-exclusao").hidden=false;}finally{b.disabled=false;}
  });
  void carregar();
})();
