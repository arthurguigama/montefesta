-- =====================================================================
-- MontaFesta — Fase 1: empresas, equipe, convites e acervo
-- Cole tudo no Supabase > SQL Editor > New query > Run
-- (pode rodar de novo sem problema: o script é idempotente)
-- =====================================================================

-- ---------------------------------------------------------------------
-- TABELAS
-- ---------------------------------------------------------------------

-- Cada cliente do MontaFesta é uma empresa
create table if not exists public.empresas (
  id              uuid primary key default gen_random_uuid(),
  nome            text not null check (char_length(nome) between 2 and 80),
  slug            text not null unique,              -- usado no link do catálogo (fase 3)
  whatsapp        text,
  cidade          text,
  teste_ate       timestamptz not null default now() + interval '7 days',
  plano           text not null default 'teste' check (plano in ('teste','mensal','anual')),
  assinatura_status text not null default 'teste' check (assinatura_status in ('teste','ativa','atrasada','cancelada')),
  criado_por      uuid not null default auth.uid(),
  created_at      timestamptz not null default now()
);

-- Quem faz parte de cada empresa (cada usuário pertence a uma empresa só)
create table if not exists public.membros (
  empresa_id  uuid not null references public.empresas(id) on delete cascade,
  user_id     uuid not null unique references auth.users(id) on delete cascade,
  papel       text not null check (papel in ('dono','editor','consulta')),
  email       text,
  created_at  timestamptz not null default now(),
  primary key (empresa_id, user_id)
);

-- Códigos de convite para a equipe
create table if not exists public.convites (
  id          uuid primary key default gen_random_uuid(),
  empresa_id  uuid not null references public.empresas(id) on delete cascade,
  codigo      text not null unique,
  papel       text not null check (papel in ('editor','consulta')),
  criado_por  uuid not null default auth.uid(),
  expira_em   timestamptz not null default now() + interval '7 days',
  usado_por   uuid references auth.users(id) on delete set null,
  usado_em    timestamptz,
  created_at  timestamptz not null default now()
);

-- Peças do acervo
create table if not exists public.pecas (
  id                 uuid primary key default gen_random_uuid(),
  empresa_id         uuid not null references public.empresas(id) on delete cascade,
  nome               text not null check (char_length(nome) between 1 and 120),
  categoria          text not null default 'Outros',
  quantidade         integer not null default 1 check (quantidade >= 0),
  custo              numeric(10,2) not null default 0 check (custo >= 0),
  festas_retorno     integer not null default 4 check (festas_retorno >= 1),
  margem_manutencao  numeric(5,2) not null default 10 check (margem_manutencao >= 0),
  alugueis           integer not null default 0 check (alugueis >= 0),
  ativa              boolean not null default true,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index if not exists pecas_empresa_idx on public.pecas (empresa_id, nome);

-- ---------------------------------------------------------------------
-- FUNÇÕES AUXILIARES (usadas pelas regras de segurança)
-- ---------------------------------------------------------------------

create or replace function public.minha_empresa_id()
returns uuid language sql stable security definer set search_path = public as $$
  select empresa_id from membros where user_id = auth.uid()
$$;

create or replace function public.meu_papel()
returns text language sql stable security definer set search_path = public as $$
  select papel from membros where user_id = auth.uid()
$$;

create or replace function public.pode_editar(eid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from membros where user_id = auth.uid() and empresa_id = eid and papel in ('dono','editor'))
$$;

create or replace function public.e_dono(eid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from membros where user_id = auth.uid() and empresa_id = eid and papel = 'dono')
$$;

-- atualiza updated_at das peças
create or replace function public.tocar_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

drop trigger if exists trg_pecas_updated on public.pecas;
create trigger trg_pecas_updated before update on public.pecas
  for each row execute function public.tocar_updated_at();

-- ---------------------------------------------------------------------
-- AÇÕES (chamadas pelo app)
-- ---------------------------------------------------------------------

-- Cria a empresa e coloca quem criou como dono
create or replace function public.criar_empresa(p_nome text, p_whatsapp text default null, p_cidade text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
  v_base text;
  v_slug text;
  n int := 0;
begin
  if auth.uid() is null then raise exception 'Faça login primeiro.'; end if;
  if exists (select 1 from membros where user_id = auth.uid()) then
    raise exception 'Sua conta já faz parte de uma empresa.';
  end if;
  p_nome := btrim(coalesce(p_nome, ''));
  if char_length(p_nome) < 2 then raise exception 'Informe o nome da empresa.'; end if;

  v_base := lower(translate(p_nome,
    'ÁÀÂÃÄáàâãäÉÈÊËéèêëÍÌÎÏíìîïÓÒÔÕÖóòôõöÚÙÛÜúùûüÇçÑñ',
    'AAAAAaaaaaEEEEeeeeIIIIiiiiOOOOOoooooUUUUuuuuCcNn'));
  v_base := btrim(regexp_replace(v_base, '[^a-z0-9]+', '-', 'g'), '-');
  if v_base = '' then v_base := 'loja'; end if;
  v_base := left(v_base, 40);
  v_slug := v_base;
  while exists (select 1 from empresas where slug = v_slug) loop
    n := n + 1;
    v_slug := v_base || '-' || n;
  end loop;

  insert into empresas (nome, slug, whatsapp, cidade, criado_por)
  values (p_nome, v_slug, nullif(btrim(p_whatsapp), ''), nullif(btrim(p_cidade), ''), auth.uid())
  returning id into v_id;

  insert into membros (empresa_id, user_id, papel, email)
  values (v_id, auth.uid(), 'dono', auth.jwt() ->> 'email');

  return v_id;
end $$;

-- Dono gera um código de convite
create or replace function public.criar_convite(p_papel text)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_eid uuid := minha_empresa_id();
  v_codigo text;
begin
  if v_eid is null or not e_dono(v_eid) then raise exception 'Só o dono pode convidar pessoas.'; end if;
  if p_papel not in ('editor','consulta') then raise exception 'Tipo de acesso inválido.'; end if;
  if (select count(*) from membros where empresa_id = v_eid) >= 3 then
    raise exception 'Seu plano permite até 3 pessoas.';
  end if;
  loop
    -- 8 caracteres sem letras/números que confundem (0, O, 1, I, L)
    select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1), '')
      into v_codigo from generate_series(1, 8);
    exit when not exists (select 1 from convites where codigo = v_codigo);
  end loop;
  insert into convites (empresa_id, codigo, papel) values (v_eid, v_codigo, p_papel);
  return v_codigo;
