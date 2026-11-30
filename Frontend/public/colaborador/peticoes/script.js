// CRUD de petições do Gerenciamento. Reutiliza paginação e os estilos de Projetos.
(() => {
  const $ = s => document.querySelector(s);
  const listaEl = $("#lista-peticoes");
  const contadorEl = $("#contador-peticoes");
  const buscaEl = $("#busca-peticoes");
  const editor = $("#editor-peticao");
  const form = $("#form-peticao");
  const feedback = $("#feedback-form");
  const dialog = $("#confirmar-exclusao");
  const feedbackExclusao = $("#feedback-exclusao");
  const numero = new Intl.NumberFormat("pt-BR");
  let peticoes = [], idEdicao = null, idExclusao = null;

  const el = (tag, classe, conteudo) => {
    const node = document.createElement(tag);
    if (classe) node.className = classe;
    if (conteudo != null) node.textContent = String(conteudo);
    return node;
  };
  const mensagem = t => el("p", "gp-mensagem", t);
  const paginador = window.UrbanautaPaginacao.criarPaginador({
    lista: listaEl, controles: $("#paginacao-peticoes"), renderizarItem: criarLinha, porPagina: 8
  });

  async function solicitar(url, opcoes = {}) {
    const resposta = await fetch(url, {
      credentials: "same-origin",
      headers: { Accept: "application/json", ...(opcoes.body ? { "Content-Type": "application/json" } : {}) },
      ...opcoes
    });
    if (resposta.status === 401) { location.assign("/login"); throw new Error("Sessão encerrada."); }
    const dados = await resposta.json().catch(() => ({}));
    if (!resposta.ok) throw new Error(dados.message || `Erro HTTP ${resposta.status}`);
    return dados;
  }

  function criarLinha(p) {
    const linha = el("article", "gp-linha");
    const info = el("div", "gp-linha-info");
    info.append(el("span", "gp-linha-codigo", `PETIÇÃO #${String(p.id_peticao).padStart(3, "0")}`));
    info.append(el("h3", "", p.titulo));
    info.append(el("p", "", p.lead || p.descricao || "Petição comunitária"));
    const assinaturas = Math.max(0, Number(p.qtd_assinaturas) || 0);
    const meta = Math.max(1, Number(p.meta_assinatura) || 1);
    const tags = el("div", "gp-tags");
    tags.append(el("span", "gp-tag gp-tag--neutra", `${numero.format(assinaturas)} ASSINATURAS`));
    tags.append(el("span", "gp-tag", `META: ${numero.format(meta)}`));
    info.append(tags);
    const barra = el("div", "gp-progresso");
    const preenchimento = el("span", "");
    preenchimento.style.width = `${Math.min(100, (assinaturas / meta) * 100)}%`;
    barra.append(preenchimento);
    barra.setAttribute("role", "progressbar");
    barra.setAttribute("aria-label", `Progresso das assinaturas da petição ${p.titulo}`);
    barra.setAttribute("aria-valuemin", "0");
    barra.setAttribute("aria-valuemax", "100");
    barra.setAttribute("aria-valuenow", String(Math.round(Math.min(100, assinaturas / meta * 100))));
    info.append(barra);
    const acoes = el("div", "gp-linha-acoes");
    const ver = el("a", "gp-botao gp-botao--simples", "VER ↗");
    ver.href = `/voluntario/peticoes/${encodeURIComponent(p.id_peticao)}`;
    const editar = el("button", "gp-botao gp-botao--editar", "EDITAR");
    editar.type = "button";
    editar.addEventListener("click", () => abrirEditor(p));
    const excluir = el("button", "gp-botao gp-botao--perigo-texto", "ARQUIVAR");
    excluir.type = "button";
    excluir.addEventListener("click", () => abrirExclusao(p));
    acoes.append(ver, editar, excluir);
    linha.append(info, acoes);
    return linha;
  }

  function atualizarLista() {
    const termo = buscaEl.value.trim().toLocaleLowerCase("pt-BR");
    const filtradas = peticoes.filter(p => `${p.titulo ?? ""} ${p.lead ?? ""} ${p.descricao ?? ""}`.toLocaleLowerCase("pt-BR").includes(termo));
    contadorEl.textContent = `${filtradas.length} ${filtradas.length === 1 ? "PETIÇÃO" : "PETIÇÕES"} ${termo ? "ENCONTRADAS" : "NA GESTÃO"}`;
    paginador.definirItens(filtradas);
    if (!filtradas.length) listaEl.append(mensagem(termo ? "Nenhuma petição corresponde à busca." : "Nenhuma petição sob sua gestão. Comece criando uma nova."));
  }

  async function carregar() {
    listaEl.setAttribute("aria-busy", "true");
    try {
      const dados = await solicitar("/gerenciamento/peticoes/dados");
      if (!Array.isArray(dados.peticoes)) throw new Error("Resposta inesperada da API.");
      peticoes = dados.peticoes;
      atualizarLista();
    } catch (e) {
      console.error("Falha ao carregar petições:", e);
      contadorEl.textContent = "PETIÇÕES INDISPONÍVEIS";
      paginador.limpar();
      listaEl.replaceChildren(mensagem(e.message));
    } finally { listaEl.setAttribute("aria-busy", "false"); }
  }

  function abrirEditor(p = null) {
    idEdicao = p?.id_peticao ?? null;
    form.reset();
    feedback.hidden = true;
    form.elements.titulo.value = p?.titulo ?? "";
    form.elements.lead.value = p?.lead ?? "";
    form.elements.descricao.value = p?.descricao ?? "";
    form.elements.meta_assinatura.value = p?.meta_assinatura ?? "";
    $("#editor-titulo").textContent = p ? "EDITAR PETIÇÃO" : "NOVA PETIÇÃO";
    $("#editor-descricao").textContent = p ? `Alterando a petição #${p.id_peticao}.` : "Preencha os campos para publicar uma causa.";
    $("#salvar-peticao").textContent = p ? "SALVAR ALTERAÇÕES" : "CRIAR PETIÇÃO";
    editor.hidden = false;
    editor.scrollIntoView({ behavior: "smooth", block: "start" });
    form.elements.titulo.focus({ preventScroll: true });
  }
  function fecharEditor() { editor.hidden = true; idEdicao = null; feedback.hidden = true; }

  async function salvar(ev) {
    ev.preventDefault();
    const botao = $("#salvar-peticao");
    if (botao.disabled || !form.reportValidity()) return;
    const dados = {
      titulo: form.elements.titulo.value.trim(),
      lead: form.elements.lead.value.trim(),
      descricao: form.elements.descricao.value.trim(),
      meta_assinatura: Number(form.elements.meta_assinatura.value)
    };
    botao.disabled = true;
    feedback.hidden = true;
    try {
      await solicitar(idEdicao ? `/gerenciamento/peticoes/${idEdicao}` : "/gerenciamento/peticoes", {
        method: idEdicao ? "PUT" : "POST", body: JSON.stringify(dados)
      });
      fecharEditor();
      buscaEl.value = "";
      await carregar();
      $("#secao-lista").scrollIntoView({ behavior: "smooth" });
    } catch (e) { feedback.textContent = e.message; feedback.hidden = false; }
    finally { botao.disabled = false; }
  }

  function abrirExclusao(p) {
    idExclusao = p.id_peticao;
    $("#exclusao-texto").textContent = `Deseja arquivar “${p.titulo}”? A petição deixará de aparecer para os voluntários, mas suas assinaturas serão preservadas.`;
    feedbackExclusao.hidden = true;
    dialog.showModal();
  }
  async function excluir() {
    if (!idExclusao) return;
    const botao = $("#confirmar-excluir");
    botao.disabled = true;
    feedbackExclusao.hidden = true;
    try {
      await solicitar(`/gerenciamento/peticoes/${idExclusao}`, { method: "DELETE" });
      dialog.close();
      idExclusao = null;
      await carregar();
    } catch (e) { feedbackExclusao.textContent = e.message; feedbackExclusao.hidden = false; }
    finally { botao.disabled = false; }
  }

  $("#nova-peticao").addEventListener("click", () => abrirEditor());
  $("#fechar-editor").addEventListener("click", fecharEditor);
  $("#cancelar-editor").addEventListener("click", fecharEditor);
  $("#cancelar-excluir").addEventListener("click", () => dialog.close());
  $("#confirmar-excluir").addEventListener("click", excluir);
  form.addEventListener("submit", salvar);
  buscaEl.addEventListener("input", atualizarLista);
  void carregar();
})();
