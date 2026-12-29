-- PROPOSTA de esquema para Postgres/Supabase. Não foi aplicada a nenhuma base de dados.
--
-- Perfis: cada utilizador traz no JWT, em app_metadata (só o servidor o altera):
--   { "entidade": "ULS" | "DGS" | "DESNS" | "SPMS", "uls": "ULS Coimbra" }
-- Uma conta sem "entidade" não vê nem altera nada.
--
-- O estado do ponto NÃO é guardado: é calculado a partir destes dados, como em src/domain/status.ts.
--
-- Por fazer antes de produção: as regras de transição (quem pode agir e quando) devem passar para funções
-- no servidor, que façam a alteração e o registo no histórico na mesma transação. As políticas abaixo
-- limitam quem escreve o quê, mas não garantem sozinhas que o histórico acompanha cada alteração.

create extension if not exists pgcrypto;

create type entity as enum ('ULS', 'DGS', 'DESNS', 'SPMS');
create type opinion_status as enum ('pendente', 'favoravel', 'desfavoravel', 'elementos');
create type inspection_kind as enum ('inicial', 'renovacao');
create type inspection_outcome as enum ('conforme', 'nao_conforme');

create table points (
  id            uuid primary key default gen_random_uuid(),
  name          text not null check (btrim(name) <> ''),
  kind          text not null,
  sector        text not null check (sector in ('Privado', 'Social')),
  operator      text not null,
  address       text not null,
  municipality  text not null,
  district      text not null,
  uls           text not null,
  contact_name  text not null,
  contact_email text not null,
  created_on    date not null default current_date
);

create table inspections (
  id              uuid primary key default gen_random_uuid(),
  point_id        uuid not null references points (id),
  kind            inspection_kind not null,
  inspected_on    date not null check (inspected_on <= current_date),
  recorded_on     date not null default current_date,
  outcome         inspection_outcome not null,
  checklist       jsonb not null,
  notes           text not null default '',
  attachment_path text, -- futuro: ficheiro em Storage, com as mesmas regras de acesso
  check (outcome = 'conforme' or btrim(notes) <> '')
);

create table opinions (
  point_id uuid not null references points (id),
  entity   entity not null check (entity in ('DGS', 'DESNS')),
  status   opinion_status not null default 'pendente',
  note     text not null default '',
  since    date not null default current_date,
  primary key (point_id, entity),
  check (status not in ('desfavoravel', 'elementos') or btrim(note) <> '')
);

create table protocols (
  point_id    uuid primary key references points (id),
  signed_on   date not null check (signed_on <= current_date),
  recorded_on date not null default current_date
);

create table professionals (
  id       uuid primary key default gen_random_uuid(),
  point_id uuid not null references points (id),
  name     text not null,
  licence  text not null,
  job      text not null,
  added_on date not null default current_date,
  unique (point_id, licence)
);

create table access_grants (
  professional_id uuid primary key references professionals (id),
  granted_on      date not null default current_date
);

-- Histórico: só se acrescenta.
create table events (
  id       bigint generated always as identity primary key,
  point_id uuid not null references points (id),
  at       timestamptz not null default now(),
  entity   entity not null,
  user_id  uuid not null,
  action   text not null,
  note     text not null default ''
);

create index on points (uls);
create index on inspections (point_id);
create index on professionals (point_id);
create index on events (point_id, at);

-- Quem é o utilizador ----------------------------------------------------------

create function app_entity() returns entity
language sql stable as $$ select (auth.jwt() -> 'app_metadata' ->> 'entidade')::entity $$;

create function app_uls() returns text
language sql stable as $$ select auth.jwt() -> 'app_metadata' ->> 'uls' $$;

-- security invoker: continua a respeitar as políticas de quem pergunta.
create function owns_point(p uuid) returns boolean
language sql stable as $$
  select exists (select 1 from points where id = p and app_entity() = 'ULS' and uls = app_uls())
$$;

create function is_approved(p uuid) returns boolean
language sql stable as $$
  select count(*) = 2 from opinions where point_id = p and status = 'favoravel'
