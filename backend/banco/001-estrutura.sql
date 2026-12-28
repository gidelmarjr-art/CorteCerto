-- Estrutura da CorteCerto. Horas da casa são "time"; atendimentos são instantes com fuso (timestamptz).

create extension if not exists btree_gist;

create type status_agendamento as enum ('confirmado', 'concluido', 'faltou', 'cancelado');
create domain apelido as text check (value ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(value) <= 40);

create table servicos (
  id         apelido primary key,
  nome       text not null check (length(nome) between 2 and 60),
  frase      text not null,
  duracao    smallint not null check (duracao between 5 and 480), -- minutos
  preco      numeric(8, 2) not null check (preco >= 0),
  ferramenta text not null check (ferramenta in ('maquina', 'tesoura', 'navalha', 'pincel', 'pente')),
  ordem      smallint not null default 0,
  ativo      boolean not null default true
);

create table produtos (
  id      apelido primary key,
  nome    text not null check (length(nome) between 2 and 60),
  curto   text not null check (length(curto) between 1 and 10),
  fundo   text not null check (fundo in ('azul', 'claro', 'escuro')),
  deitado boolean not null default false,
  frase   text not null,
  uso     text not null,
  medida  text not null,
  preco   numeric(8, 2) not null check (preco >= 0),
  fios    text[] not null check (fios <@ array['liso', 'ondulado', 'cacheado', 'crespo', 'barba']),
  imagem  text not null,
  ordem   smallint not null default 0,
  ativo   boolean not null default true
);

create table barbeiros (
  id               apelido primary key,
  nome             text not null check (length(nome) between 2 and 60),
  especialidade    text not null,
  folga            smallint not null check (folga between 0 and 6), -- 0 = domingo
  almoco           time not null,                                   -- dura uma hora
  corte_nome       text not null,
  corte_detalhe    text not null,
  corte_imagem     text not null,
  corte_servico    apelido not null references servicos,
  favorito_produto apelido not null references produtos,
  favorito_motivo  text not null,
  ordem            smallint not null default 0,
  ativo            boolean not null default true
);

-- Dia da semana sem linha aqui = casa fechada
create table funcionamento (
  dia   smallint primary key check (dia between 0 and 6),
  abre  time not null,
  fecha time not null check (fecha > abre)
);
create table dias_fechados (
  data   date primary key,
  motivo text not null
);
-- Uma linha só
create table regras (
  unica        boolean primary key default true check (unica),
  passo        smallint not null check (passo between 5 and 120), -- de quantos em quantos minutos um atendimento começa
  dias_abertos smallint not null check (dias_abertos between 1 and 365), -- até quantos dias à frente dá para agendar
  antecedencia smallint not null check (antecedencia >= 0)        -- minutos
);

create table agendamentos (
  id          uuid primary key default gen_random_uuid(),
  barbeiro_id apelido not null references barbeiros,
  servico_id  apelido not null references servicos,
  cliente     text not null check (length(cliente) between 2 and 60),
  telefone    text not null check (telefone ~ '^[0-9]{10,13}$'),
  observacao  text check (length(observacao) between 1 and 200),
  inicio      timestamptz not null,
  fim         timestamptz not null check (fim > inicio),
  preco       numeric(8, 2) not null, -- o do dia da reserva: mudar a tabela de preços não muda o histórico
  status      status_agendamento not null default 'confirmado',
  codigo_hash bytea not null,         -- o código que deixa o cliente cancelar a própria reserva
  criado_em   timestamptz not null default now(),
  -- A regra da casa: a mesma cadeira não atende duas pessoas ao mesmo tempo. Vale mesmo para quem grava direto no banco.
  constraint cadeira_ocupada exclude using gist (barbeiro_id with =, tstzrange(inicio, fim) with &&) where (status <> 'cancelado')
);
create index agendamentos_por_inicio on agendamentos (inicio);

create table agendamento_produtos (
  agendamento_id uuid not null references agendamentos on delete cascade,
  produto_id     apelido not null references produtos,
  quantidade     smallint not null check (quantidade between 1 and 9),
  preco          numeric(8, 2) not null, -- de cada unidade, no dia da reserva
  primary key (agendamento_id, produto_id)
);

create table usuarios (
  id        uuid primary key default gen_random_uuid(),
  email     text not null unique check (email = lower(email)),
  senha     text not null, -- scrypt, nunca a senha
  criado_em timestamptz not null default now()
);
create table sessoes (
  token_hash bytea primary key,
  usuario_id uuid not null references usuarios on delete cascade,
  expira_em  timestamptz not null
);

-- O Supabase publica as tabelas numa API própria. Com a proteção por linha ligada e nenhuma permissão criada,
-- essa API não mostra nada; só este servidor, dono das tabelas, lê e grava.
alter table servicos enable row level security;
alter table produtos enable row level security;
alter table barbeiros enable row level security;
alter table funcionamento enable row level security;
alter table dias_fechados enable row level security;
alter table regras enable row level security;
alter table agendamentos enable row level security;
alter table agendamento_produtos enable row level security;
alter table usuarios enable row level security;
alter table sessoes enable row level security;
