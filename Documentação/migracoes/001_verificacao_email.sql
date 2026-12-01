-- Execute na base existente, inclusive se os primeiros campos já existirem.
-- Não recria nem apaga usuários. Pode ser executado novamente.
BEGIN;
ALTER TABLE public.Usuario
    ADD COLUMN IF NOT EXISTS email_verificado_em TIMESTAMPTZ;
CREATE TABLE IF NOT EXISTS public.Verificacao_Email (
    ID_USUARIO INT PRIMARY KEY REFERENCES public.Usuario(ID_USUARIO) ON DELETE CASCADE,
    codigo_hash TEXT NOT NULL,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expira_em TIMESTAMPTZ NOT NULL,
    tentativas INT NOT NULL DEFAULT 0 CHECK (tentativas >= 0),
    utilizado_em TIMESTAMPTZ,
    CHECK (expira_em > criado_em)
);
-- Compatível com o modelo de banco que já foi atualizado na main.
ALTER TABLE public.Verificacao_Email
    ADD COLUMN IF NOT EXISTS janela_envio_em TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ADD COLUMN IF NOT EXISTS envios_na_janela INT NOT NULL DEFAULT 1;
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'public.verificacao_email'::regclass
        AND conname = 'verificacao_email_limite_envios'
    ) THEN
        ALTER TABLE public.Verificacao_Email
        ADD CONSTRAINT verificacao_email_limite_envios CHECK (envios_na_janela BETWEEN 1 AND 5);
    END IF;
END $$;
-- Contas reais existentes devem confirmar o endereço no próximo login.
COMMIT;
