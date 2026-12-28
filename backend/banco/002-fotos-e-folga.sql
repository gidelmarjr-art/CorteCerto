-- O que as telas de cadastro do painel precisam: fotos enviadas pelo dono e barbeiro sem folga fixa.

create table fotos (
  id         text primary key check (id ~ '^[0-9a-f]{32}$'), -- vem do conteúdo: a mesma foto enviada duas vezes ocupa um lugar só
  tipo       text not null check (tipo in ('image/webp', 'image/jpeg', 'image/png')),
  dados      bytea not null check (length(dados) <= 2000000),
  enviada_em timestamptz not null default now()
);
alter table fotos enable row level security;

-- "/img/..." é uma foto que veio com o site; "/fotos/..." foi enviada pelo painel; nulo é sem foto
alter table barbeiros
  add column foto    text check (foto ~ '^/(img|fotos)/[a-z0-9.-]+$'),
  add column recorte boolean not null default false, -- foto com o fundo transparente
  alter column folga drop not null;                  -- nulo = trabalha todos os dias em que a casa abre
alter table produtos
  add column foto text check (foto ~ '^/(img|fotos)/[a-z0-9.-]+$'),
  add column solo text check (solo ~ '^/(img|fotos)/[a-z0-9.-]+$'); -- a embalagem sem fundo, para o carrossel do celular

update barbeiros set foto = '/img/' || id || '.webp', recorte = true where id in ('rafa', 'teo', 'duda', 'nando');
update produtos set foto = '/img/' || id || '.webp', solo = '/img/solo-' || id || '.webp'
  where id in ('pomada-matte', 'pomada-brilho', 'po-modelador', 'spray-de-sal', 'shampoo', 'creme-para-cachos', 'oleo-de-barba', 'balm-de-barba');
