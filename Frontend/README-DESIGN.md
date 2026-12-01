# Frontend Urbanauta · Cidade Viva (refatoração visual V2)

Este diretório segue os caminhos públicos usados pelo Express. A primeira fase da refatoração mantém os HTML e JS atuais, sem renomear rotas, arquivos, classes referenciadas no JS ou IDs, para evitar regressões.

## Organização atual e responsabilidade

```text
Frontend/
├── paginas/                       HTML servido pelo Express
│   ├── Home/
│   ├── Auth/
│   ├── AreaVoluntario/
│   │   ├── projetos/
│   │   └── peticoes/
│   └── AreaColaborador/
│       ├── projetos/
│       ├── peticoes/
│       ├── iniciativas/
│       └── colaboradores/
└── public/                        arquivos estáticos servidos pelo Express
    ├── global/
    │   ├── index.css              base legada (header, footer, fontes)
    │   ├── index.js               header conforme permissão do usuário
    │   ├── paginacao.js|css       componente de paginação reutilizável
    │   └── identity/              NOVO: tokens + variações de interface
    │       ├── base.css           tokens, nav, botões, foco e responsividade
    │       ├── home.css           refinamentos só dos cards, preserva hero
    │       ├── public.css         catálogo, detalhamento, voluntário
    │       ├── management.css     painel, CRUDs, iniciativas, cargos
    │       └── auth.css           login e cadastro
    ├── home/                       CSS e JS próprios da home
    ├── auth/                       CSS e JS próprios da autenticação
    ├── voluntario/                 CSS e JS dos catálogos e detalhes
    ├── colaborador/                CSS e JS do gerenciamento
    └── Imagens_paginas/            imagens locais existentes + cartazes SVG originais
```

## Como funciona a cascata

Cada HTML importa **nessa ordem**:
1. `/global/index.css`: base da versão anterior.
2. CSS local da página: mantém classes específicas necessárias ao JS.
3. `/global/identity/base.css`: tokens e fundamentos unificados.
4. `/global/identity/{home|public|management|auth}.css`: identidade do contexto.

As novas regras sobrescrevem as antigas **sem usar !important para pintar páginas inteiras**. Esta é uma fase de transição para preservar a aplicação funcional. Não introduzir novas regras conflitantes nos CSS antigos: para novos componentes, usar os arquivos em `identity/`.

## Decisões visuais

- **A home continua referência**. O hero principal, composto por `letreiro.png` e `imagem_lateral.png`, é preservado; os cards recebem tratamento editorial sem sombras duras repetidas.
- **Páginas públicas** usam a fotografia original da home nos cenários de descoberta e um cartaz SVG próprio (\`arte_voz.svg\`) nas petições; mantêm os dados como texto legível. A gestão usa \`arte_cidade.svg\`. O design suporta uma etapa futura de **imagens individuais de projeto/causa** sem fingir que fotos genéricas representam eventos reais.
- **Gerenciamento** tem grande contraste no cabeçalho, superfícies claras e bordas discretas na operação. Verde reservado a CTA principal; vermelho para remoção, azul para informação.
- **Sem mudanças em banco, controllers ou contratos da API**.
- **Acessibilidade**: foco visível, responsividade, compatibilidade com `prefers-reduced-motion`, imagens decorativas via CSS sem texto alternativo redundante.

## Contratos que não devem ser quebrados

- `/global/index.js` depende de `<body data-area="home|voluntario|gerenciamento">`, `<nav class="menu">` e `<div class="user">`.
- Catálogos e CRUDs dependem de `id` existentes para renderização, paginação, filtros, diálogos e formulários.
- Os caminhos JS `/home/`, `/voluntario/`, `/colaborador/`, `/auth/` continuam como antes.
- As telas de gestão mantêm estilos internos `gp-*`, `gi-*`, `equipe__*`; as páginas públicas mantêm `projeto-card`, `peticao-card`, `destaque-card` etc.

## Próxima etapa técnica de organização (após validar visualmente)

1. Consolidar `gp-*`, `gi-*` e campos de `equipe__*` em `global/components/forms.css` e `global/components/management-list.css` e remover regras duplicadas dos estilos legados.
2. Extrair header/footer de HTML duplicado para parciais se você adotar um mecanismo de templates ou componentes, sem perder o comportamento por permissões.
3. Associar imagens reais aos projetos e petições: campo `imagem` ou imagem por categoria, fallback gráfico local e permissão de upload segura.
4. Validar visualmente desktop/tablet/mobile e testar toda ação JS em ambiente local (CRUD, modal, paginação, sessão, avatar).
5. Só depois renomear pastas/arquivos JS (mudança de caminhos afeta Express e imports). 

## Checklist rápido

- [ ] Home permanece reconhecível e mantém links funcionais
- [ ] Catálogos buscam, paginam e abrem detalhes
- [ ] Petições carregam assinatura e progresso
- [ ] Projetos exibem atividades e botão de manifestação
- [ ] Gestão: criar, editar, excluir/arquivar, abrir modais
- [ ] Equipe: buscar voluntários, promover/rebaixar
- [ ] Iniciativas: aprovar, negar e aceitar pendentes com vagas
- [ ] Login/cadastro e menu por papel
- [ ] Layout mobile sem overflow lateral

**Importante:** estilos novos foram integrados no HTML; se alguém adicionar uma nova página, não esquecer de carregar `base.css` e o CSS do modo correspondente, depois do estilo local. A v2 prioriza estabilidade do backend e legibilidade do frontend.
