(() => {
  const $ = s => document.querySelector(s);
  const el = (tag, classe, texto) => {
    const n = document.createElement(tag);
    if (classe) n.className = classe;
    if (texto != null) n.textContent = String(texto);
    return n;
  };
  let dados, filtro = "inscricoes", limite = 6, ocupado = false;
  // Retorna à área anterior somente quando é uma rota conhecida do próprio site.
  try {
    const origem = new URL(document.referrer);
    if (origem.origin === location.origin && /^\/(?:$|voluntario(?:\/.*)?$|gerenciamento(?:\/.*)?$)/.test(origem.pathname)) {
      $("#pp-voltar").href = origem.pathname + origem.search + origem.hash;
    }
  } catch { /* Acesso direto: mantém /voluntario. */ }

  const paginas = ["carimbos", "historico", "conta"];
  const abas = $(".pp-abas");
  const corpo = $(".pp-arquivo__corpo");
  const botoesAbas = [...document.querySelectorAll("[data-pagina]")];
  const reduzirMovimento = window.matchMedia("(prefers-reduced-motion: reduce)");
  let paginaAtual = "carimbos";
  let animacaoAltura, animacaoConteudo;

  function posicionarIndicador() {
    const ativa = botoesAbas.find(b => b.dataset.pagina === paginaAtual);
    if (!ativa || !abas.clientWidth) return;
    const x = ativa.getBoundingClientRect().left - abas.getBoundingClientRect().left;
    abas.style.setProperty("--pp-aba-x", x + "px");
    abas.style.setProperty("--pp-aba-largura", ativa.getBoundingClientRect().width + "px");
    abas.classList.add("pp-abas--indicador");
  }
  if (typeof ResizeObserver !== "undefined") {
    const observer = new ResizeObserver(posicionarIndicador);
    observer.observe(abas);
    botoesAbas.forEach(b => observer.observe(b));
  }
  window.addEventListener("resize", posicionarIndicador);
  if (document.fonts?.ready) document.fonts.ready.then(posicionarIndicador);

  // Mede a altura anterior e a nova em pixels, mas deixa a altura final
  // voltar a auto. Cliques rápidos cancelam a animação anterior sem travar.
  function transicao(conteudo, mudar, direcao = 0) {
    const alturaInicial = corpo.getBoundingClientRect().height;
    animacaoAltura?.cancel();
    animacaoConteudo?.cancel();
    animacaoAltura = null;
    animacaoConteudo = null;
    corpo.style.overflow = "";
    mudar();
    const alturaFinal = corpo.getBoundingClientRect().height;
    if (reduzirMovimento.matches || typeof corpo.animate !== "function") return;

    if (Math.abs(alturaInicial - alturaFinal) > 1) {
      corpo.style.overflow = "clip";
      const a = corpo.animate(
        [{ height: alturaInicial + "px" }, { height: alturaFinal + "px" }],
        { duration: 290, easing: "cubic-bezier(.2,.75,.25,1)" }
      );
      animacaoAltura = a;
      const limpar = () => {
        if (animacaoAltura === a) {
          corpo.style.overflow = "";
          animacaoAltura = null;
        }
      };
      a.onfinish = limpar;
      a.oncancel = limpar;
    }
    const deslocamento = direcao ? "translateX(" + (direcao * 12) + "px)" : "translateY(5px)";
    animacaoConteudo = conteudo.animate(
      [{ opacity: .12, transform: deslocamento }, { opacity: 1, transform: "translate(0,0)" }],
      { duration: 260, easing: "cubic-bezier(.2,.75,.25,1)" }
    );
  }

  botoesAbas.forEach(botao => {
    botao.addEventListener("click", () => {
      const pagina = botao.dataset.pagina;
      if (!paginas.includes(pagina) || ocupado || pagina === paginaAtual) return;
      const direcao = Math.sign(paginas.indexOf(pagina) - paginas.indexOf(paginaAtual));
      transicao($("#pp-pagina-" + pagina), () => {
        paginaAtual = pagina;
        for (const nome of paginas) $("#pp-pagina-" + nome).hidden = nome !== pagina;
        botoesAbas.forEach(b => b.setAttribute("aria-pressed", String(b === botao)));
        posicionarIndicador();
      }, direcao);
    });
  });
  const data = v => {
    if (!v) return "Data não disponível";
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? "Data não disponível" : new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium", timeZone: "America/Sao_Paulo" }).format(d);
  };
  async function api(url, opcoes = {}) {
    const r = await fetch(url, { credentials:"same-origin", cache:"no-store", ...opcoes });
    const json = await r.json().catch(() => ({}));
    if (r.status === 401) { location.assign("/login"); throw new Error("Sessão encerrada."); }
    if (!r.ok) throw new Error(json.message || "Não foi possível concluir a operação.");
    return json;
  }
  const json = (method, body) => ({ method, headers:{"Content-Type":"application/json"}, body:JSON.stringify(body) });
  function retrato(url) { $("#pp-avatar").src = url || "/uploads/perfis/default.jpg"; }
  $("#pp-avatar").addEventListener("error", () => {
    const img = $("#pp-avatar");
    if (!img.src.endsWith("/default.jpg")) retrato(null);
  });
  const simbolos = {
    "primeiro-passo": "M36 37C29 37 26 44 28 52L31 60Q37 57 43 60L46 49C48 42 43 37 36 37Z M32 66Q37 64 42 66L41 72Q37 77 33 72Z M61 25C54 25 51 32 53 40L56 48Q62 45 68 48L71 37C73 30 68 25 61 25Z M57 54Q62 52 67 54L66 60Q62 65 58 60Z",
    "voz-ativa": "M24 44h17l32-16v45L41 57H24z M34 58l6 17h10l-5-17",
    "raizes-urbanas": "M50 78V39 M50 56Q15 58 24 27Q50 25 50 50 M50 49Q51 17 78 24Q84 48 50 57",
    "explorador": "M50 23l8 19 19 8-19 8-8 19-8-19-19-8 19-8z M50 42l8 8-8 8-8-8z",
    "agente": "M50 22v56 M22 50h56 M30 30l40 40 M70 30L30 70"
  };
  function carimbo(c) {
    const item = el("article", "pp-carimbo" + (c.conquistado ? " pp-carimbo--ativo" : ""));
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns,"svg");
    svg.setAttribute("viewBox","0 0 100 100"); svg.setAttribute("aria-hidden","true");
    for (const r of [44,36]) {
      const circle = document.createElementNS(ns,"circle");
      for (const [k,v] of Object.entries({cx:50,cy:50,r,fill:"none",stroke:"currentColor","stroke-width":r===44?3:1,"stroke-dasharray":r===44?"5 2":"none"})) circle.setAttribute(k,v);
      svg.append(circle);
    }
    const path = document.createElementNS(ns,"path");
    path.setAttribute("d",simbolos[c.id] || simbolos.agente); path.setAttribute("fill","none");path.setAttribute("stroke","currentColor");path.setAttribute("stroke-width","4");path.setAttribute("stroke-linecap","round");path.setAttribute("stroke-linejoin","round");svg.append(path);
    item.append(svg,el("h4","",c.nome),el("p","",c.descricao),el("small","",c.conquistado?"CONQUISTADO":"A CONQUISTAR"));
    return item;
  }
  function renderizarPerfil() {
    const u = dados.usuario;
    $("#pp-id").textContent = "Nº " + String(u.id).padStart(5,"0");
    $("#pp-nome").textContent = u.nome;
    $("#pp-editar-nome").setAttribute("aria-label", "Alterar nome: " + u.nome);
    $("#pp-email").textContent = u.email;
    $("#pp-cargo").textContent = u.administrador ? "ADMINISTRADOR" : u.colaborador ? "COLABORADOR" : "VOLUNTÁRIO";
    $("#pp-desde").textContent = u.criado_em ? "Membro desde " + data(u.criado_em) : "Data de cadastro não disponível";
    retrato(u.avatar_url);
    $("#pp-remover-avatar").hidden = !u.avatar_url;
    for (const [k,v] of Object.entries(dados.indicadores)) {
      const n = $("#pp-"+k); if (n) n.textContent = v;
    }
    $("#pp-selos").replaceChildren(...dados.carimbos.map(carimbo));
    $("#pp-total-carimbos").textContent = dados.carimbos.filter(c => c.conquistado).length + " / " + dados.carimbos.length + " CONQUISTADOS";
  }
  function registro(i) {
    const peticao = filtro === "assinaturas";
    const presenca = filtro === "presencas";
    const titulo = peticao ? i.titulo : i.iniciativa;
    const linha = el("article","pp-registro");
    const texto = el("div");
    texto.append(el("h4","",titulo),el("p","",peticao ? "Assinada em " + data(i.data) : i.projeto + " · " + (presenca ? data(i.data_confirmacao) : data(i.inscrito_em))));
    if (!peticao || i.ativo) {
      const link = el("a","",peticao ? "VER PETIÇÃO ↗" : "VER PROJETO ↗");
      link.href = peticao ? "/voluntario/peticoes/"+encodeURIComponent(i.id_peticao) : "/voluntario/projetos/"+encodeURIComponent(i.id_projeto);
      texto.append(link);
    }
    const estado = peticao ? (i.ativo ? "ASSINADA" : "ARQUIVADA") : presenca ? i.estado_participacao : i.estado_manifestacao;
    const ok = peticao || (presenca ? i.id_estado_participacao===2 : i.id_estado_manifestacao===2);
    linha.append(texto,el("span","pp-registro__estado"+(ok?" pp-registro__estado--ok":!presenca&&i.id_estado_manifestacao===1?" pp-registro__estado--pendente":""),estado));
    return linha;
  }
  function renderizarHistorico() {
    const itens = filtro === "assinaturas" ? dados.assinaturas : filtro === "presencas" ? dados.inscricoes.filter(i=>i.id_estado_participacao!=null) : dados.inscricoes;
    $("#pp-historico-lista").replaceChildren(...itens.slice(0,limite).map(registro));
    if (!itens.length) $("#pp-historico-lista").append(el("p","pp-status","Ainda não há registros nesta parte da sua jornada."));
    $("#pp-mais").hidden = itens.length <= limite;
  }
  async function carregar() {
    try {
      dados = await api("/usuarios/passaporte");
      renderizarPerfil(); renderizarHistorico();
      $("#pp-conteudo").hidden = false; $("#pp-status").textContent = "";
      posicionarIndicador();
    } catch (erro) { $("#pp-status").textContent = erro.message; }
  }
  function atualizar() { renderizarPerfil(); }
  const editor = $("#pp-dialog");
  const formNome = $("#pp-form-nome");
  const formAvatar = $("#pp-form-avatar");
  const inputAvatar = $("#pp-input-avatar");
  const previewAvatar = $("#pp-preview-avatar");
  let urlPreview = null;

  function limparPreview() {
    if (urlPreview) URL.revokeObjectURL(urlPreview);
    urlPreview = null;
    previewAvatar.src = dados?.usuario.avatar_url || "/uploads/perfis/default.jpg";
  }
  previewAvatar.addEventListener("error", () => {
    if (!previewAvatar.src.endsWith("/default.jpg")) previewAvatar.src = "/uploads/perfis/default.jpg";
  });
  inputAvatar.addEventListener("change", () => {
    limparPreview();
    const arquivo = inputAvatar.files[0];
    if (!arquivo) return;
    if (arquivo.size > 5 * 1024 * 1024) {
      inputAvatar.value = "";
      $("#pp-feedback").textContent = "Selecione uma imagem de até 5 MB.";
      return;
    }
    // Prévia local, sem enviar nada até clicar no botão de salvar.
    urlPreview = URL.createObjectURL(arquivo);
    previewAvatar.src = urlPreview;
    $("#pp-feedback").textContent = "";
  });

  function abrirEditor(modo = "perfil") {
    if (!dados || ocupado || editor.open) return;
    formNome.hidden = modo === "foto";
    formAvatar.hidden = modo === "nome";
    $("#pp-dialog-titulo").textContent = modo === "foto" ? "ALTERAR FOTO" :
      modo === "nome" ? "ALTERAR NOME" : "EDITAR IDENTIDADE";
    $("#pp-input-nome").value = dados.usuario.nome;
    formAvatar.reset();
    limparPreview();
    $("#pp-feedback").textContent = "";
    editor.showModal();
    if (modo === "foto") inputAvatar.focus();
    else {
      const campo = $("#pp-input-nome");
      campo.focus();
      campo.select();
    }
  }
  editor.addEventListener("close", () => {
    formAvatar.reset();
    limparPreview();
  });
  async function operacao(dialog, feedback, acao) {
    if (ocupado) return;
    ocupado = true;
    const botoes = [...dialog.querySelectorAll("button,input")].filter(n=>!n.disabled);
    botoes.forEach(n=>n.disabled=true);
    feedback.textContent = "Salvando...";
    try { await acao(); } catch (erro) { feedback.textContent = erro.message; }
    finally { ocupado=false; botoes.forEach(n=>n.disabled=false); }
  }
  $("#pp-editar").addEventListener("click", () => abrirEditor());
  $("#pp-editar-2").addEventListener("click", () => abrirEditor());
  $("#pp-editar-foto").addEventListener("click", () => abrirEditor("foto"));
  $("#pp-editar-nome").addEventListener("click", () => abrirEditor("nome"));
  $("#pp-fechar").addEventListener("click", () => $("#pp-dialog").close());
  $("#pp-form-nome").addEventListener("submit", e => {
    e.preventDefault(); const nome = $("#pp-input-nome").value;
    void operacao($("#pp-dialog"),$("#pp-feedback"),async()=>{
      const r=await api("/usuarios/perfil",json("PATCH",{nome})); dados.usuario.nome=r.nome; atualizar(); $("#pp-input-nome").value=r.nome; $("#pp-feedback").textContent=r.message;
    });
  });
  $("#pp-form-avatar").addEventListener("submit", e => {
    e.preventDefault(); const arquivo=$("#pp-input-avatar").files[0];
    if(!arquivo || arquivo.size>5*1024*1024) { $("#pp-feedback").textContent="Selecione uma imagem de até 5 MB."; return; }
    const body=new FormData();body.append("imagem",arquivo);
    void operacao($("#pp-dialog"),$("#pp-feedback"),async()=>{
      const r=await api("/usuarios/avatar",{method:"POST",body}); dados.usuario.avatar_url=r.avatar_url;atualizar(); e.target.reset();limparPreview();$("#pp-feedback").textContent=r.message;
    });
  });
  $("#pp-remover-avatar").addEventListener("click",()=>void operacao($("#pp-dialog"),$("#pp-feedback"),async()=>{
    const r=await api("/usuarios/avatar",{method:"DELETE"}); dados.usuario.avatar_url=null;atualizar();formAvatar.reset();limparPreview();$("#pp-feedback").textContent=r.message;
  }));
  document.querySelectorAll("[data-filtro]").forEach(b=>b.addEventListener("click",()=>{
    if (!dados || ocupado || filtro === b.dataset.filtro) return;
    transicao($("#pp-historico-lista"), () => {
      filtro=b.dataset.filtro;limite=6;document.querySelectorAll("[data-filtro]").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));renderizarHistorico();
    });
  }));
  $("#pp-mais").addEventListener("click",()=>{limite+=6;renderizarHistorico();});
  $("#pp-sair").addEventListener("click",async()=>{
    if(ocupado)return;ocupado=true;$("#pp-sair").disabled=true;
    try{await api("/usuarios/logout",{method:"POST"});location.assign("/");}
    catch(erro){$("#pp-status").textContent=erro.message;$("#pp-status").scrollIntoView();ocupado=false;$("#pp-sair").disabled=false;}
  });
  $("#pp-desativar").addEventListener("click",()=>{$("#pp-form-desativar").reset();$("#pp-feedback-desativar").textContent="";$("#pp-dialog-desativar").showModal();});
  $("#pp-cancelar").addEventListener("click",()=>$("#pp-dialog-desativar").close());
  $("#pp-form-desativar").addEventListener("submit",e=>{
    e.preventDefault();const senha=$("#pp-senha").value;
    void operacao($("#pp-dialog-desativar"),$("#pp-feedback-desativar"),async()=>{
      await api("/usuarios/desativar",json("POST",{senha}));location.assign("/");
    });
  });
  for(const d of [$("#pp-dialog"),$("#pp-dialog-desativar")]) d.addEventListener("cancel",e=>{if(ocupado)e.preventDefault();});
  void carregar();
})();
