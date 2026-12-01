-- Active: 1793153335742@@127.0.0.1@5432@sistema_urbanauta
DROP TABLE IF EXISTS Recuperacao_Senha,
Verificacao_Email,
Participacao,
Manifestacao_Interesse,
Assinatura,
Peticao,
Responsavel_Iniciativa,
Iniciativa,
Projeto,
Categoria,
Estado_Atividade,
Estado_Manifestacao,
Estado_Participacao,
Voluntario,
Colaborador,
Administrador,
Usuario CASCADE;

CREATE TABLE public.Usuario (
    ID_USUARIO SERIAL PRIMARY KEY,
    nome VARCHAR(100) NOT NULL,
    email TEXT NOT NULL UNIQUE,
    senha TEXT NOT NULL,
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    criado_em TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    email_verificado_em TIMESTAMPTZ,
    senha_versao INT NOT NULL DEFAULT 0 CHECK (senha_versao >= 0)
);

CREATE TABLE public.Verificacao_Email (
    ID_USUARIO INT PRIMARY KEY,
    codigo_hash TEXT NOT NULL,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expira_em TIMESTAMPTZ NOT NULL,
    tentativas INT NOT NULL DEFAULT 0 CHECK (tentativas >= 0),
    janela_envio_em TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    envios_na_janela INT NOT NULL DEFAULT 1 CONSTRAINT verificacao_email_limite_envios CHECK (envios_na_janela BETWEEN 1 AND 5),
    utilizado_em TIMESTAMPTZ,
    CHECK (expira_em > criado_em),
    FOREIGN KEY (ID_USUARIO) REFERENCES public.Usuario (ID_USUARIO) ON DELETE CASCADE
);

