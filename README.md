# URBANAUTA

**Plataforma de participação comunitária e gerenciamento de iniciativas urbanas e ambientais.**

Projeto acadêmico de DW1 / UTFPR. O Urbanauta aproxima moradores, escolas, coletivos e responsáveis por ações locais, reunindo em uma única plataforma a divulgação de projetos, inscrições, petições e o histórico de participação.

## Documentação

- [Arquitetura do sistema](./Documentação/ARQUITETURA.md): diagramas Mermaid, navegação, páginas e arquivos, API, autenticação, check-in, Passaporte e modelo relacional.
- [Estrutura do banco](./Documentação/criar_tabelas.sql)
- [Dados de demonstração](./Documentação/popular_tabelas.sql)
- [Diagrama entidade-relacionamento](./Documentação/DER.png)
- [Identidade visual](./Frontend/README-DESIGN.md)

## Funcionalidades

| Funcionalidade | Descrição |
|---|---|
| Catálogo | Descoberta de projetos, iniciativas e petições. |
| Mapa Vivo | Localização das iniciativas, filtros, pontos de encontro e trajetos. |
| Participação | Manifestação de interesse, aprovação ou recusa e controle de vagas. |
| Check-in | QR Code fixo por iniciativa, com validação de sessão, inscrição e horário. |
| Petições | Assinatura e acompanhamento das metas. |
| Passaporte | Histórico, indicadores, carimbos calculados e gerenciamento do perfil. |
| Autenticação | Cadastro, login, verificação de e-mail e recuperação de senha. |
| Gerenciamento | CRUD de projetos, iniciativas, petições e administração de permissões. |

## Perfis de acesso

| Perfil | Permissões |
|---|---|
| Visitante | Acessar a página inicial, consultar dados públicos e criar uma conta. |
| Voluntário | Explorar o catálogo autenticado, manifestar interesse, assinar petições, confirmar presença e consultar seu Passaporte. |
| Colaborador | Permissões do voluntário e gerenciamento dos registros sob sua responsabilidade. |
| Administrador | Gestão ampla dos registros e gerenciamento dos papéis de acesso. |

Os papéis são cumulativos. O backend valida autenticação e permissões independentemente dos botões exibidos no frontend.

## Tecnologias

- **Frontend:** HTML, CSS e JavaScript, sem framework de interface.
- **Backend:** Node.js, Express e módulos ES.
- **Banco:** PostgreSQL, acessado com `pg` e SQL parametrizado.
- **Autenticação:** bcrypt, express-session, connect-pg-simple e Nodemailer.
- **Mapa:** Leaflet, OpenStreetMap, ViaCEP, BrasilAPI e Geoapify (opcional para pesquisa de endereço e rota interna).
- **Imagens e QR Code:** Multer, Sharp e qrcode-generator.

## Estrutura do repositório

```text
Backend/
  app.js
  database.js
  routes/
  Middleware/
  controllers/
  services/
Frontend/
  paginas/
  public/
Documentação/
  ARQUITETURA.md
  criar_tabelas.sql
  popular_tabelas.sql
  DER.png
.env.example
package.json
```

O Express entrega as páginas HTML e arquivos estáticos, além de disponibilizar uma API HTTP. O frontend envia requisições com `fetch`, e o backend valida os dados, aplica as regras e consulta o PostgreSQL. Consulte a [arquitetura](./Documentação/ARQUITETURA.md) para entender os fluxos.

## Executar localmente

### Pré-requisitos

Node.js em versão compatível com as dependências do projeto, npm e PostgreSQL. É necessário acesso à internet para carregar o mapa-base e utilizar os serviços externos.

### 1. Instalar as dependências

```bash
git clone https://github.com/pietro-ferrarezi/PietroFerrarezi_4bim_Urbanauta.git
cd PietroFerrarezi_4bim_Urbanauta
npm install
```

### 2. Preparar o banco

Crie um banco PostgreSQL, por exemplo `sistema_urbanauta`. Em uma **base nova ou descartável**, execute os scripts nesta ordem:

```bash
psql -U postgres -d sistema_urbanauta -f "Documentação/criar_tabelas.sql"
psql -U postgres -d sistema_urbanauta -f "Documentação/popular_tabelas.sql"
```

> [!WARNING]
> Os scripts de criação e população são destrutivos. Não os execute em um banco com dados que deseja preservar. Ajuste usuário, host e porta conforme a instalação local.

### 3. Configurar o ambiente

Copie [`.env.example`](./.env.example) para `.env` e preencha as configurações:

| Variável | Uso |
|---|---|
| `PORT` | Porta HTTP do servidor. |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASS`, `DB_NAME` | Conexão com o PostgreSQL. |
| `SESSION_SECRET` | Segredo da sessão. |
| `EMAIL_CODE_SECRET` | Segredo independente para os códigos de e-mail. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Envio de mensagens de verificação e recuperação. |
| `APP_PUBLIC_URL` | Origem acessível pelos celulares para o QR Code (opcional). |
| `GEOAPIFY_API_KEY` | Busca por endereço e rota interna (opcional). |

Gere segredos independentes e não publique o arquivo `.env` ou credenciais reais.

### 4. Iniciar o servidor

```bash
npm run dev
```

Abra `http://localhost:3030` ou utilize a porta definida em `PORT`.

## Observações de funcionamento

- Para testar o QR Code em um celular na mesma rede, configure `APP_PUBLIC_URL` com o IP local do servidor. Para origens HTTP locais, a porta é sincronizada automaticamente. Confirme que a URL abre no celular antes de gerar ou imprimir o QR.
- A geolocalização do navegador normalmente exige HTTPS ou localhost. Em rede local HTTP, utilize a origem manual quando necessário.
- As iniciativas sem coordenadas aparecem na lista, mas não como marcadores. O responsável deve confirmar o ponto de encontro.
- O QR Code valida elegibilidade, não comprova sozinho a presença física.
- Os carimbos são calculados a partir dos registros de participação e assinatura, sem uma tabela de conquistas.

## Objetivo

Centralizar informações que antes circulavam de forma dispersa em mensagens, redes sociais e conversas, facilitando a organização das ações comunitárias e incentivando a participação dos moradores.
