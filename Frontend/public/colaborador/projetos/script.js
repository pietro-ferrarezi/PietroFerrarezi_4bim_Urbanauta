// CRUD de projetos do Gerenciamento. Reusa a paginação global.
(() => {
  const $ = (s) => document.querySelector(s);
  const listaEl = $("#lista-projetos");
  const contadorEl = $("#contador-projetos");
  const buscaEl = $("#busca-projetos");
  const filtroEl = $("#filtro-estado");
  const editor = $("#editor-projeto");
  const form = $("#form-projeto");
  const feedback = $("#feedback-form");
  const dialog = $("#confirmar-exclusao");
  const feedbackExclusao = $("#feedback-exclusao");
  let projetos = [];
  let opcoes = { categorias: [], estados: [] };
  let idEdicao = null;
  let idExclusao = null;
  let carregado = false;
  let enviandoImagem = false;

  const paginador = window.UrbanautaPaginacao.criarPaginador({
    lista: listaEl, controles: $("#paginacao-projetos"), renderizarItem: criarLinha, porPagina: 8
  });

  const el = (tag, classe, conteudo) => {
    const node = document.createElement(tag);
    if (classe) node.className = classe;
    if (conteudo !== undefined && conteudo !== null) node.textContent = String(conteudo);
    return node;
  };
  const mensagem = (conteudo) => el("p", "gp-mensagem", conteudo);

  async function solicitar(url, opcoesFetch = {}) {
    const resposta = await fetch(url, {
      credentials: "same-origin",
      headers: { Accept: "application/json", ...(opcoesFetch.body && !(opcoesFetch.body instanceof FormData) ? { "Content-Type": "application/json" } : {}) },
      ...opcoesFetch
    });
    if (resposta.status === 401) { location.assign("/login"); throw new Error("Sessão encerrada."); }
    if (resposta.status === 403) throw new Error("Você não tem permissão para esta operação.");
    const dados = await resposta.json().catch(() => ({}));
    if (!resposta.ok) throw new Error(dados.message || `Erro HTTP ${resposta.status}`);
    return dados;
  }

  function criarLinha(projeto) {
    const linha = el("article", "gp-linha");
    const info = el("div", "gp-linha-info");
    info.append(el("span", "gp-linha-codigo", `PROJETO #${String(projeto.id_projeto).padStart(3, "0")}`));
    info.append(el("h3", "", projeto.titulo));
    info.append(el("p", "", projeto.lead));
    const tags = el("div", "gp-tags");
    tags.append(el("span", "gp-tag", projeto.categoria));
    tags.append(el("span", "gp-tag gp-tag--estado", projeto.estado));
    const n = Number(projeto.total_atividades) || 0;
    tags.append(el("span", "gp-tag gp-tag--neutra", `${n} ${n === 1 ? "ATIVIDADE" : "ATIVIDADES"}`));
    info.append(tags);

    const acoes = el("div", "gp-linha-acoes");
    const visualizar = el("a", "gp-botao gp-botao--simples", "VER ↗");
    visualizar.href = `/voluntario/projetos/${encodeURIComponent(projeto.id_projeto)}`;
    const editar = el("button", "gp-botao gp-botao--editar", "EDITAR");
    editar.type = "button";
    editar.addEventListener("click", () => abrirEditor(projeto));
    const excluir = el("button", "gp-botao gp-botao--perigo-texto", "EXCLUIR");
    excluir.type = "button";
    excluir.addEventListener("click", () => abrirExclusao(projeto));
    acoes.append(visualizar, editar, excluir);
    linha.append(info, acoes);
    return linha;
  }

  function atualizarLista() {
    const termo = buscaEl.value.trim().toLocaleLowerCase("pt-BR");
    const estado = filtroEl.value;
    const filtrados = projetos.filter((p) => {
      const busca = `${p.titulo} ${p.lead} ${p.categoria} ${p.descricao ?? ""}`.toLocaleLowerCase("pt-BR");
      return busca.includes(termo) && (!estado || String(p.id_estado) === estado);
    });
    contadorEl.textContent = `${filtrados.length} ${filtrados.length === 1 ? "PROJETO" : "PROJETOS"} ${filtrados.length === projetos.length ? "NA GESTÃO" : "ENCONTRADOS"}`;
    paginador.definirItens(filtrados);
    if (!filtrados.length) listaEl.append(mensagem(projetos.length ? "Nenhum projeto corresponde aos filtros." : "Ainda não existem projetos sob sua gestão. Comece criando um novo."));
  }

  function preencherSelect(select, itens, vazio) {
    select.replaceChildren(el("option", "", vazio));
    select.firstChild.value = "";
    for (const item of itens) {
      const option = el("option", "", item.nome);
      option.value = item.id;
      select.append(option);
    }
  }

  async function carregar() {
    listaEl.setAttribute("aria-busy", "true");
    try {
      const [dados, seletores] = await Promise.all([
        solicitar("/gerenciamento/projetos/dados"),
        carregado ? Promise.resolve(opcoes) : solicitar("/gerenciamento/projetos/opcoes")
      ]);
      if (!Array.isArray(dados.projetos) || !Array.isArray(seletores.categorias) || !Array.isArray(seletores.estados)) throw new Error("Dados inesperados da API.");
      projetos = dados.projetos;
      opcoes = seletores;
      if (!carregado) {
        preencherSelect(form.elements.id_categoria, opcoes.categorias, "Selecione a categoria");
        preencherSelect(form.elements.id_estado, opcoes.estados, "Selecione o estado");
        preencherSelect(filtroEl, opcoes.estados, "Todos os estados");
        carregado = true;
      }
      atualizarLista();
    } catch (erro) {
      console.error("Falha ao carregar projetos:", erro);
      contadorEl.textContent = "PROJETOS INDISPONÍVEIS";
      paginador.limpar();
      listaEl.replaceChildren(mensagem(erro.message || "Não foi possível carregar os projetos."));
    } finally { listaEl.setAttribute("aria-busy", "false"); }
  }

  function abrirEditor(projeto = null) {
    if (enviandoImagem) return;
    idEdicao = projeto?.id_projeto ?? null;
    $("#gp-imagem-painel").hidden = !projeto;
    $("#gp-imagem-form").reset();
    $("#gp-imagem-feedback").textContent = "";
    mostrarImagem(projeto?.imagem_url);
    form.reset();
    feedback.hidden = true;
    form.elements.titulo.value = projeto?.titulo ?? "";
    form.elements.lead.value = projeto?.lead ?? "";
    form.elements.descricao.value = projeto?.descricao ?? "";
    form.elements.id_categoria.value = projeto?.id_categoria ?? "";
    form.elements.id_estado.value = projeto?.id_estado ?? "";
    $("#editor-titulo").textContent = projeto ? "EDITAR PROJETO" : "NOVO PROJETO";
    $("#editor-descricao").textContent = projeto ? `Alterando o projeto #${projeto.id_projeto}.` : "Preencha as informações para publicar o projeto.";
    $("#salvar-projeto").textContent = projeto ? "SALVAR ALTERAÇÕES" : "CRIAR PROJETO";
    editor.hidden = false;
    editor.scrollIntoView({ behavior: "smooth", block: "start" });
    form.elements.titulo.focus({ preventScroll: true });
  }

  function fecharEditor() { if (enviandoImagem) return; editor.hidden = true; idEdicao = null; feedback.hidden = true; }
  async function salvar(evento) {
    evento.preventDefault();
    const botao = $("#salvar-projeto");
    if (enviandoImagem || botao.disabled || !form.reportValidity()) return;
    const dados = {
      titulo: form.elements.titulo.value.trim(), lead: form.elements.lead.value.trim(),
      descricao: form.elements.descricao.value.trim(),
      id_categoria: Number(form.elements.id_categoria.value),
      id_estado: Number(form.elements.id_estado.value)
    };
    botao.disabled = true;
    feedback.hidden = true;
    try {
      const criando = !idEdicao;
      const salvo = await solicitar(idEdicao ? `/gerenciamento/projetos/${idEdicao}` : "/gerenciamento/projetos", {
        method: idEdicao ? "PUT" : "POST", body: JSON.stringify(dados)
      });
      fecharEditor();
      buscaEl.value = "";
      filtroEl.value = "";
      await carregar();
      contadorEl.textContent += " · ALTERAÇÕES SALVAS";
      if (criando && salvo.id_projeto) {
        const novo = projetos.find(p => p.id_projeto === salvo.id_projeto);
        if (novo) { abrirEditor(novo); $("#gp-imagem-feedback").textContent = "Projeto criado! Se quiser, adicione uma foto."; return; }
      }
      $("#secao-lista").scrollIntoView({ behavior: "smooth" });
    } catch (erro) {
      feedback.textContent = erro.message;
      feedback.hidden = false;
    } finally { botao.disabled = false; }
  }

  function abrirExclusao(projeto) {
    idExclusao = projeto.id_projeto;
    $("#exclusao-texto").textContent = `Deseja excluir “${projeto.titulo}”? Essa ação não pode ser desfeita.`;
    feedbackExclusao.hidden = true;
    dialog.showModal();
  }
  async function excluir() {
    if (!idExclusao) return;
    const botao = $("#confirmar-excluir");
    botao.disabled = true;
    feedbackExclusao.hidden = true;
    try {
      await solicitar(`/gerenciamento/projetos/${idExclusao}`, { method: "DELETE" });
      dialog.close();
      idExclusao = null;
      await carregar();
    } catch (erro) {
      feedbackExclusao.textContent = erro.message;
      feedbackExclusao.hidden = false;
    } finally { botao.disabled = false; }
  }

  function mostrarImagem(url) {
    const preview = $("#gp-imagem-preview");
    preview.hidden = !url;
    if (url) preview.src = url; else preview.removeAttribute("src");
    $("#gp-imagem-remover").hidden = !url;
  }
  async function alterarImagem(remover) {
    if (!idEdicao || enviandoImagem || $("#salvar-projeto").disabled) return;
    const arquivo = $("#gp-imagem-arquivo").files[0];
    const aviso = $("#gp-imagem-feedback");
    if (!remover && (!arquivo || arquivo.size > 5 * 1024 * 1024)) {
      aviso.textContent = "Selecione uma imagem de até 5 MB."; return;
    }
    const id = idEdicao;
    enviandoImagem = true;
    const botoes = [...$("#gp-imagem-painel").querySelectorAll("input,button"), $("#salvar-projeto")];
    botoes.forEach(b => b.disabled = true);
    aviso.textContent = "Processando imagem...";
    try {
      const body = new FormData();
      if (!remover) body.append("imagem", arquivo);
      const r = await solicitar("/gerenciamento/projetos/" + id + "/imagem", remover ? { method: "DELETE" } : { method: "POST", body });
      const p = projetos.find(p => p.id_projeto === id);
      if (p) p.imagem_url = r.imagem_url;
      mostrarImagem(r.imagem_url);
      $("#gp-imagem-form").reset();
      aviso.textContent = r.message;
    } catch (erro) { aviso.textContent = erro.message; }
    finally { enviandoImagem = false; botoes.forEach(b => b.disabled = false); }
  }
  $("#gp-imagem-form").addEventListener("submit", e => { e.preventDefault(); void alterarImagem(false); });
  $("#gp-imagem-remover").addEventListener("click", () => void alterarImagem(true));
  $("#novo-projeto").addEventListener("click", () => abrirEditor());
  $("#fechar-editor").addEventListener("click", fecharEditor);
  $("#cancelar-editor").addEventListener("click", fecharEditor);
  $("#cancelar-excluir").addEventListener("click", () => dialog.close());
  $("#confirmar-excluir").addEventListener("click", excluir);
  form.addEventListener("submit", salvar);
  buscaEl.addEventListener("input", atualizarLista);
  filtroEl.addEventListener("change", atualizarLista);
  void carregar();
})();
