-- SOMENTE banco de desenvolvimento com os usuários fictícios do seed.
-- Não execute em produção. Não prova posse de um e-mail real.
UPDATE public.Usuario
SET email_verificado_em = CURRENT_TIMESTAMP
WHERE email LIKE '%@example.com' AND email_verificado_em IS NULL;
