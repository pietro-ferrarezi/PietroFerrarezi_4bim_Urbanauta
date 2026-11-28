// Dashboard de gerenciamento: dados sempre vindos do backend, sem indicadores fictícios.
(() => {
  const $ = (seletor) => document.querySelector(seletor);
  const metricas = {
    projetos: $("#metric-projetos"),
    atividades: $("#metric-atividades"),
    peticoes: $("#metric-peticoes"),
    pendentes: $("#metric-pendentes"),
  };
  const lista = $("#painel-pendencias");
  const erroEl = $("#painel-erro");
  const areaIndicadores = $(".painel__indicadores");
  const numero = new Intl.NumberFormat("pt-BR");

  function elemento(tag, classe, conteudo) {
    const el = document.createElement(tag);
    if (classe) el.className = classe;
    if (conteudo !== undefined) el.textContent = conteudo;
    return el;
  }

  function renderizarPendencias(pendencias) {
    if (!pendencias.length) {
      lista.replaceChildren(
        elemento(
          "p",
          "painel__vazio",
          "Tudo em dia! Não há manifestações pendentes nas atividades sob sua responsabilidade.",
        ),
      );
      return;
    }
    const linhas = pendencias.map((atividade) => {
      const linha = elemento("article", "painel__linha");
      const conteudo = elemento("div", "painel__linha-conteudo");
      conteudo.append(elemento("h3", "", atividade.titulo));
      conteudo.append(elemento("p", "", `PROJETO: ${atividade.projeto}`));
      const direita = elemento("div", "painel__linha-direita");
      const qtd = Number(atividade.pendentes) || 0;
      direita.append(
        elemento(
          "span",
          "painel__pill",
          `${qtd} ${qtd === 1 ? "PENDENTE" : "PENDENTES"}`,
        ),
      );
      // O link da área de iniciativas será ativado quando a rota dessa página existir.
      const link = elemento("a", "", "VER ATIVIDADE ↗");
      link.href = `/gerenciamento/iniciativas?atividade=${encodeURIComponent(atividade.id_iniciativa)}`;
      direita.append(link);
      linha.append(conteudo, direita);
      return linha;
    });
    lista.replaceChildren(...linhas);
  }

  async function carregar() {
    try {
      const resposta = await fetch("/gerenciamento/resumo", {
        credentials: "same-origin",
        headers: { Accept: "application/json" },
      });
      if (resposta.status === 401) {
        window.location.assign("/login");
        return;
      }
      if (resposta.status === 403) {
        window.location.assign("/voluntario");
        return;
      }
      if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
      const dados = await resposta.json();
      if (!dados.indicadores || !Array.isArray(dados.pendencias))
        throw new Error("Formato inesperado da API");
      for (const [chave, el] of Object.entries(metricas))
        el.textContent = numero.format(Number(dados.indicadores[chave]) || 0);
      renderizarPendencias(dados.pendencias);
      $("#painel-atualizado").textContent = "DADOS ATUALIZADOS";
    } catch (erro) {
      console.error("Erro ao carregar o painel:", erro);
      erroEl.hidden = false;
      erroEl.textContent =
        "Não foi possível carregar os indicadores. Atualize a página para tentar novamente.";
      lista.replaceChildren(
        elemento(
          "p",
          "painel__vazio",
          "As manifestações estão temporariamente indisponíveis.",
        ),
      );
    } finally {
      areaIndicadores.setAttribute("aria-busy", "false");
      lista.setAttribute("aria-busy", "false");
    }
  }

  async function carregarUsuario() {
    try {
      const r = await fetch("/usuarios/me", { credentials: "same-origin" });
      if (!r.ok) return;
      const user = await r.json();
      if (user.administrador === true)
        $("#atalho-colaboradores").hidden = false;
      if (user.nome)
        $("#painel-saudacao").textContent =
          `Olá, ${user.nome.split(" ")[0]}! Organize suas ações e acompanhe o que precisa da sua atenção.`;
    } catch (erro) {
      console.warn("Não foi possível personalizar o painel:", erro);
    }
  }

  void carregar();
  void carregarUsuario();
})();