end $$;

-- Pessoa convidada entra na empresa com o código
create or replace function public.aceitar_convite(p_codigo text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  c convites%rowtype;
begin
  if auth.uid() is null then raise exception 'Faça login primeiro.'; end if;
  if exists (select 1 from membros where user_id = auth.uid()) then
    raise exception 'Sua conta já faz parte de uma empresa.';
  end if;
  select * into c from convites
   where codigo = upper(btrim(p_codigo)) and usado_por is null and expira_em > now()
   for update;
  if not found then raise exception 'Código inválido ou expirado.'; end if;
  if (select count(*) from membros where empresa_id = c.empresa_id) >= 3 then
    raise exception 'Essa empresa já tem 3 pessoas.';
  end if;
  insert into membros (empresa_id, user_id, papel, email)
  values (c.empresa_id, auth.uid(), c.papel, auth.jwt() ->> 'email');
  update convites set usado_por = auth.uid(), usado_em = now() where id = c.id;
  return c.empresa_id;
end $$;

-- ---------------------------------------------------------------------
-- SEGURANÇA (RLS): cada empresa só enxerga os próprios dados
-- ---------------------------------------------------------------------
alter table public.empresas enable row level security;
alter table public.membros  enable row level security;
alter table public.convites enable row level security;
alter table public.pecas    enable row level security;

drop policy if exists "membros veem a empresa" on public.empresas;
drop policy if exists "dono altera a empresa" on public.empresas;
create policy "membros veem a empresa" on public.empresas for select to authenticated
  using (id = minha_empresa_id());
create policy "dono altera a empresa" on public.empresas for update to authenticated
  using (e_dono(id)) with check (e_dono(id));

drop policy if exists "membros veem a equipe" on public.membros;
drop policy if exists "dono altera papel" on public.membros;
drop policy if exists "dono remove ou pessoa sai" on public.membros;
create policy "membros veem a equipe" on public.membros for select to authenticated
  using (empresa_id = minha_empresa_id());
create policy "dono altera papel" on public.membros for update to authenticated
  using (e_dono(empresa_id) and user_id <> auth.uid())
  with check (e_dono(empresa_id) and papel in ('editor','consulta'));
create policy "dono remove ou pessoa sai" on public.membros for delete to authenticated
  using ((e_dono(empresa_id) and user_id <> auth.uid()) or (user_id = auth.uid() and papel <> 'dono'));

drop policy if exists "dono ve convites" on public.convites;
drop policy if exists "dono apaga convites" on public.convites;
create policy "dono ve convites" on public.convites for select to authenticated
  using (e_dono(empresa_id));
create policy "dono apaga convites" on public.convites for delete to authenticated
  using (e_dono(empresa_id));

drop policy if exists "membros veem pecas" on public.pecas;
drop policy if exists "editores criam pecas" on public.pecas;
drop policy if exists "editores alteram pecas" on public.pecas;
drop policy if exists "editores apagam pecas" on public.pecas;
create policy "membros veem pecas" on public.pecas for select to authenticated
  using (empresa_id = minha_empresa_id());
create policy "editores criam pecas" on public.pecas for insert to authenticated
  with check (pode_editar(empresa_id));
create policy "editores alteram pecas" on public.pecas for update to authenticated
  using (pode_editar(empresa_id)) with check (pode_editar(empresa_id));
create policy "editores apagam pecas" on public.pecas for delete to authenticated
  using (pode_editar(empresa_id));

-- ---------------------------------------------------------------------
-- PERMISSÕES (projetos novos do Supabase não liberam sozinhos)
-- ---------------------------------------------------------------------
revoke all on public.empresas, public.membros, public.convites, public.pecas from anon;
grant select on public.empresas to authenticated;
grant update (nome, whatsapp, cidade) on public.empresas to authenticated;
grant select, delete on public.membros to authenticated;
grant update (papel) on public.membros to authenticated;
grant select, delete on public.convites to authenticated;
grant select, insert, update, delete on public.pecas to authenticated;

revoke execute on function public.criar_empresa(text, text, text) from public, anon;
revoke execute on function public.criar_convite(text) from public, anon;
revoke execute on function public.aceitar_convite(text) from public, anon;
grant execute on function public.criar_empresa(text, text, text) to authenticated;
grant execute on function public.criar_convite(text) to authenticated;
grant execute on function public.aceitar_convite(text) to authenticated;
grant execute on function public.minha_empresa_id(), public.meu_papel(), public.pode_editar(uuid), public.e_dono(uuid) to authenticated;
