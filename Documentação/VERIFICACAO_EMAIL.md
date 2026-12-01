# Verificação de e-mail | Urbanauta

## Instalação na base existente
1. Use Node.js 20 ou superior e execute `npm install`. O pacote Nodemailer foi adicionado; o lock inclui versão e URL, mas o ambiente de edição não pôde baixar o tarball para calcular a integridade. O npm deve completar o lock ao instalar.
2. Faça backup do banco. Execute `Documentação/migracoes/001_verificacao_email.sql` no PostgreSQL. Não execute criar_tabelas.sql para migrar: ele exclui tabelas.
3. **Apenas se for o banco local de demonstração:** execute `001_verificacao_email_teste.sql` para marcar os usuários @example.com fictícios como verificados. Para contas reais, não execute esse script. Elas deverão confirmar no próximo login.
4. Adicione ao .env existente os campos de SMTP e EMAIL_CODE_SECRET conforme .env.example. Não substitua as configurações de banco e sessão. Gere uma chave independente com:
   `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`
5. Configure o SMTP do provedor. Exemplo Gmail: SMTP_HOST=smtp.gmail.com, SMTP_PORT=587, SMTP_SECURE=false, SMTP_USER=seu endereço Gmail, SMTP_PASS=senha de app (se a conta permitir; requer verificação em duas etapas), SMTP_FROM="Urbanauta <seu endereço Gmail>". Não use a senha normal e não comite .env. Outros provedores SMTP podem usar suas próprias credenciais. O remetente deve estar autorizado pelo provedor.
6. Reinicie com `npm run dev`.

## Fluxo
Cadastro cria Usuario e Voluntario em transação, com email_verificado_em nulo. A sessão provisória de 30 minutos não contém userId. O login com senha correta de uma conta não confirmada retoma a confirmação, sem mandar e-mail automaticamente. Código de seis dígitos por crypto.randomInt; HMAC-SHA256 vinculado ao usuário e segredo independente. Validade de 10 min, cinco tentativas por código, um minuto entre emissões e cinco emissões por janela de uma hora. O limite por usuário persiste no banco; limites adicionais por IP são locais à instância. O reenvio invalida o código anterior. O SMTP envia fora da transação; falha de entrega não ativa a conta. O usuário pode tentar de novo. Não há código no JSON nem no console. A confirmação atualiza usuário e código na mesma transação e regenera a sessão. Se a sessão falhar após a confirmação, basta entrar novamente com a senha.

## Testes
`npm run test:email` testa geração, HMAC e limites. Teste manual com PostgreSQL e SMTP reais:
- cadastrar e receber e-mail real; /voluntario e /usuarios/me devem negar acesso antes da confirmação;
- código errado, expirado, quinto erro, reenvio imediato, reenvio após intervalo, código anterior inválido;
- confirmar corretamente, acessar /voluntario, sair e entrar; tentar reutilizar código;
- criar conta, fechar página, fazer login com senha e retomar confirmação;
- SMTP indisponível: conta pendente, aviso e reenvio posterior;
- conta desativada e sessão antiga não verificada: acesso negado;
- usuários fictícios: login após migração de teste.

## Limites
SMTP depende de configuração e entrega do provedor; não há teste de envio realizado no ambiente de edição. Sessões existentes são revalidadas em rotas protegidas. Não foram implementados recuperação de senha, alteração de e-mail, limpeza automática de contas pendentes, notificações de iniciativas ou fila SMTP. A proteção por IP em memória deve ser adaptada para produção distribuída e proxy reverso; nunca configure confiança em proxies desconhecidos. Não use o script de seed em produção. As contas existentes com e-mails não verificáveis ficam pendentes.
