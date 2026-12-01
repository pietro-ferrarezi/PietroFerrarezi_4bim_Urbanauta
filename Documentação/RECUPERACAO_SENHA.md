# Recuperação de senha

## Instalação
A partir da branch feature/recuperacao-senha, execute Documentação/atualizar_recuperacao_senha.sql no banco já existente ANTES de iniciar o backend atualizado. O script é idempotente para a estrutura esperada e não apaga dados. Não execute criar_tabelas.sql ou popular_tabelas.sql para migrar uma base existente. O schema e seed de uma base nova também foram atualizados. Nenhuma dependência ou variável de ambiente nova: reutiliza SMTP e EMAIL_CODE_SECRET já configurados.

## Fluxo
- Login → Esqueci minha senha → /recuperar-senha.
- POST /usuarios/recuperar-senha recebe e-mail. Retorna 202 genérico, inclusive para endereço inexistente, inativo, não confirmado ou limitado. Somente conta ativa e verificada recebe e-mail.
- Código de seis dígitos, 10 minutos, HMAC em domínio diferente do cadastro. Cinco tentativas por código, intervalo de um minuto e máximo de cinco emissões por janela de uma hora; limites por conta persistentes e proteção adicional por IP em memória. Reenvio permitido invalida o código anterior.
- POST /usuarios/redefinir-senha recebe email, codigo e senha. O banco bloqueia a conta durante a verificação e consome o código e altera o hash bcrypt na mesma transação. Nenhuma autenticação automática.
- Usuario.senha_versao é incrementado a cada recuperação. O middleware compara com a versão armazenada na sessão; sessões anteriores deixam de acessar rotas protegidas. Sessões pré-migração são tratadas como versão zero.
- O e-mail é enviado após o commit e após a resposta genérica para não expor o tempo do SMTP. Falha de entrega é registrada sem código/e-mail no log e o usuário pode reenviar respeitando os limites. Não há fila durável; reinício do processo durante envio pode exigir reenvio. Respostas genéricas não eliminam todos os possíveis canais laterais de tempo.

## Testes
Execute npm run test:recuperacao. Teste manualmente em conta real de desenvolvimento:
1. Cadastre/valide um endereço real; solicite o código na página de login.
2. Confirme a entrega e redefina a senha. Senha antiga deve falhar; nova deve autenticar.
3. Código errado, expirado, consumido, código de cadastro e cinco erros consecutivos devem falhar.
4. Reenvio imediato não deve emitir outro código; reenvio permitido deve invalidar o anterior.
5. Teste e-mail inexistente, conta inativa e não confirmada. Nenhum deve receber código; a mensagem é genérica.
6. Abra sessão em dois navegadores antes da recuperação; ambos devem perder acesso protegido após redefinir. Confira também cadastro/verificação e Passaporte.
7. Teste SMTP indisponível, recuperação pelo celular, teclados e navegação.

Contas fictícias @example.com não recebem e-mail real. Não há reativação automática nem troca de endereço. Validação integrada com PostgreSQL, SMTP e navegador precisa ocorrer no ambiente local.