CREATE TABLE public.Recuperacao_Senha (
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

CREATE TABLE public.Voluntario (
    ID_VOLUNTARIO SERIAL PRIMARY KEY,
    ID_USUARIO INT UNIQUE NOT NULL,
    FOREIGN KEY (ID_USUARIO) REFERENCES public.Usuario (ID_USUARIO)
);

CREATE TABLE public.Colaborador (
    ID_COLABORADOR SERIAL PRIMARY KEY,
    ID_VOLUNTARIO INT UNIQUE NOT NULL,
    FOREIGN KEY (ID_VOLUNTARIO) REFERENCES public.Voluntario (ID_VOLUNTARIO)
);

CREATE TABLE public.Administrador (
    ID_ADMINISTRADOR SERIAL PRIMARY KEY,
    ID_VOLUNTARIO INT UNIQUE NOT NULL,
    FOREIGN KEY (ID_VOLUNTARIO) REFERENCES public.Colaborador (ID_VOLUNTARIO)
);

CREATE TABLE public.Categoria (
    ID_CATEGORIA SERIAL PRIMARY KEY,
    nome VARCHAR(100) NOT NULL
);

CREATE TABLE public.Estado_Atividade (
    ID_ESTADO_ATIV SERIAL PRIMARY KEY,
    nome VARCHAR(50) NOT NULL
);

CREATE TABLE public.Estado_Manifestacao (
    ID_ESTADO_MANIS SERIAL PRIMARY KEY,
    nome VARCHAR(50) NOT NULL
);

CREATE TABLE public.Estado_Participacao (
    ID_ESTADO_PART SERIAL PRIMARY KEY,
    nome VARCHAR(50) NOT NULL
);

CREATE TABLE public.Projeto (
    ID_PROJETO SERIAL PRIMARY KEY,
    titulo VARCHAR(100) NOT NULL,
    lead VARCHAR(150) NOT NULL,
    descricao VARCHAR(500),
    ID_CATEGORIA INT NOT NULL,
    ID_ESTADO INT NOT NULL,
    ID_COLABORADOR_CRIADOR INT NOT NULL,
    FOREIGN KEY (ID_CATEGORIA) REFERENCES public.Categoria (ID_CATEGORIA),
    FOREIGN KEY (ID_ESTADO) REFERENCES public.Estado_Atividade (ID_ESTADO_ATIV),
    FOREIGN KEY (ID_COLABORADOR_CRIADOR) REFERENCES public.Colaborador (ID_COLABORADOR)
);

CREATE TABLE public.Iniciativa (
    ID_INICIATIVA SERIAL PRIMARY KEY,
    titulo VARCHAR(100) NOT NULL,
    descricao VARCHAR(500),
    localizacao TEXT NOT NULL,
    data_inicio TIMESTAMP NOT NULL,
    -- VERIFICAR NECESSIDADE DE FIM:
    data_fim TIMESTAMP,
    CHECK (data_fim >= data_inicio),
    vagas INT NOT NULL CHECK (vagas > 0),
    ID_PROJETO INT NOT NULL,
    ID_ESTADO INT NOT NULL,
    FOREIGN KEY (ID_PROJETO) REFERENCES public.Projeto (ID_PROJETO),
    FOREIGN KEY (ID_ESTADO) REFERENCES public.Estado_Atividade (ID_ESTADO_ATIV),
    latitude NUMERIC(9, 6),
    longitude NUMERIC(9, 6),
    codigo_checkin UUID NOT NULL UNIQUE DEFAULT gen_random_uuid (),
    checkin_aberto BOOLEAN NOT NULL DEFAULT FALSE,
    CHECK (
        (
            latitude IS NULL
            AND longitude IS NULL
        )
        OR (
            latitude IS NOT NULL
            AND longitude IS NOT NULL
            AND latitude BETWEEN -90 AND 90
            AND longitude BETWEEN -180 AND 180
        )
    )
);

CREATE TABLE public.Responsavel_Iniciativa (
    ID_INICIATIVA INT NOT NULL,
    ID_COLABORADOR INT NOT NULL,
    FOREIGN KEY (ID_INICIATIVA) REFERENCES public.Iniciativa (ID_INICIATIVA),
    FOREIGN KEY (ID_COLABORADOR) REFERENCES public.Colaborador (ID_COLABORADOR),
    PRIMARY KEY (ID_INICIATIVA, ID_COLABORADOR)
);

CREATE TABLE public.Manifestacao_Interesse (
    ID_MANIFESTACAO SERIAL PRIMARY KEY,
    data TIMESTAMP NOT NULL,
    ID_VOLUNTARIO INT NOT NULL,
    ID_INICIATIVA INT NOT NULL,
    UNIQUE (ID_VOLUNTARIO, ID_INICIATIVA),
    ID_ESTADO INT NOT NULL,
    FOREIGN KEY (ID_VOLUNTARIO) REFERENCES public.Voluntario (ID_VOLUNTARIO),
    FOREIGN KEY (ID_INICIATIVA) REFERENCES public.Iniciativa (ID_INICIATIVA),
    FOREIGN KEY (ID_ESTADO) REFERENCES public.Estado_Manifestacao (ID_ESTADO_MANIS)
);

CREATE TABLE public.Participacao (
    ID_PARTICIPACAO SERIAL PRIMARY KEY,
    data_confirmacao TIMESTAMP NOT NULL,
    ID_MANIFESTACAO INT UNIQUE NOT NULL,
    ID_ESTADO INT NOT NULL,
    FOREIGN KEY (ID_MANIFESTACAO) REFERENCES public.Manifestacao_Interesse (ID_MANIFESTACAO),
    FOREIGN KEY (ID_ESTADO) REFERENCES public.Estado_Participacao (ID_ESTADO_PART)
);

CREATE TABLE public.Peticao (
    ID_PETICAO SERIAL PRIMARY KEY,
    titulo VARCHAR(100) NOT NULL,
    lead VARCHAR(150),
    descricao VARCHAR(500),
    meta_assinatura INT NOT NULL CHECK (meta_assinatura > 0),
    data_criacao TIMESTAMP NOT NULL,
    ID_COLABORADOR_CRIADOR INT NOT NULL,
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    FOREIGN KEY (ID_COLABORADOR_CRIADOR) REFERENCES public.Colaborador (ID_COLABORADOR)
);

CREATE TABLE public.Assinatura (
    ID_VOLUNTARIO INT NOT NULL,
    ID_PETICAO INT NOT NULL,
    data TIMESTAMP NOT NULL,
    FOREIGN KEY (ID_VOLUNTARIO) REFERENCES public.Voluntario (ID_VOLUNTARIO),
    FOREIGN KEY (ID_PETICAO) REFERENCES public.Peticao (ID_PETICAO),
    PRIMARY KEY (ID_VOLUNTARIO, ID_PETICAO)
);