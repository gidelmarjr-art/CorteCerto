-- O que muda para o servidor funcionar na internet.

-- As contagens dos limites de login e de reservas. "chave" é um resumo de quem pede e da rota, nunca o endereço.
create table tentativas (
  chave   bytea primary key,
  quantas integer not null,
  ate     timestamptz not null
);
create index tentativas_por_prazo on tentativas (ate);
alter table tentativas enable row level security;

-- No Supabase, os papéis da API automática nascem com permissão em toda tabela nova. A proteção por linha já esconde tudo,
-- e aqui eles perdem também a permissão, nas tabelas de hoje e nas próximas. Fora do Supabase esses papéis não existem.
do $$
declare papel text;
begin
  for papel in select rolname from pg_roles where rolname in ('anon', 'authenticated') loop
    execute format('revoke all on all tables in schema public from %I', papel);
    execute format('alter default privileges in schema public revoke all on tables from %I', papel);
  end loop;
end $$;
