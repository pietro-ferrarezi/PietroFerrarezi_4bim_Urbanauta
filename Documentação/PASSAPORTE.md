# Passaporte Urbanauta e uploads

## Instalação
- Node.js >= 20.9 (Node 22/24 LTS recomendado).
- Execute npm install para instalar Multer e Sharp e atualizar package-lock.json. O lock existente não foi fabricado: precisa ser regenerado pelo npm no ambiente local. Comite o lock atualizado antes do merge.
- Não execute criar_tabelas.sql nem popular_tabelas.sql em um banco com dados reais. O Passaporte usa Usuario.criado_em, ativo e email_verificado_em já existentes no schema atual.
- Execute npm run test:passaporte e npm run dev.

## Funcionalidades
- Clique no avatar de qualquer área para abrir /passaporte. O Passaporte abre como documento separado, sem menu ou rodapé global. O botão Voltar ao site retorna à área anterior quando conhecida, ou à área voluntária. A credencial é um passe horizontal com canhoto de indicadores; abaixo, as seções Carimbos, Histórico e Minha conta são alternadas sem recarregar.
- GET /usuarios/passaporte agrega dados do usuário da sessão, inscrições, participações e assinaturas; nenhum ID externo é aceito. Histórico inclui registros arquivados e desistências; indicadores e carimbos contam apenas participações concluídas (estado 2). Projetos são distintos e raízes urbanas considera categorias ambientais.
- PATCH /usuarios/perfil altera nome. POST/DELETE /usuarios/avatar altera/remove foto. POST /usuarios/desativar exige senha, preserva dados, encerra a sessão e bloqueia o acesso. A última conta administradora ativa não pode desativar a si mesma; a reativação não foi implementada. Não cancela inscrições nem transfere responsabilidades automaticamente.
- Upload: JPEG/PNG/WebP de até 5 MB e 20 MP, não animados. Multer recebe em memória; Sharp valida conteúdo, orienta, remove metadados e converte para WebP. Avatar 256 x 256 com recorte; projeto até 1600 x 1000 preservando proporção. Nome do arquivo = ID. O cabeçalho usa URL versionada por mtime; imagem padrão se ausente.
- Gerenciamento de projetos: depois de criar/salvar projeto, use o painel de foto na edição. A foto é uma operação separada do CRUD. O criador ou administrador pode enviar/remover; usuário comum não pode. GET /projetos/:id retorna imagem_url ou null; a página pública mantém a arte padrão se ausente. Nenhuma coluna de imagem.
- As imagens enviadas são públicas como os assets estáticos já existentes, não devem conter dados sensíveis. As pastas uploads/perfis e uploads/projetos devem ser persistentes e incluídas no backup. Não estão versionadas no Git, exceto default.jpg. Antes de reiniciar IDs com o seed de desenvolvimento, limpe apenas as imagens geradas nesse ambiente (não em produção), para evitar associação incorreta a novas contas/projetos.
- O upload usa arquivo temporário e rename atômico. Banco e sistema de arquivos não têm transação conjunta; falhas de limpeza após exclusão de projeto podem deixar arquivos órfãos. Em produção, use armazenamento durável e limites globais/proxy adequados.

## Testes manuais
1. Acesse com voluntário, colaborador e administrador; clique no avatar; confira nome, e-mail, cargo, data e histórico.
2. Troque nome e avatar, recarregue; tente arquivo inválido, animado e maior que 5 MB; remova avatar; verifique fallback.
3. Compare carimbos com dados do seed (participação concluída vs. aceita e desistente).
4. Crie/edite projeto, envie/remova foto, abra página de detalhes; teste permissão de outro colaborador.
5. Logout, reentrada, senha incorreta na desativação, desativação de uma conta de teste, tentativa de login e de acesso por sessão antiga. Teste proteção do último admin.
6. Verifique cadastro por e-mail sem regressões.

## Limites
QR Code, mapa, notificações e reativação de conta ainda não implementados. Não há integração executada com PostgreSQL, Sharp, SMTP ou navegador neste ambiente; valide localmente.
