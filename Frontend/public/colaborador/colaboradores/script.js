(() => {
  const $ = seletor => document.querySelector(seletor);
  const lista = $("#lista");
  const buscaEquipe = $("#busca");
  const filtro = $("#filtro");
  const mensagem = $("#mensagem");
  const total = $("#qtd-colaboradores");
  const resultados = $("#resultado-voluntarios");
  const avisoBusca = $("#resultado-aviso");
  const formBusca = $("#form-buscar");
  const inputBusca = $("#busca-voluntario");
  let equipe = [];
  let ultimoTermo = "";
  let buscaEmAndamento = false;

  const criar = (tag, classe, texto) => {
    const el = document.createElement(tag);
    if (classe) el.className = classe;
    if (texto !== undefined) el.textContent = String(texto);
    return el;
  };
  const paginador = window.UrbanautaPaginacao.criarPaginador({
    lista, controles: $("#paginacao-colaboradores"), renderizarItem: renderizarEquipe, porPagina: 8
  });

  function avisar(texto, erro = false) {
    mensagem.textContent = texto;
    mensagem.classList.toggle("equipe__mensagem--erro", erro);
    mensagem.hidden = false;
  }

  function adicionarBotao(container, usuario, texto, acao, perigo = false) {
    const botao = criar("button", `equipe__botao${perigo ? " equipe__botao--remover" : ""}`, texto);
    botao.type = "button";
    botao.disabled = usuario.ativo === false;
    botao.addEventListener("click", () => alterar(usuario, acao, botao));
    container.append(botao);
  }

  function criarPessoa(usuario) {
    const pessoa = criar("div", "equipe__pessoa");
    pessoa.append(criar("h4", "", usuario.nome), criar("p", "", usuario.email));
    pessoa.append(criar("span", "equipe__identificador", `USUÁRIO #${usuario.id_usuario}`));
    return pessoa;
  }

  function renderizarEquipe(usuario) {
    const linha = criar("article", "equipe__linha");
    const acoes = criar("div", "equipe__acoes");
    acoes.append(criar("span", `equipe__papel ${usuario.administrador ? "equipe__papel--admin" : "equipe__papel--gestor"}`, usuario.administrador ? "ADMINISTRADOR" : "COLABORADOR"));
    if (usuario.administrador) {
      adicionarBotao(acoes, usuario, "REBAIXAR A COLABORADOR", "remover-admin", true);
    } else {
      adicionarBotao(acoes, usuario, "+ ADMINISTRADOR", "promover-admin");
      adicionarBotao(acoes, usuario, "REMOVER COLABORADOR", "remover-colaborador", true);
    }
    if (usuario.ativo === false) acoes.append(criar("span", "equipe__inativo", "CONTA DESATIVADA"));
    linha.append(criarPessoa(usuario), acoes);
    return linha;
  }

  function renderizarVoluntario(usuario) {
    const linha = criar("article", "equipe__linha equipe__linha--resultado");
    const acoes = criar("div", "equipe__acoes");
    acoes.append(criar("span", "equipe__papel", "VOLUNTÁRIO"));
    adicionarBotao(acoes, usuario, "+ COLABORADOR", "promover-colaborador");
    adicionarBotao(acoes, usuario, "+ ADMINISTRADOR", "promover-admin");
    linha.append(criarPessoa(usuario), acoes);
    return linha;
  }

  function filtrarEquipe() {
    const termo = buscaEquipe.value.trim().toLocaleLowerCase("pt-BR");
    const cargo = filtro.value;
    const filtrados = equipe.filter(u =>
      `${u.nome} ${u.email}`.toLocaleLowerCase("pt-BR").includes(termo) &&
      (cargo === "todos" || (cargo === "administrador" && u.administrador) ||
       (cargo === "colaborador" && !u.administrador))
    );
    if (filtrados.length) paginador.definirItens(filtrados);
    else {
      paginador.limpar();
      lista.replaceChildren(criar("p", "equipe__vazio", "Nenhuma pessoa da equipe corresponde aos filtros."));
    }
    total.textContent = equipe.length.toLocaleString("pt-BR");
  }

  async function solicitar(url, opcoes = {}) {
    const r = await fetch(url, { credentials: "same-origin", headers: { Accept: "application/json" }, ...opcoes });
    if (r.status === 401) { location.assign("/login"); throw new Error("Sessão expirada."); }
    if (r.status === 403) { location.assign("/gerenciamento"); throw new Error("Acesso negado."); }
    const dados = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(dados.message || `Erro HTTP ${r.status}`);
    return dados;
  }

  async function carregarEquipe() {
    lista.setAttribute("aria-busy", "true");
    try {
      const dados = await solicitar("/gerenciamento/colaboradores/dados");
      if (!Array.isArray(dados.colaboradores)) throw new Error("Formato inesperado da API.");
      equipe = dados.colaboradores;
      filtrarEquipe();
    } catch (e) {
      lista.replaceChildren(criar("p", "equipe__vazio", "Não foi possível carregar a equipe."));
      avisar(e.message, true);
    } finally {
      lista.setAttribute("aria-busy", "false");
    }
  }

  async function buscarVoluntarios(termo) {
    if (buscaEmAndamento) return;
    if (termo.length < 2 || termo.length > 100) {
      avisoBusca.textContent = "Digite pelo menos 2 caracteres para buscar.";
      resultados.replaceChildren();
      return;
    }
    buscaEmAndamento = true;
    ultimoTermo = termo;
    const botao = formBusca.querySelector("button[type=submit]");
    botao.disabled = true;
    avisoBusca.textContent = "Buscando voluntários...";
    resultados.replaceChildren();
    try {
      const dados = await solicitar(`/gerenciamento/colaboradores/buscar?q=${encodeURIComponent(termo)}`);
      if (!Array.isArray(dados.voluntarios)) throw new Error("Formato inesperado da busca.");
      avisoBusca.textContent = dados.voluntarios.length
        ? `${dados.voluntarios.length} resultado(s). Confira o e-mail e o ID antes de promover.`
        : "Nenhum voluntário encontrado. Pessoas que já fazem parte da equipe aparecem abaixo.";
      resultados.replaceChildren(...dados.voluntarios.map(renderizarVoluntario));
    } catch (e) {
      avisoBusca.textContent = e.message;
    } finally {
      buscaEmAndamento = false;
      botao.disabled = false;
    }
  }

  let alterando=false;
  function confirmarCargo(texto,remover) {
    const dialog=$("#equipe-confirmacao");
    $("#equipe-confirmacao-texto").textContent=texto;
    $("#equipe-confirmacao-acao").textContent=remover?"CONFIRMAR REMOÇÃO":"CONFIRMAR PROMOÇÃO";
    dialog.returnValue="cancelar";
    return new Promise(resolve=>{
      dialog.addEventListener("close",()=>resolve(dialog.returnValue==="confirmar"),{once:true});
      dialog.showModal();
    });
  }
  async function alterar(usuario, acao, botao) {
    const configuracoes = {
      "promover-colaborador": { metodo: "POST", sufixo: "", pergunta: `Promover ${usuario.nome} (${usuario.email}) a colaborador?` },
      "promover-admin": { metodo: "POST", sufixo: "/administrador", pergunta: `Promover ${usuario.nome} (${usuario.email}) a ADMINISTRADOR? Terá acesso a todos os projetos, petições e à gestão de cargos.` },
      "remover-colaborador": { metodo: "DELETE", sufixo: "", pergunta: `Rebaixar ${usuario.nome} (${usuario.email}) a voluntário? Vínculos existentes podem impedir a operação.` },
      "remover-admin": { metodo: "DELETE", sufixo: "/administrador", pergunta: `Rebaixar ${usuario.nome} (${usuario.email}) a colaborador?` }
    };
    const config = configuracoes[acao];
    if (!config || alterando) return;
    alterando = true;
    if (!(await confirmarCargo(config.pergunta, acao.startsWith("remover")))) { alterando=false; return; }
    botao.disabled = true;
    mensagem.hidden = true;
    try {
      const dados = await solicitar(`/gerenciamento/colaboradores/${encodeURIComponent(usuario.id_usuario)}${config.sufixo}`, { method: config.metodo });
      await carregarEquipe();
      avisar(dados.message);
      if (ultimoTermo && inputBusca.value.trim() === ultimoTermo) await buscarVoluntarios(ultimoTermo);
      else resultados.replaceChildren();
    } catch (e) { avisar(e.message, true); }
    finally { botao.disabled = false; alterando=false; }
  }

  formBusca.addEventListener("submit", e => {
    e.preventDefault();
    void buscarVoluntarios(inputBusca.value.trim());
  });
  buscaEquipe.addEventListener("input", filtrarEquipe);
  filtro.addEventListener("change", filtrarEquipe);
  void carregarEquipe();
})();