$$;

-- Cada pedido novo nasce com os dois pareceres pendentes.
create function create_pending_opinions() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into opinions (point_id, entity) values (new.id, 'DGS'), (new.id, 'DESNS');
  return new;
end $$;

create trigger points_opinions after insert on points
for each row execute function create_pending_opinions();

-- Segurança por entidade --------------------------------------------------------

alter table points        enable row level security;
alter table inspections   enable row level security;
alter table opinions      enable row level security;
alter table protocols     enable row level security;
alter table professionals enable row level security;
alter table access_grants enable row level security;
alter table events        enable row level security;

-- Leitura: DGS, DE-SNS e SPMS veem todos os pontos; cada ULS vê os do seu território.
-- A lista oficial para todos é a vista "official_list", sem dados pessoais.
create policy points_read on points for select to authenticated
  using (app_entity() in ('DGS', 'DESNS', 'SPMS') or (app_entity() = 'ULS' and uls = app_uls()));
create policy inspections_read on inspections for select to authenticated
  using (app_entity() in ('DGS', 'DESNS', 'SPMS') or owns_point(point_id));
create policy opinions_read on opinions for select to authenticated
  using (app_entity() in ('DGS', 'DESNS', 'SPMS') or owns_point(point_id));
create policy protocols_read on protocols for select to authenticated
  using (app_entity() in ('DGS', 'DESNS', 'SPMS') or owns_point(point_id));
create policy events_read on events for select to authenticated
  using (app_entity() in ('DGS', 'DESNS', 'SPMS') or owns_point(point_id));

-- Dados dos profissionais (RGPD, minimização): só a ULS do ponto e a SPMS.
-- Atenção: o histórico não deve incluir nomes de profissionais.
create policy professionals_read on professionals for select to authenticated
  using (app_entity() = 'SPMS' or owns_point(point_id));
create policy access_grants_read on access_grants for select to authenticated
  using (exists (select 1 from professionals p where p.id = professional_id));

-- Escrita. Não há políticas de delete: nada se apaga pela aplicação.
create policy points_insert on points for insert to authenticated
  with check (app_entity() = 'ULS' and uls = app_uls());

create policy inspections_insert on inspections for insert to authenticated
  with check (owns_point(point_id) and recorded_on = current_date);

create policy opinions_give on opinions for update to authenticated
  using (entity = app_entity() and status = 'pendente')
  with check (entity = app_entity() and status <> 'pendente' and since = current_date);

create policy opinions_answer on opinions for update to authenticated
  using (owns_point(point_id) and status = 'elementos')
  with check (owns_point(point_id) and status = 'pendente' and since = current_date);

create policy protocols_insert on protocols for insert to authenticated
  with check (owns_point(point_id) and is_approved(point_id));

create policy professionals_insert on professionals for insert to authenticated
  with check (owns_point(point_id) and is_approved(point_id));

create policy access_grants_insert on access_grants for insert to authenticated
  with check (
    app_entity() = 'SPMS'
    and granted_on = current_date
    and exists (
      select 1 from professionals p join protocols pr on pr.point_id = p.point_id
      where p.id = professional_id and is_approved(p.point_id)
    )
  );

create policy events_insert on events for insert to authenticated
  with check (
    entity = app_entity()
    and user_id = auth.uid()
    and (app_entity() <> 'ULS' or owns_point(point_id))
  );

-- Lista oficial: pontos com protocolo e pelo menos um acesso concedido, para qualquer utilizador
-- autenticado. Corre com os privilégios do dono (ignora RLS) e por isso só expõe colunas não pessoais.
create view official_list as
select p.id, p.name, p.kind, p.sector, p.operator, p.address, p.municipality, p.district, p.uls, pr.signed_on
from points p
join protocols pr on pr.point_id = p.id
where exists (
  select 1 from professionals f join access_grants g on g.professional_id = f.id
  where f.point_id = p.id
);

revoke all on official_list from anon, authenticated;
grant select on official_list to authenticated;
