# Arquitetura do Urbanauta

[Voltar ao README](../README.md) · DW1 / UTFPR

Documentação técnica da aplicação.

Base: [código consultado, commit `8c8bb164`](https://github.com/pietro-ferrarezi/PietroFerrarezi_4bim_Urbanauta/tree/8c8bb16494fc048586ad75554f3e9d3cddeebb63), integrado à `main` no commit [`231d9f7`](https://github.com/pietro-ferrarezi/PietroFerrarezi_4bim_Urbanauta/tree/231d9f7031a82b8b2f2ecf396287ee065a0b460f). A documentação descreve a implementação existente, não uma proposta de reestruturação. A revisão foi estática; não houve uma nova execução do servidor ou do banco.

> **Ideia central:** o Urbanauta conecta voluntários, projetos urbanos, iniciativas presenciais e petições. A participação gera um histórico que aparece no Passaporte.

## Sumário

- [01 / Arquitetura em uma página](#01--arquitetura-em-uma-página)
- [02 / Como o servidor nasce](#02--como-o-servidor-nasce)
- [03 / Mapa de navegação](#03--mapa-de-navegação)
- [04 / Índice de páginas e arquivos](#04--índice-de-páginas-e-arquivos)
- [05 / Os sete roteadores](#05--os-sete-roteadores)
- [06 / Fluxo 1: login, sessão e permissões](#06--fluxo-1-login-sessão-e-permissões)
- [07 / Fluxo 2: da iniciativa ao carimbo](#07--fluxo-2-da-iniciativa-ao-carimbo)
- [08 / Fluxo 3: mapa, CEP e cálculo de rota](#08--fluxo-3-mapa-cep-e-cálculo-de-rota)
- [09 / Fluxo 4: petições e Passaporte](#09--fluxo-4-petições-e-passaporte)
- [10 / Modelo relacional: o núcleo dos dados](#10--modelo-relacional-o-núcleo-dos-dados)
- [11 / Mapa dos controllers e services](#11--mapa-dos-controllers-e-services)
- [12 / Rastreamento de uma requisição](#12--rastreamento-de-uma-requisição)

## 01 / Arquitetura em uma página

```mermaid
flowchart TD
  U[Pessoa no navegador] <--> F[Frontend: HTML, CSS e JS]
  F <-->|HTTP: HTML, arquivos e JSON| E[Express: Backend/app.js]
  E --> R[Routes: selecionam a operação]
  R --> M[Middleware: autenticação e permissões quando exigidas]
  M --> C[Controllers: regras e respostas]
  C <--> S[Services: operações reutilizáveis]
  C <--> P[database.js: Pool do pg]
  S <--> P
  P <--> D[(PostgreSQL)]
  S --> X[SMTP e armazenamento de imagens]
  C --> G[ViaCEP, BrasilAPI e Geoapify]
  F --> L[Leaflet e mapas OpenStreetMap]
  C -->|JSON ou status HTTP| F
```

**Classificação:** aplicação web full-stack monolítica, organizada em camadas, com frontend multipágina e API HTTP orientada a recursos. A organização lembra MVC: as Views são HTML/CSS/JS, os Controllers tratam as requisições, e a persistência é feita com SQL diretamente no PostgreSQL. Não há ORM, camada separada de Models, React, microserviços ou JWT.

| Camada | O que faz | Onde procurar |
|---|---|---|
| Inicialização | Configura servidor, arquivos estáticos, sessão e rotas | [`Backend/app.js`](../Backend/app.js) |
| Conexão | Cria um pool de conexões PostgreSQL | [`Backend/database.js`](../Backend/database.js) |
| Página | Define estrutura e campos da interface | [`Frontend/paginas/`](../Frontend/paginas) |
| JS de interface | Eventos, `fetch`, atualização do DOM | [`Frontend/public/`](../Frontend/public) |
| Rotas | Associa método HTTP e caminho à função | [`Backend/routes/`](../Backend/routes) |
| Middleware | Verifica sessão, papéis, limites, uploads | [`Backend/Middleware/`](../Backend/Middleware) |
| Controller | Valida dados, aplica regras, executa SQL e responde | [`Backend/controllers/`](../Backend/controllers) |
| Service | Reutiliza lógica de e-mail, códigos, imagens e conquistas | [`Backend/services/`](../Backend/services) |
| Banco | Guarda dados, relacionamentos e restrições | [`Documentação/criar_tabelas.sql`](./criar_tabelas.sql) |

## 02 / Como o servidor nasce

`npm run dev` executa `nodemon ./Backend/app.js`. O `package.json` declara módulos ES (`type: module`).

1. `dotenv.config()` lê as variáveis do `.env`.
2. [`database.js`](../Backend/database.js) instancia `new Pool(...)` com `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASS` e `DB_NAME`.
3. `express.json()` permite ler o JSON enviado nos corpos das requisições.
4. `express.static(...)` disponibiliza os arquivos de [`Frontend/public`](../Frontend/public) por URL. Por exemplo, `/auth/login.js` aponta para [`Frontend/public/auth/login.js`](../Frontend/public/auth/login.js).
5. `express-session` usa `connect-pg-simple` para guardar sessões em uma tabela `session` do PostgreSQL, criada automaticamente se necessária. O navegador recebe o cookie de identificação da sessão (`connect.sid`); os dados da sessão ficam no servidor.
6. O Express registra os sete roteadores.
7. `app.listen(PORT)` inicia o servidor e o teste `SELECT NOW()` verifica a conexão. `PORT` vem do `.env`, com padrão 3030.

**Por que [`paginas`](../Frontend/paginas) não está dentro de [`public`](../Frontend/public)?** As páginas são entregues por rotas com `res.sendFile(...)`, permitindo exigir autenticação e permissões antes de enviar o HTML. CSS, JS e imagens estáticas são carregados diretamente de [`public`](../Frontend/public). O controle de acesso às informações reais também é feito nas rotas da API, independentemente de o HTML estar visível.

## 03 / Mapa de navegação

```mermaid
flowchart TD
  H[Home /] --> L[Login /login]
  H --> C[Cadastro /cadastrar]
  C --> V[Verificação /verificar-email]
  L --> R[Recuperação /recuperar-senha]
  R --> L
  L -->|Conta não verificada| V
  L -->|Conta verificada| A[Área do voluntário /voluntario]
  V --> A
  A --> P[Projetos /voluntario/projetos]
  A --> T[Petições /voluntario/peticoes]
  A --> M[Mapa Vivo /voluntario/mapa]
  P --> PD[Projeto individual]
  PD --> I[Iniciativa individual]
  M --> I
  T --> TD[Petição individual]
  A --> PP[Passaporte /passaporte]
  A -->|Colaborador ou administrador| G[Gerenciamento /gerenciamento]
  G --> GP[Projetos]
  G --> GT[Petições]
  G --> GI[Iniciativas]
  GI --> GC[Central: nova ou por ID]
  G -->|Apenas administrador| GE[Colaboradores]
  GC -->|QR Code| QR[Check-in /checkin/:codigo]
  QR -->|Sem sessão: login e retorno| L
  QR -->|Presença confirmada| PP
```

As setas mostram os caminhos principais, não todos os links existentes. O cabeçalho compartilhado `public/global/index.js` consulta `GET /usuarios/me`, monta o menu conforme os papéis e cria o link do avatar para o Passaporte. O Passaporte tem sua própria interface. A página de check-in pode ser aberta antes do login; sua API é protegida.

## 04 / Índice de páginas e arquivos

Prefixos: HTMLs em [`Frontend/paginas/`](../Frontend/paginas); JS em [`Frontend/public/`](../Frontend/public). Os caminhos HTTP são as URLs completas, sem `localhost` ou porta.

| URL da página (GET) | HTML relativo a `paginas/` | JS principal relativo a `public/` | Principais APIs |
|---|---|---|---|
| `/` | [`Home/index.html`](../Frontend/paginas/Home/index.html) | [`home/script.js`](../Frontend/public/home/script.js) | GET `/projetos/destaques` |
| `/login` | [`Auth/login.html`](../Frontend/paginas/Auth/login.html) | [`auth/login.js`](../Frontend/public/auth/login.js) | POST `/usuarios/login` |
| `/cadastrar` | [`Auth/cadastro.html`](../Frontend/paginas/Auth/cadastro.html) | [`auth/cadastrar.js`](../Frontend/public/auth/cadastrar.js) | POST `/usuarios/cadastro` |
| `/verificar-email` | [`Auth/verificar_email.html`](../Frontend/paginas/Auth/verificar_email.html) | [`auth/verificar_email.js`](../Frontend/public/auth/verificar_email.js) | GET `/usuarios/verificacao-email`; POST `/usuarios/verificar-email`, `/usuarios/reenviar-codigo` |
| `/recuperar-senha` | [`Auth/recuperar_senha.html`](../Frontend/paginas/Auth/recuperar_senha.html) | [`auth/recuperar_senha.js`](../Frontend/public/auth/recuperar_senha.js) | POST `/usuarios/recuperar-senha`, `/usuarios/redefinir-senha` |
| `/checkin/:codigo` | [`Auth/checkin.html`](../Frontend/paginas/Auth/checkin.html) | [`iniciativas/checkin.js`](../Frontend/public/iniciativas/checkin.js) | GET/POST `/iniciativas/checkin/:codigo` |
| `/passaporte` | [`Passaporte/passaporte.html`](../Frontend/paginas/Passaporte/passaporte.html) | [`passaporte/script.js`](../Frontend/public/passaporte/script.js) | GET `/usuarios/passaporte`; PATCH `/usuarios/perfil`; POST/DELETE `/usuarios/avatar`; POST `/usuarios/desativar`, `/usuarios/logout` |
| `/voluntario` | [`AreaVoluntario/voluntario.html`](../Frontend/paginas/AreaVoluntario/voluntario.html) | [`voluntario/voluntario.js`](../Frontend/public/voluntario/voluntario.js) | GET `/projetos/destaques`, `/peticoes/destaques` |
| `/voluntario/projetos` | [`AreaVoluntario/projetos/projetos_cat.html`](../Frontend/paginas/AreaVoluntario/projetos/projetos_cat.html) | [`voluntario/projetos/script.js`](../Frontend/public/voluntario/projetos/script.js) | GET `/projetos` |
| `/voluntario/projetos/:id` | [`AreaVoluntario/projetos/projeto.html`](../Frontend/paginas/AreaVoluntario/projetos/projeto.html) | [`voluntario/projetos/detalhe/script.js`](../Frontend/public/voluntario/projetos/detalhe/script.js) | GET `/projetos/:id`; POST `/iniciativas/:id/participar` |
| `/voluntario/peticoes` | [`AreaVoluntario/peticoes/peticoes_cat.html`](../Frontend/paginas/AreaVoluntario/peticoes/peticoes_cat.html) | [`voluntario/peticoes/script.js`](../Frontend/public/voluntario/peticoes/script.js) | GET `/peticoes` |
| `/voluntario/peticoes/:id` | [`AreaVoluntario/peticoes/peticao.html`](../Frontend/paginas/AreaVoluntario/peticoes/peticao.html) | [`voluntario/peticoes/detalhe/script.js`](../Frontend/public/voluntario/peticoes/detalhe/script.js) | GET `/peticoes/:id`; POST `/peticoes/:id/assinar` |
| `/voluntario/mapa` | [`AreaVoluntario/iniciativas/mapa.html`](../Frontend/paginas/AreaVoluntario/iniciativas/mapa.html) | [`iniciativas/explorar.js`](../Frontend/public/iniciativas/explorar.js) | GET `/iniciativas/mapa` |
| `/voluntario/iniciativas/:id` | [`AreaVoluntario/iniciativas/iniciativa.html`](../Frontend/paginas/AreaVoluntario/iniciativas/iniciativa.html) | [`iniciativas/detalhe.js`](../Frontend/public/iniciativas/detalhe.js) | GET `/iniciativas/:id`; POST `/iniciativas/:id/participar`, `/iniciativas/:id/rota` |
| `/gerenciamento` | [`AreaColaborador/colaborador.html`](../Frontend/paginas/AreaColaborador/colaborador.html) | [`colaborador/script.js`](../Frontend/public/colaborador/script.js) | GET `/gerenciamento/resumo`, `/usuarios/me` |
| `/gerenciamento/projetos` | [`AreaColaborador/projetos/projetos.html`](../Frontend/paginas/AreaColaborador/projetos/projetos.html) | [`colaborador/projetos/script.js`](../Frontend/public/colaborador/projetos/script.js) | CRUD `/gerenciamento/projetos`; `/dados`, `/opcoes`, `/:id/imagem` |
| `/gerenciamento/peticoes` | [`AreaColaborador/peticoes/peticoes.html`](../Frontend/paginas/AreaColaborador/peticoes/peticoes.html) | [`colaborador/peticoes/script.js`](../Frontend/public/colaborador/peticoes/script.js) | CRUD `/gerenciamento/peticoes`; `/dados` |
| `/gerenciamento/iniciativas` | [`AreaColaborador/iniciativas/iniciativas.html`](../Frontend/paginas/AreaColaborador/iniciativas/iniciativas.html) | [`colaborador/iniciativas/script.js`](../Frontend/public/colaborador/iniciativas/script.js) | GET `/gerenciamento/iniciativas/dados`; DELETE `/gerenciamento/iniciativas/:id` |
| `/gerenciamento/iniciativas/:id` (ou `nova`) | [`AreaColaborador/iniciativas/gerenciar.html`](../Frontend/paginas/AreaColaborador/iniciativas/gerenciar.html) | [`iniciativas/gestao.js`](../Frontend/public/iniciativas/gestao.js) | CRUD, `/dados`, `/opcoes`, CEP, geocodificação, manifestações e check-in |
| `/gerenciamento/colaboradores` | [`AreaColaborador/colaboradores/colaboradores.html`](../Frontend/paginas/AreaColaborador/colaboradores/colaboradores.html) | [`colaborador/colaboradores/script.js`](../Frontend/public/colaborador/colaboradores/script.js) | GET `/gerenciamento/colaboradores/dados`, `/buscar`; POST/DELETE `/:id`, `/:id/administrador` |

**Componentes compartilhados:** [`global/index.css`](../Frontend/public/global/index.css) (base visual), `global/identity/*.css` (identidade e layouts), [`global/index.js`](../Frontend/public/global/index.js) (menu e avatar), [`global/paginacao.js`](../Frontend/public/global/paginacao.js) (paginação), [`auth/campos.js`](../Frontend/public/auth/campos.js) (erros inline e mostrar senha), [`iniciativas/mapa-comum.js`](../Frontend/public/iniciativas/mapa-comum.js) (Leaflet, pontos, requisições e localização), [`iniciativas/atlas.css`](../Frontend/public/iniciativas/atlas.css) (interface do mapa e central). O gerador QR local fica em `public/vendor/qrcode-generator/`.

## 05 / Os sete roteadores

Em [`app.js`](../Backend/app.js), cada `app.use(prefixo, router)` monta um conjunto de rotas. O caminho final combina prefixo e rota interna.

| Prefixo | Arquivo em [`Backend/routes/`](../Backend/routes) | Responsabilidade |
|---|---|---|
| `/` | [`paginas_routes.js`](../Backend/routes/paginas_routes.js) | Home, autenticação, Passaporte e página QR |
| `/voluntario` | [`voluntarios_routes.js`](../Backend/routes/voluntarios_routes.js) | HTMLs da área autenticada |
| `/usuarios` | [`usuarios_routes.js`](../Backend/routes/usuarios_routes.js) | Conta, login, e-mail, recuperação e Passaporte |
| `/projetos` | [`projetos_routes.js`](../Backend/routes/projetos_routes.js) | Consulta pública de projetos |
| `/peticoes` | [`peticoes_routes.js`](../Backend/routes/peticoes_routes.js) | Consulta de petições e assinatura autenticada |
| `/iniciativas` | [`iniciativas_routes.js`](../Backend/routes/iniciativas_routes.js) | Mapa, detalhes, inscrição, rota geográfica e check-in |
| `/gerenciamento` | [`gerenciamento_routes.js`](../Backend/routes/gerenciamento_routes.js) | Páginas administrativas, CRUDs, cargos e decisões |

Exemplo real de rota em [`iniciativas_routes.js`](../Backend/routes/iniciativas_routes.js):

```js
router.post("/:id/participar", authAPI, iniciativasController.participar);
```

Como está montado com `app.use("/iniciativas", iniciativasRoutes)`, o endereço completo é `POST /iniciativas/:id/participar`. O `:id` é lido com `req.params.id`; os dados JSON do corpo ficam em `req.body`; a identidade autenticada está em `req.session.userId`.

**Métodos:** GET consulta; POST cria ou executa ação; PUT atualiza um registro; PATCH atualiza parte ou estado; DELETE remove ou arquiva, dependendo da regra de negócio. Por exemplo, a petição arquivada é preservada com suas assinaturas.

## 06 / Fluxo 1: login, sessão e permissões

```mermaid
flowchart TD
  A[GET /login] --> H[login.html + login.js]
  H -->|POST /usuarios/login com email e pass| R[usuarios_routes.js]
  R --> L[limitarRequisicoes]
  L --> C[usuario_controller.auth]
  C --> B[(Usuario: SELECT por email)]
  B --> P{bcrypt.compare e conta ativa?}
  P -->|Não| E[400/401/403: feedback inline]
  P -->|Sim| V{Email verificado?}
  V -->|Não| S[Sessão provisória: verificacao]
  S --> F[202: /verificar-email]
  V -->|Sim| T[Regenera sessão: userId e senhaVersao]
  T --> A2[200: /voluntario ou retorno seguro ao QR]
  A2 --> M[authMiddleware ou authAPI revalida sessão]
  M --> G{Rota de gestão?}
  G -->|Sim| GM[gestorMiddleware e, se necessário, somenteAdmin]
  G -->|Não| OK[Entrega página ou dados]
  GM --> OK
```

- **Login:** a senha enviada não é comparada como texto puro no banco. `bcrypt.compare` verifica a senha contra seu hash armazenado. Na autenticação bem-sucedida, a sessão é regenerada e salva.
- **Cadastro:** `cadastrarVoluntario` valida nome/e-mail/senha, gera o hash com bcrypt e usa uma transação para inserir `Usuario` e `Voluntario`. Se uma inserção falhar, `ROLLBACK` evita conta incompleta. Depois cria a sessão provisória e solicita código de e-mail.
- **Confirmação de e-mail:** [`verificacao_email.js`](../Backend/services/verificacao_email.js) usa [`codigos_email.js`](../Backend/services/codigos_email.js) e [`email.js`](../Backend/services/email.js) para emitir e validar código. O banco guarda hash e controle de expiração/tentativas/envios; a confirmação atualiza `Usuario.email_verificado_em`. Uma conta não verificada não recebe sessão autenticada normal.
- **Recuperação:** [`recuperacao_senha_controller.js`](../Backend/controllers/recuperacao_senha_controller.js) chama [`recuperacao_senha.js`](../Backend/services/recuperacao_senha.js). A solicitação responde de maneira genérica para não revelar diretamente se a conta existe. A redefinição usa código válido, grava novo hash e incrementa `senha_versao`. A sessão antiga deixa de passar pelo middleware de autenticação. É necessário entrar novamente.

### Três tipos de acesso

| Papel | Como é representado | Acesso |
|---|---|---|
| Voluntário | `Usuario` + `Voluntario` | Projetos, mapa, petições, inscrições, check-in e Passaporte |
| Colaborador | Vínculo adicional em `Colaborador` | Também gerencia os registros sob sua responsabilidade |
| Administrador | Vínculo em `Administrador` ligado ao colaborador | Gestão mais ampla, inclusive alteração de cargos |

`authMiddleware` redireciona para `/login` se a sessão não for válida. `authAPI` responde 401 em JSON. Ambos verificam conta ativa, e-mail confirmado e versão da senha. `gestorMiddleware` consulta os papéis e preenche `req.gestor`; `somenteAdmin` em [`gerenciamento_routes.js`](../Backend/routes/gerenciamento_routes.js) restringe cargos. Os controllers de gerenciamento também controlam acesso aos registros específicos. Esconder um botão no frontend não é uma medida de segurança suficiente.

## 07 / Fluxo 2: da iniciativa ao carimbo

Este é o fluxo mais interessante para demonstrar porque atravessa várias funcionalidades.

```mermaid
flowchart TD
  G[Colaborador: gerenciar.html + gestao.js] -->|POST ou PUT| C[gerenciamento_iniciativas_controller]
  C --> I[(Projeto + Iniciativa + Responsavel_Iniciativa)]
  I -->|GET /iniciativas/mapa| M[mapa.html + explorar.js]
  M --> D[iniciativa.html + detalhe.js]
  D -->|POST /iniciativas/:id/participar| IC[iniciativas_controller.participar]
  IC --> MI[(Manifestacao_Interesse: pendente)]
  MI -->|PATCH pela central| A[decidir: verifica vagas e permissão]
  A -->|Aceitar| AC[(Manifestacao_Interesse: aceita)]
  A -->|Negar| N[Manifestação negada]
  G --> QR[Abre check-in e imprime QR com UUID fixo]
  QR -->|Celular abre /checkin/:codigo| CK[checkin.html + checkin.js]
  AC --> CK
  CK -->|GET consulta; POST confirma| CC[checkin_controller]
  CC -->|Valida sessão, inscrição, horário e estado| PA[(Participacao: concluída)]
  PA -->|GET /usuarios/passaporte| PP[passaporte_controller.consultar]
  PP --> J[services/jornada.js]
  J --> S[Passaporte: histórico, indicadores e carimbos]
```

### A inscrição é diferente da presença

`Manifestacao_Interesse` representa uma solicitação. `Participacao` representa um registro de participação. A manifestação inicia pendente (`id_estado = 1`). A aceitação (`2`) reserva a vaga, mas não prova comparecimento. O check-in cria ou atualiza uma participação concluída (`id_estado = 2` na tabela de estados de participação).

O botão Participar envia `POST /iniciativas/:id/participar`. O controller identifica o voluntário a partir da sessão, valida iniciativa, estado e prazo, e registra uma manifestação com `INSERT ... ON CONFLICT DO NOTHING`. A constraint `UNIQUE (ID_VOLUNTARIO, ID_INICIATIVA)` evita solicitação duplicada.

Na central, [`gestao.js`](../Frontend/public/iniciativas/gestao.js) envia `PATCH /gerenciamento/iniciativas/:id/manifestacoes/:manifestacaoId`, com `{ acao: "aceitar" }` ou `{ acao: "negar" }`. O controller bloqueia a iniciativa com `FOR UPDATE`, conta as vagas ocupadas, verifica se o pedido ainda está pendente, altera o estado e confirma a transação. A aprovação em lote prioriza a ordem das solicitações e respeita o limite de vagas.

### Como funciona o QR Code

1. Cada iniciativa tem um `codigo_checkin` UUID único, gerado no PostgreSQL.
2. A central gera localmente a imagem QR com a biblioteca [`qrcode-generator`](../Frontend/public/vendor/qrcode-generator). O conteúdo é uma URL `/checkin/:codigo`, não a senha nem a identidade do voluntário.
3. O código é fixo enquanto o UUID e o endereço público permanecem os mesmos. A abertura e o fechamento são controlados por `checkin_aberto`.
4. O celular abre [`checkin.html`](../Frontend/paginas/Auth/checkin.html). [`checkin.js`](../Frontend/public/iniciativas/checkin.js) faz GET `/iniciativas/checkin/:codigo` para consultar elegibilidade. Se não houver sessão, oferece login com retorno seguro ao QR.
5. O usuário confirma explicitamente. POST `/iniciativas/checkin/:codigo` chama `checkin.confirmar`.
6. O backend exige conta autenticada, manifestação aceita, ausência de desistência, iniciativa planejada/em andamento, check-in aberto e horário permitido. A janela vai de 1 hora antes do início até 2 horas após o fim; sem fim, até 12 horas após o início.
7. Uma transação registra a presença ou reaproveita o registro já existente. O `UNIQUE` de `Participacao.id_manifestacao` e o `ON CONFLICT` evitam duplicação.
8. O Passaporte recalcula os dados ao consultar a API; não precisa registrar um carimbo manualmente.

**Limitação consciente:** QR Code fixo pode ser compartilhado. Não comprova geolocalização física. O responsável controla a janela e a abertura; também há confirmação manual. `APP_PUBLIC_URL` é a origem acessível pelo celular: no HTTP local, a porta é sincronizada com a porta real do servidor. `localhost` no celular aponta para o próprio celular, não para o notebook.

## 08 / Fluxo 3: mapa, CEP e cálculo de rota

| Parte | Implementação |
|---|---|
| Mapa base | Leaflet 1.9.4 + tiles OpenStreetMap, no navegador |
| Dados dos marcadores | GET `/iniciativas/mapa` com coordenadas, categorias, datas e vagas |
| Filtros | [`explorar.js`](../Frontend/public/iniciativas/explorar.js) filtra os dados recebidos e atualiza mapa/lista |
| CEP | GET `/gerenciamento/iniciativas/cep/:cep` → `geocodificacao_controller.buscarCep` → ViaCEP/BrasilAPI |
| Ponto de encontro | [`gestao.js`](../Frontend/public/iniciativas/gestao.js): marcador ajustável, confirmação manual e gravação de latitude/longitude |
| Endereço completo | GET `/gerenciamento/iniciativas/geocodificar` → Geoapify, se configurado |
| Minha localização | `navigator.geolocation` no navegador, com permissão e contexto seguro |
| Rota interna | POST `/iniciativas/:id/rota` → `iniciativas_controller.calcularRota` → Geoapify Routing → GeoJSON |
| Rota externa | Link do Google Maps, alternativa sem chave Geoapify |

O mapa mostra iniciativas planejadas/em andamento dentro do prazo; uma iniciativa sem coordenadas pode aparecer na lista sem marcador. O CEP sugere uma referência, não garante a localização exata. A origem de uma rota interna é utilizada na requisição ao provedor e não é armazenada. A geolocalização pode falhar por permissão, provedor ou contexto inseguro. A chave Geoapify é mantida no backend.

**Não confunda:** Leaflet desenha e manipula o mapa; OpenStreetMap fornece os mapas-base; Geoapify calcula rotas e pesquisa endereços; a API do navegador obtém a posição do dispositivo.

## 09 / Fluxo 4: petições e Passaporte

A tela individual de petição utiliza [`voluntario/peticoes/detalhe/script.js`](../Frontend/public/voluntario/peticoes/detalhe/script.js). `GET /peticoes/:id` busca os dados, total de assinaturas e indicação de assinatura do usuário. `POST /peticoes/:id/assinar`, protegido por `authAPI`, verifica voluntário e petição ativa e registra em `Assinatura`. A chave composta evita que a mesma pessoa assine duas vezes. O gerenciamento arquiva petições preservando assinaturas.

O Passaporte usa `GET /usuarios/passaporte` → `passaporte_controller.consultar`. O controller busca `Usuario`, `Voluntario`, inscrições, participações e assinaturas. `calcularJornada`, de [`services/jornada.js`](../Backend/services/jornada.js), calcula indicadores e carimbos a partir desses registros reais.

| Carimbo | Regra implementada |
|---|---|
| Primeiro passo | 1 atividade concluída |
| Voz ativa | 1 petição assinada |
| Raízes urbanas | 3 atividades concluídas de categoria ambiental, ecológica, sustentável ou natureza (regra pelo nome da categoria) |
| Explorador urbano | Atividades concluídas em pelo menos 2 categorias distintas |
| Agente da mudança | 10 atividades concluídas |

Os carimbos não têm uma tabela própria: são calculados dinamicamente. [`passaporte/script.js`](../Frontend/public/passaporte/script.js) desenha os símbolos em SVG e renderiza o histórico. O nome é editado por PATCH `/usuarios/perfil`. As imagens são processadas com Multer e Sharp e guardadas como arquivos WebP em [`Frontend/public/uploads/`](../Frontend/public/uploads), não como blobs no PostgreSQL. A desativação preserva o histórico e impede a desativação do último administrador ativo.

## 10 / Modelo relacional: o núcleo dos dados

```mermaid
erDiagram
  Usuario ||--o| Voluntario : vinculo
  Voluntario ||--o| Colaborador : papel
  Colaborador ||--o| Administrador : papel
  Usuario ||--o| Verificacao_Email : codigo
  Usuario ||--o| Recuperacao_Senha : codigo
  Colaborador ||--o{ Projeto : cria
  Categoria ||--o{ Projeto : classifica
  Estado_Atividade ||--o{ Projeto : estado
  Projeto ||--o{ Iniciativa : contem
  Estado_Atividade ||--o{ Iniciativa : estado
  Iniciativa ||--o{ Responsavel_Iniciativa : possui
  Colaborador ||--o{ Responsavel_Iniciativa : responde
  Voluntario ||--o{ Manifestacao_Interesse : solicita
  Iniciativa ||--o{ Manifestacao_Interesse : recebe
  Estado_Manifestacao ||--o{ Manifestacao_Interesse : estado
  Manifestacao_Interesse ||--o| Participacao : gera
  Estado_Participacao ||--o{ Participacao : estado
  Colaborador ||--o{ Peticao : cria
  Voluntario ||--o{ Assinatura : assina
  Peticao ||--o{ Assinatura : recebe
```

São 17 tabelas do domínio definidas no CREATE; a tabela de sessão é gerenciada separadamente pelo Express. As cardinalidades acima representam as restrições estruturais; o fluxo de cadastro garante que o usuário comum seja criado junto de seu voluntário.

| Tabelas | Papel |
|---|---|
| `Usuario`, `Voluntario`, `Colaborador`, `Administrador` | Identidade e papéis cumulativos |
| `Verificacao_Email`, `Recuperacao_Senha` | Códigos, prazos e tentativas |
| `Categoria`, `Estado_Atividade`, `Estado_Manifestacao`, `Estado_Participacao` | Domínios e classificação |
| `Projeto`, `Iniciativa`, `Responsavel_Iniciativa` | Organização das atividades e responsáveis |
| `Manifestacao_Interesse`, `Participacao` | Inscrição e presença |
| `Peticao`, `Assinatura` | Causas e adesões |

**Conceitos para explicar:** PK identifica um registro; FK garante referência válida; UNIQUE previne repetição; CHECK restringe valores; JOIN reúne dados relacionados. As tabelas intermediárias permitem relacionamentos muitos-para-muitos. Por exemplo, uma iniciativa pode ter vários responsáveis e um colaborador pode responder por várias iniciativas.

O SQL usa parâmetros `$1`, `$2` etc. em consultas com dados do usuário para evitar interpolar esses valores diretamente no comando. Transações (`BEGIN`, `COMMIT`, `ROLLBACK`) garantem atomicidade; `FOR UPDATE` ajuda a controlar concorrência em operações como aprovação e check-in.

## 11 / Mapa dos controllers e services

Todos os arquivos abaixo ficam em [`Backend/controllers/`](../Backend/controllers), exceto quando indicado. [`database.js`](../Backend/database.js) é compartilhado; `pool.query()` é a entrada comum para SQL, e operações transacionais usam `pool.connect()` e `client.release()`.

| Controller | Funções / responsabilidade principal | Dados principais |
|---|---|---|
| [`usuario_controller.js`](../Backend/controllers/usuario_controller.js) | auth, cadastro, logout, me, verificação | Usuario, Voluntario, sessão |
| [`recuperacao_senha_controller.js`](../Backend/controllers/recuperacao_senha_controller.js) | solicitar e redefinir | services de recuperação |
| [`passaporte_controller.js`](../Backend/controllers/passaporte_controller.js) | consultar, editar nome/avatar, desativar | histórico, conta, imagens |
| [`projetos_controller.js`](../Backend/controllers/projetos_controller.js) | listar, destacar, buscar projeto | Projeto, Categoria, Iniciativa |
| [`peticoes_controller.js`](../Backend/controllers/peticoes_controller.js) | listar, destacar, buscar, assinar | Peticao, Assinatura |
| [`iniciativas_controller.js`](../Backend/controllers/iniciativas_controller.js) | participar, mapa, buscar, calcular rota | Iniciativa, Manifestacao_Interesse, Geoapify |
| [`checkin_controller.js`](../Backend/controllers/checkin_controller.js) | consultar, confirmar | UUID, Manifestacao_Interesse, Participacao |
| [`gerenciamento_controller.js`](../Backend/controllers/gerenciamento_controller.js) | resumo administrativo | indicadores e atividades |
| [`gerenciamento_projetos_controller.js`](../Backend/controllers/gerenciamento_projetos_controller.js) | CRUD e opções | Projeto, Categoria, Estado_Atividade |
| [`gerenciamento_peticoes_controller.js`](../Backend/controllers/gerenciamento_peticoes_controller.js) | CRUD/arquivamento | Peticao |
| [`gerenciamento_iniciativas_controller.js`](../Backend/controllers/gerenciamento_iniciativas_controller.js) | CRUD, decisões, presença e abertura do check-in | Iniciativa, responsáveis, manifestações, participações |
| [`gerenciamento_colaboradores_controller.js`](../Backend/controllers/gerenciamento_colaboradores_controller.js) | buscar, listar, promover e remover papéis | Usuario, Voluntario, Colaborador, Administrador |
| [`geocodificacao_controller.js`](../Backend/controllers/geocodificacao_controller.js) | buscar CEP e endereços | serviços externos de endereço |
| [`imagem_projeto_controller.js`](../Backend/controllers/imagem_projeto_controller.js) | autorização, envio e remoção de imagem | arquivo de projeto |

| Service em [`Backend/services/`](../Backend/services) | Papel |
|---|---|
| [`codigos_email.js`](../Backend/services/codigos_email.js) | geração, hash e regras de envio de códigos |
| [`email.js`](../Backend/services/email.js) | envio SMTP por Nodemailer |
| [`verificacao_email.js`](../Backend/services/verificacao_email.js) | emissão e confirmação de código de e-mail |
| [`regras_recuperacao.js`](../Backend/services/regras_recuperacao.js) | validações e regras da recuperação |
| [`recuperacao_senha.js`](../Backend/services/recuperacao_senha.js) | emissão e consumo de código, troca de senha |
| [`imagens.js`](../Backend/services/imagens.js) | validação, conversão, armazenamento e URL de imagens |
| [`jornada.js`](../Backend/services/jornada.js) | cálculo de indicadores e conquistas |

Outros middlewares: [`limite.js`](../Backend/Middleware/limite.js) controla frequência de solicitações sensíveis; [`upload.js`](../Backend/Middleware/upload.js) recebe imagem (Multer); [`auth.js`](../Backend/Middleware/auth.js) e [`gestor.js`](../Backend/Middleware/gestor.js) cuidam de sessão e papéis. Não confunda autorização do registro com autenticação do usuário.

## 12 / Rastreamento de uma requisição

**Exemplo: o voluntário clicou em Participar.** Abra os arquivos nesta ordem:

1. [`Frontend/paginas/AreaVoluntario/iniciativas/iniciativa.html`](../Frontend/paginas/AreaVoluntario/iniciativas/iniciativa.html): localize o botão `in-participar`.
2. [`Frontend/public/iniciativas/detalhe.js`](../Frontend/public/iniciativas/detalhe.js): procure `#in-participar` e o POST `/iniciativas/` + ID + `/participar`.
3. [`Backend/app.js`](../Backend/app.js): procure `app.use("/iniciativas", iniciativasRoutes)`.
4. [`Backend/routes/iniciativas_routes.js`](../Backend/routes/iniciativas_routes.js): procure `router.post("/:id/participar", authAPI, iniciativasController.participar)`.
5. [`Backend/Middleware/auth.js`](../Backend/Middleware/auth.js): entenda a validação da sessão.
6. [`Backend/controllers/iniciativas_controller.js`](../Backend/controllers/iniciativas_controller.js): procure `const participar`. Observe o ID da sessão, validações, SELECT e INSERT.
7. [`Documentação/criar_tabelas.sql`](./criar_tabelas.sql): encontre `Manifestacao_Interesse` e sua restrição UNIQUE.
8. Volte a [`detalhe.js`](../Frontend/public/iniciativas/detalhe.js): a resposta JSON altera o texto do botão e mostra o feedback.

Use a aba Network/Rede do DevTools para ver o método HTTP, URL, corpo e resposta. O mesmo raciocínio se aplica a login, assinatura e aprovação. Não confunda o GET que entrega o HTML com a requisição `fetch` que carrega os dados.

| Status HTTP | Leitura no Urbanauta |
|---|---|
| 200 | Consulta ou operação bem-sucedida |
| 201 | Registro criado |
| 202 | Solicitação aceita, por exemplo etapa de código |
| 400 | Dados inválidos |
| 401 | Falta de sessão válida ou credenciais incorretas |
| 403 | Acesso não permitido |
| 404 | Recurso não encontrado |
| 409 | Conflito: duplicidade, sem vagas ou estado incompatível |
| 429 | Limite de requisições |
| 500 / 503 | Erro interno / serviço indisponível |

## Referências e manutenção

- [Esquema SQL](./criar_tabelas.sql) e [dados de demonstração](./popular_tabelas.sql).
- [DER do projeto](./DER.png): representação gráfica existente; para a estrutura efetivamente executada, consulte o esquema SQL.
- [Identidade visual](../Frontend/README-DESIGN.md).
- Ao modificar rotas, serviços, regras ou estrutura do banco, atualize esta documentação no mesmo pull request.
