-- Recuperação de senha: execute na base existente, sem apagar dados.
BEGIN;
ALTER TABLE public.Usuario
    ADD COLUMN IF NOT EXISTS senha_versao INT NOT NULL DEFAULT 0 CHECK (senha_versao >= 0);

CREATE TABLE IF NOT EXISTS public.Recuperacao_Senha (
    ID_USUARIO INT PRIMARY KEY REFERENCES public.Usuario (ID_USUARIO) ON DELETE CASCADE,
    codigo_hash TEXT NOT NULL,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expira_em TIMESTAMPTZ NOT NULL,
    tentativas INT NOT NULL DEFAULT 0 CHECK (tentativas BETWEEN 0 AND 5),
    janela_envio_em TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    envios_na_janela INT NOT NULL DEFAULT 1 CHECK (envios_na_janela BETWEEN 1 AND 5),
    utilizado_em TIMESTAMPTZ,
    CHECK (expira_em > criado_em)
);

COMMIT;
