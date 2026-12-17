-- Fire Command – Diagnóstico de Risco de Incêndio
-- Esquema do banco no Supabase. Rode no SQL Editor do projeto (uma vez).
-- Depois: Authentication > Users > crie o login de cada técnico e insira uma linha em "tecnicos".

-- ---------------------------------------------------------------
-- Técnicos (perfil ligado ao login do Supabase Auth)
create table if not exists public.tecnicos (
  id uuid primary key references auth.users (id) on delete cascade,
  nome text not null,
  papel text not null default 'tecnico' check (papel in ('tecnico', 'admin')),
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

-- Clientes (dados pessoais: LGPD)
create table if not exists public.clientes (
  id text primary key,
  nome text,
  telefone text,
  email text,
  endereco text,
  municipio text,
  consentimento_lgpd_em timestamptz,          -- quando o cliente autorizou o uso dos dados
  atualizado_por uuid references public.tecnicos (id),
  atualizado_em timestamptz not null default now()
);

-- Diagnósticos (o documento completo fica em "dados"; colunas soltas servem para busca e relatórios)
create table if not exists public.diagnosticos (
  id text primary key,
  cliente_id text not null references public.clientes (id) on delete cascade,
  anterior_id text references public.diagnosticos (id) on delete set null, -- reavaliação: antes × depois
  tecnico_id uuid references public.tecnicos (id),
  data_visita date,
  categoria text,
  ocupacao_id text,
  nota int,
  nivel text,
  dados jsonb not null,
  atualizado_em timestamptz not null default now()
);
create index if not exists diagnosticos_cliente_idx on public.diagnosticos (cliente_id);

-- Base de regras normativas publicada pelo administrador (uma linha: id = 'atual')
create table if not exists public.regras_base (
  id text primary key,
  dados jsonb not null,
  atualizado_por uuid references public.tecnicos (id),
  atualizado_em timestamptz not null default now()
);
-- Histórico de versões da base de regras (auditoria)
create table if not exists public.regras_historico (
  id bigserial primary key,
  dados jsonb not null,
  atualizado_por uuid,
  atualizado_em timestamptz not null default now()
);
create or replace function public.guardar_historico_regras() returns trigger language plpgsql as $$
begin
  insert into public.regras_historico (dados, atualizado_por, atualizado_em) values (new.dados, new.atualizado_por, new.atualizado_em);
  return new;
end $$;
drop trigger if exists regras_historico_trg on public.regras_base;
create trigger regras_historico_trg after insert or update on public.regras_base
  for each row execute function public.guardar_historico_regras();

-- ---------------------------------------------------------------
-- Segurança (RLS): só técnicos ativos da Fire Command acessam; só admin altera regras.
create or replace function public.eh_tecnico() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.tecnicos where id = auth.uid() and ativo);
$$;
create or replace function public.eh_admin() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.tecnicos where id = auth.uid() and ativo and papel = 'admin');
$$;

alter table public.tecnicos enable row level security;
alter table public.clientes enable row level security;
alter table public.diagnosticos enable row level security;
alter table public.regras_base enable row level security;
alter table public.regras_historico enable row level security;

drop policy if exists tecnicos_ler on public.tecnicos;
create policy tecnicos_ler on public.tecnicos for select using (id = auth.uid() or public.eh_admin());
drop policy if exists tecnicos_admin on public.tecnicos;
create policy tecnicos_admin on public.tecnicos for all using (public.eh_admin()) with check (public.eh_admin());

drop policy if exists clientes_tecnicos on public.clientes;
create policy clientes_tecnicos on public.clientes for all using (public.eh_tecnico()) with check (public.eh_tecnico());

drop policy if exists diagnosticos_tecnicos on public.diagnosticos;
create policy diagnosticos_tecnicos on public.diagnosticos for all using (public.eh_tecnico()) with check (public.eh_tecnico());

drop policy if exists regras_ler on public.regras_base;
create policy regras_ler on public.regras_base for select using (public.eh_tecnico());
drop policy if exists regras_escrever on public.regras_base;
create policy regras_escrever on public.regras_base for all using (public.eh_admin()) with check (public.eh_admin());
drop policy if exists regras_hist_ler on public.regras_historico;
create policy regras_hist_ler on public.regras_historico for select using (public.eh_admin());

-- ---------------------------------------------------------------
-- Fotos: bucket PRIVADO (as fotos só abrem para técnicos logados)
insert into storage.buckets (id, name, public) values ('fotos', 'fotos', false)
  on conflict (id) do nothing;
drop policy if exists fotos_tecnicos on storage.objects;
create policy fotos_tecnicos on storage.objects for all
  using (bucket_id = 'fotos' and public.eh_tecnico())
  with check (bucket_id = 'fotos' and public.eh_tecnico());

-- ---------------------------------------------------------------
-- Primeiro administrador (troque o e-mail e rode depois de criar o usuário em Authentication):
-- insert into public.tecnicos (id, nome, papel)
--   select id, 'Nome do Administrador', 'admin' from auth.users where email = 'email-do-admin@exemplo.com';
