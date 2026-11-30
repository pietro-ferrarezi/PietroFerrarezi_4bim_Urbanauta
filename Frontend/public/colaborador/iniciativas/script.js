// Gerenciamento de iniciativas e manifestações, sem registrar participação/check-in.
(() => {
  const $ = s => document.querySelector(s);
  const el = (tag, cls, txt) => { const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=String(txt);return e; };
  const b = (titulo, classe, acao) => {const e=el('button',classe,titulo);e.type='button';e.addEventListener('click',acao);return e;};
  const base='/gerenciamento/iniciativas';
  let iniciativas=[], projetos=[], estados=[], manifestacoes=[], idEdicao=null, idExclusao=null, idSolicitacoes=null;
  const form=$('#form-iniciativa');
  const lista=$('#lista-iniciativas');
  const paginador=window.UrbanautaPaginacao.criarPaginador({lista,controles:$('#paginacao-iniciativas'),renderizarItem:linha,porPagina:8});
  const pagSolicitacoes=window.UrbanautaPaginacao.criarPaginador({lista:$('#lista-solicitacoes'),controles:$('#paginacao-solicitacoes'),renderizarItem:linhaSolicitacao,porPagina:8});

  async function api(url, opts={}) {
    const r=await fetch(url,{credentials:'same-origin',headers:{Accept:'application/json',...(opts.body?{'Content-Type':'application/json'}:{})},...opts});
    if(r.status===401){location.assign('/login');throw new Error('Sessão encerrada.');}
    const dados=await r.json().catch(()=>({}));
    if(!r.ok)throw new Error(dados.message || `Erro HTTP ${r.status}`);
    return dados;
  }
  const erro=(seletor,m)=>{const e=$(seletor);e.textContent=m;e.hidden=false;};
  function preencher(select, itens, vazio){select.replaceChildren();const primeiro=el('option','',vazio);primeiro.value='';select.append(primeiro);for(const item of itens){const op=el('option','',item.nome);op.value=item.id;select.append(op);}}
  const dataHora=s=>s?new Date(s).toLocaleString('pt-BR'): 'Não definida';

  function linha(i){
    const box=el('article','gi-linha');const info=el('div','gi-linha-info');
    info.append(el('span','gi-sobre',`INICIATIVA #${i.id_iniciativa}`),el('h3','',i.titulo),el('p','',`${i.projeto} · ${i.localizacao}`));
    const tags=el('div','gi-tags');
    for(const [txt,c] of [[i.estado,'gi-tag'],[`${i.aceitas}/${i.vagas} vagas aceitas`,'gi-tag'],[`${i.pendentes} pendentes`,i.pendentes?'gi-tag gi-tag--atencao':'gi-tag']])tags.append(el('span',c,txt));
    info.append(tags);
    const acoes=el('div','gi-linha-acoes');
    acoes.append(b('SOLICITAÇÕES', 'gi-botao',()=>abrirSolicitacoes(i)),b('EDITAR','gi-botao',()=>abrirEditor(i)),b('EXCLUIR','gi-botao gi-perigo',()=>abrirExclusao(i)));
    box.append(info,acoes);return box;
  }
  function filtrar(){
    const q=$('#busca-iniciativas').value.trim().toLocaleLowerCase('pt-BR');
    const p=$('#filtro-projeto').value, soPendentes=$('#filtro-pendencias').value==='pendente';
    const itens=iniciativas.filter(i=>`${i.titulo} ${i.projeto} ${i.localizacao}`.toLocaleLowerCase('pt-BR').includes(q)&&(!p||String(i.id_projeto)===p)&&(!soPendentes||Number(i.pendentes)>0));
    $('#contador-iniciativas').textContent=`${itens.length} ${itens.length===1?'INICIATIVA':'INICIATIVAS'} ENCONTRADAS`;
    paginador.definirItens(itens);
    if(!itens.length)lista.append(el('p','gi-vazio',iniciativas.length?'Nenhuma iniciativa corresponde aos filtros.':'Você ainda não gerencia iniciativas. Crie uma no botão acima.'));
  }
  async function carregar(){
    try{
      const [d,o]=await Promise.all([api(`${base}/dados`),api(`${base}/opcoes`)]);
      iniciativas=d.iniciativas; projetos=o.projetos;estados=o.estados;
      preencher(form.elements.id_projeto,projetos,'Selecione o projeto');
      preencher(form.elements.id_estado,estados,'Selecione o estado');
      const projetoAtual=$('#filtro-projeto').value;
      preencher($('#filtro-projeto'),projetos,'Todos os projetos');
      $('#filtro-projeto').value=projetoAtual;
      filtrar();
      const destaque=new URLSearchParams(location.search).get('atividade');
      if(destaque && !idSolicitacoes){const achada=iniciativas.find(i=>String(i.id_iniciativa)===destaque);if(achada)await abrirSolicitacoes(achada);}
    }catch(e){console.error(e);lista.replaceChildren(el('p','gi-erro',e.message));$('#contador-iniciativas').textContent='FALHA AO CARREGAR';}
  }
  function abrirEditor(i=null){
    idEdicao=i?.id_iniciativa??null;form.reset();$('#feedback-form').hidden=true;
    form.elements.titulo.value=i?.titulo??''; form.elements.descricao.value=i?.descricao??'';
    form.elements.localizacao.value=i?.localizacao??'';form.elements.data_inicio.value=i?.data_inicio??'';
    form.elements.data_fim.value=i?.data_fim??'';form.elements.vagas.value=i?.vagas??'';
    form.elements.id_projeto.value=i?.id_projeto??'';form.elements.id_estado.value=i?.id_estado??'';
    // Em iniciativas existentes, o projeto pode não ser mais editável pelo responsável;
    // não omitir a opção atual para que o formulário continue válido.
    if(i && !projetos.some(p=>Number(p.id)===Number(i.id_projeto))){const op=el('option','',i.projeto);op.value=i.id_projeto;form.elements.id_projeto.append(op);form.elements.id_projeto.value=i.id_projeto;}
    $('#editor-titulo').textContent=i?'EDITAR INICIATIVA':'NOVA INICIATIVA';
    $('#salvar-iniciativa').textContent=i?'SALVAR ALTERAÇÕES':'CRIAR INICIATIVA';
    $('#editor-iniciativa').hidden=false;$('#editor-iniciativa').scrollIntoView({behavior:'smooth'});
  }
  function fecharEditor(){$('#editor-iniciativa').hidden=true;idEdicao=null;}
  async function salvar(event){event.preventDefault();if(!form.reportValidity())return;
    const btn=$('#salvar-iniciativa');btn.disabled=true;$('#feedback-form').hidden=true;
    const dados={titulo:form.elements.titulo.value.trim(),descricao:form.elements.descricao.value.trim(),localizacao:form.elements.localizacao.value.trim(),data_inicio:form.elements.data_inicio.value,data_fim:form.elements.data_fim.value,vagas:Number(form.elements.vagas.value),id_projeto:Number(form.elements.id_projeto.value),id_estado:Number(form.elements.id_estado.value)};
    try{await api(idEdicao?`${base}/${idEdicao}`:base,{method:idEdicao?'PUT':'POST',body:JSON.stringify(dados)});fecharEditor();await carregar();$('#secao-lista').scrollIntoView({behavior:'smooth'});}
    catch(e){erro('#feedback-form',e.message);}finally{btn.disabled=false;}
  }
  function abrirExclusao(i){idExclusao=i.id_iniciativa;$('#feedback-exclusao').hidden=true;$('#exclusao-texto').textContent=`Excluir “${i.titulo}”? Só será permitido se não houver manifestações registradas. Esta ação é permanente.`;$('#confirmar-exclusao').showModal();}
  async function excluir(){const btn=$('#confirmar-excluir');btn.disabled=true;$('#feedback-exclusao').hidden=true;try{await api(`${base}/${idExclusao}`,{method:'DELETE'});$('#confirmar-exclusao').close();idExclusao=null;await carregar();}catch(e){erro('#feedback-exclusao',e.message);}finally{btn.disabled=false;}}

  async function abrirSolicitacoes(i){idSolicitacoes=i.id_iniciativa;$('#painel-solicitacoes').hidden=false;$('#solicitacoes-titulo').textContent=`SOLICITAÇÕES · ${i.titulo}`;$('#filtro-manifestacoes').value='';await carregarSolicitacoes();$('#painel-solicitacoes').scrollIntoView({behavior:'smooth'});}
  async function carregarSolicitacoes(){if(!idSolicitacoes)return;
    $('#feedback-solicitacoes').hidden=true;
    try{const d=await api(`${base}/${idSolicitacoes}/manifestacoes`);manifestacoes=d.manifestacoes;
      const pendentes=manifestacoes.filter(m=>m.id_estado===1).length;
      $('#solicitacoes-resumo').textContent=`${d.aceitas} aceitas / ${d.vagas} vagas · ${pendentes} pendentes`;
      $('#aceitar-todos').disabled=!pendentes||d.aceitas>=d.vagas;
      filtrarSolicitacoes();
    }catch(e){erro('#feedback-solicitacoes',e.message);}
  }
  function filtrarSolicitacoes(){const f=$('#filtro-manifestacoes').value;const filtradas=manifestacoes.filter(m=>!f||String(m.id_estado)===f);pagSolicitacoes.definirItens(filtradas);if(!filtradas.length)$('#lista-solicitacoes').append(el('p','gi-vazio','Nenhuma solicitação encontrada.'));}
  function linhaSolicitacao(m){const linha=el('article','gi-linha');const info=el('div','gi-linha-info');info.append(el('h3','',m.nome),el('p','',`${m.email} · Usuário #${m.id_usuario} · Solicitado em ${dataHora(m.data)}`));const tags=el('div','gi-tags');tags.append(el('span',m.id_estado===1?'gi-tag gi-tag--atencao':'gi-tag',m.estado));info.append(tags);linha.append(info);
    if(m.id_estado===1){const acoes=el('div','gi-linha-acoes');acoes.append(b('ACEITAR','gi-botao',()=>decidir(m.id_manifestacao,'aceitar')),b('NEGAR','gi-botao gi-perigo',()=>decidir(m.id_manifestacao,'negar')));linha.append(acoes);}return linha;}
  async function decidir(id,acao){if(!confirm(`Deseja ${acao} esta solicitação?`))return;
    try{await api(`${base}/${idSolicitacoes}/manifestacoes/${id}`,{method:'PATCH',body:JSON.stringify({acao})});await Promise.all([carregarSolicitacoes(),carregar()]);}
    catch(e){erro('#feedback-solicitacoes',e.message);}
  }
  async function aceitarTodos(){const i=iniciativas.find(i=>Number(i.id_iniciativa)===Number(idSolicitacoes));if(!i)return;
    if(!confirm(`Aceitar até ${Math.max(0,i.vagas-i.aceitas)} solicitações pendentes de “${i.titulo}”, por ordem de inscrição?`))return;
    const btn=$('#aceitar-todos');btn.disabled=true;
    try{const d=await api(`${base}/${idSolicitacoes}/aceitar-pendentes`,{method:'POST'});await Promise.all([carregarSolicitacoes(),carregar()]);$('#feedback-solicitacoes').textContent=d.message;$('#feedback-solicitacoes').hidden=false;}
    catch(e){erro('#feedback-solicitacoes',e.message);await carregarSolicitacoes();erro('#feedback-solicitacoes',e.message);}
  }
  $('#nova-iniciativa').addEventListener('click',()=>abrirEditor());
  $('#fechar-editor').addEventListener('click',fecharEditor);$('#cancelar-editor').addEventListener('click',fecharEditor);
  form.addEventListener('submit',salvar);
  $('#busca-iniciativas').addEventListener('input',filtrar);$('#filtro-projeto').addEventListener('change',filtrar);$('#filtro-pendencias').addEventListener('change',filtrar);
  $('#confirmar-excluir').addEventListener('click',excluir);$('#cancelar-excluir').addEventListener('click',()=>$('#confirmar-exclusao').close());
  $('#fechar-solicitacoes').addEventListener('click',()=>{$('#painel-solicitacoes').hidden=true;idSolicitacoes=null;});
  $('#filtro-manifestacoes').addEventListener('change',filtrarSolicitacoes);$('#aceitar-todos').addEventListener('click',aceitarTodos);
  void carregar();
})();
