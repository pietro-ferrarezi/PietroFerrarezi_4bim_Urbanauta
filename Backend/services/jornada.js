// Conquistas calculadas com dados reais, sem ranking ou pontuação.
export function calcularJornada(inscricoes, assinaturas) {
  const concluidas = inscricoes.filter(i => Number(i.id_estado_participacao) === 2);
  const projetos = new Set(concluidas.map(i => i.id_projeto));
  const categorias = new Set(concluidas.map(i => i.id_categoria));
  const ambientais = concluidas.filter(i => /ambient|ecolog|sustent|natureza/i.test(i.categoria || "")).length;
  const indicadores = {
    atividades: concluidas.length, projetos: projetos.size, assinaturas: assinaturas.length,
    pendentes: inscricoes.filter(i => Number(i.id_estado_manifestacao) === 1).length,
    aceitas: inscricoes.filter(i => Number(i.id_estado_manifestacao) === 2).length
  };
  const carimbos = [
    { id: "primeiro-passo", nome: "Primeiro passo", descricao: "Uma atividade concluída.", conquistado: concluidas.length >= 1 },
    { id: "voz-ativa", nome: "Voz ativa", descricao: "Uma petição assinada.", conquistado: assinaturas.length >= 1 },
    { id: "raizes-urbanas", nome: "Raízes urbanas", descricao: "Três atividades de categorias ambientais concluídas.", conquistado: ambientais >= 3 },
    { id: "explorador", nome: "Explorador urbano", descricao: "Atividades concluídas em duas categorias diferentes.", conquistado: categorias.size >= 2 },
    { id: "agente", nome: "Agente da mudança", descricao: "Dez atividades concluídas.", conquistado: concluidas.length >= 10 }
  ];
  return { indicadores, carimbos };
}
