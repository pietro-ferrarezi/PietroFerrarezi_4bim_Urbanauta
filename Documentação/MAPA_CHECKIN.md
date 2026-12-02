# Mapa Vivo, central de iniciativas e check-in

## Instalação
A branch feature/mapa-checkin usa os campos latitude, longitude, codigo_checkin (UUID único) e checkin_aberto já definidos em criar_tabelas.sql. Não adiciona tabelas nem dependências npm. Confirme que seu banco existente já contém os quatro campos:
```sql
SELECT column_name FROM information_schema.columns
WHERE table_schema='public' AND table_name='iniciativa'
AND column_name IN ('latitude','longitude','codigo_checkin','checkin_aberto');
```
Se a base for antiga e não contiver todos os quatro, execute apenas atualizar_mapa_checkin.sql. Não recrie ou repopule o banco.

Leaflet 1.9.4 e OpenStreetMap são carregados via internet. O gerador QR foi incluído localmente (código original MIT, commit fixado em Frontend/public/vendor/qrcode-generator/ORIGEM.md), dispensando acesso a CDN para o cartão. O mapa precisa de conexão para carregar os mapas-base. O CEP consulta ViaCEP e BrasilAPI CEP v2 pelo servidor, com cache e fallback, para preencher o endereço e sugerir coordenadas aproximadas. Não assume que um CEP define a porta de um endereço. Confirme manualmente o ponto. Para geocodificar o endereço completo e calcular a rota dentro do mapa, configure GEOAPIFY_API_KEY no .env (https://myprojects.geoapify.com/). Não é obrigatório para mapa, QR, CEP ou navegação externa. O Google Maps calcula a rota externa sem chave. A origem escolhida para rota interna é enviada ao provedor somente quando solicitada; não é armazenada.

## Como demonstrar
1. Entre como administrador ou colaborador responsável. Gerenciamento > Iniciativas > GERENCIAR (ou + NOVA INICIATIVA).
2. Cadastre uma ação com início próximo ao horário da apresentação e fim posterior. Escolha um endereço público, busque CEP ou clique no mapa, ajuste marcador, confirme ponto e salve. Marque também 3–5 iniciativas próximas para apresentar o mapa populado. As coordenadas das iniciativas existentes no seed estão nulas; não são inventadas nem preenchidas automaticamente.
3. Em outra sessão, entre como voluntário ativo e confirmado. Abra Mapa Vivo, selecione categoria, marcador, abra a iniciativa, veja endereço e rota, manifeste interesse.
4. Na central, aprove a inscrição. Abra o check-in, copie o link ou baixe o cartão PNG. Escaneie com um celular conectado à mesma rede; confirme com a conta voluntária. A página GET apenas consulta; a confirmação exige POST explícito. Se não estiver logado, faça login e o sistema volta ao QR.
5. Confira a presença na central (atualização automática a cada 5 segundos com check-in aberto, ou botão ATUALIZAR) e a nova participação no Passaporte. Repita o scan para conferir que a presença não duplica.
6. Feche o check-in e teste com outra inscrição aceita. Também teste usuário não inscrito, inscrição pendente, horário fora da janela e permissão de responsável.
7. Se não conseguir acessar a câmera, use o link do QR. O responsável pode confirmar presença manualmente na central no horário permitido ou depois de marcar a iniciativa concluída.

## Celular em rede local
No Linux, use hostname -I para descobrir o IP local do computador. Escolha o endereço da rede usada também pelo celular (não VPN ou Docker). Abra o navegador do computador e do celular em http://IP_LOCAL:PORTA, usando a porta definida em PORT no .env. Ou configure APP_PUBLIC_URL=http://IP_LOCAL (sem porta): em HTTP na rede local, o backend usa automaticamente a porta real do servidor, inclusive se a configuração ainda contiver a porta antiga. URLs HTTPS e domínios públicos preservam a porta configurada. Para um proxy HTTP local com outra porta externa, ajuste manualmente o endereço no campo do cartão. Na central, confira o campo de endereço do site. Use o mesmo endereço estável no QR impresso. localhost no QR aponta para o próprio celular, não para o servidor. Confirme acesso no telefone antes de imprimir; firewall e isolamento de clientes da rede Wi-Fi podem bloquear a comunicação. Para produção, use HTTPS e URL pública estável. Geolocalização do navegador normalmente exige HTTPS ou localhost; em HTTP na rede local, use partida manual no mapa ou navegação externa.

## Regras
- Mapa mostra planejadas/em andamento ainda dentro da data de atividade. Sem coordenadas, aparece na lista, não no mapa.
- O responsável ou administrador pode editar dados/posição, aprovar/negar, aprovar em lote até vagas, abrir/fechar check-in e confirmar presença manual.
- Check-in fixa o UUID por iniciativa. Alterar o endereço base ou recriar a base de teste altera a URL impressa. Alterar horário ou concluir a iniciativa fecha o check-in automaticamente.
- Voluntário precisa estar ativo, verificado, com manifestação aceita, não desistente e no intervalo de uma hora antes até duas horas após o fim (sem fim: até doze horas após o início). O QR não prova presença física sozinho; compartilhamento de link é um risco conhecido. Organizador abre somente no evento e fecha ao final.
- Confirmação registra Participacao com estado 2 (Concluída), ou converte ativa para concluída, preservando o histórico de inscrições. Não registra desistências nem duplica. É a mesma informação usada no Passaporte.
- Não há novos arquivos de teste automatizado. Faça validação manual de PostgreSQL, navegador, serviços externos e celular antes da apresentação. Serviços públicos podem ficar indisponíveis, com fallback de entrada manual e link.

## Diagnóstico da geolocalização
O botão Minha localização utiliza a API nativa do navegador, em HTTPS ou localhost. O site não inventa uma posição pelo IP. Se o provedor falhar, o aviso distingue permissão negada (1), posição indisponível (2), timeout (3) e contexto inseguro. O console registra código, mensagem original, origem e contexto seguro, sem coordenadas. A busca permite até 30 segundos e reaproveita uma posição de até 60 segundos. No Mapa Vivo, a área azul indica a margem estimada; na rota interna, uma margem superior a 1 km exige escolha manual da origem. Para diagnóstico, teste também outro navegador ou o celular via HTTPS. Avisos mozPressure e mozInputSource do Leaflet não são erros de geolocalização.
