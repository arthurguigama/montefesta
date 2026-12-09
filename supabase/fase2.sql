-- =====================================================================
-- MontaFesta — Fase 2: pedidos, agenda, disponibilidade e pagamentos
-- Rode DEPOIS do schema.sql (Supabase > SQL Editor > New query > Run)
-- Pode rodar de novo sem problema.
-- =====================================================================

-- Peças que voltaram com problema ficam "em reparo" e não podem ser alugadas
alter table public.pecas add column if not exists em_reparo integer not null default 0;
do $$ begin
  alter table public.pecas add constraint pecas_em_reparo_ok check (em_reparo >= 0);
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------
-- TABELAS
-- ---------------------------------------------------------------------
create table if not exists public.pedidos (
  id               uuid primary key default gen_random_uuid(),
  empresa_id       uuid not null references public.empresas(id) on delete cascade,
  numero           integer not null,
  cliente_nome     text not null check (char_length(cliente_nome) between 1 and 120),
  cliente_telefone text,
  tema             text,
  data_festa       date not null,
  retirada_data    date not null,
  retirada_hora    time,
  devolucao_data   date not null,
  devolucao_hora   time,
  status           text not null default 'reservado' check (status in ('reservado','retirado','devolvido','cancelado')),
  subtotal_pecas   numeric(10,2) not null default 0,
  frete            numeric(10,2) not null default 0 check (frete >= 0),
  montagem         numeric(10,2) not null default 0 check (montagem >= 0),
  ajuste           numeric(10,2) not null default 0,          -- desconto (negativo) ou acréscimo, em R$
  total            numeric(10,2) not null default 0 check (total >= 0),
  observacoes      text,
  retirado_em      timestamptz,
  devolvido_em     timestamptz,
  criado_por       uuid default auth.uid(),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (empresa_id, numero),
  check (devolucao_data >= retirada_data)
);
create index if not exists pedidos_empresa_datas_idx on public.pedidos (empresa_id, retirada_data, devolucao_data);

create table if not exists public.pedido_itens (
  id                  uuid primary key default gen_random_uuid(),
  pedido_id           uuid not null references public.pedidos(id) on delete cascade,
  empresa_id          uuid not null references public.empresas(id) on delete cascade,
  peca_id             uuid references public.pecas(id) on delete set null,
  nome                text not null,                         -- guardado para o histórico, mesmo se a peça for apagada
  quantidade          integer not null check (quantidade > 0),
  preco_unitario      numeric(10,2) not null default 0 check (preco_unitario >= 0),
  quantidade_problema integer not null default 0 check (quantidade_problema >= 0),
  problema            text
);
create index if not exists pedido_itens_pedido_idx on public.pedido_itens (pedido_id);
create index if not exists pedido_itens_peca_idx on public.pedido_itens (peca_id);

create table if not exists public.pagamentos (
  id          uuid primary key default gen_random_uuid(),
  pedido_id   uuid not null references public.pedidos(id) on delete cascade,
  empresa_id  uuid not null references public.empresas(id) on delete cascade,
  valor       numeric(10,2) not null check (valor > 0),
  forma       text not null default 'pix' check (forma in ('pix','dinheiro','cartao','transferencia','outro')),
  pago_em     date not null default current_date,
  observacao  text,
  criado_por  uuid default auth.uid(),
  created_at  timestamptz not null default now()
);
create index if not exists pagamentos_pedido_idx on public.pagamentos (pedido_id);

drop trigger if exists trg_pedidos_updated on public.pedidos;
create trigger trg_pedidos_updated before update on public.pedidos
  for each row execute function public.tocar_updated_at();

-- ---------------------------------------------------------------------
-- AÇÕES
-- ---------------------------------------------------------------------

-- Cria ou edita um pedido com os itens (tudo de uma vez)
-- p = {id?, cliente_nome, cliente_telefone, tema, data_festa, retirada_data, retirada_hora,
--      devolucao_data, devolucao_hora, frete, montagem, ajuste, observacoes,
--      itens: [{peca_id, quantidade, preco_unitario}], sinal?: {valor, forma}}
create or replace function public.salvar_pedido(p jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_eid uuid := minha_empresa_id();
  v_id uuid := nullif(p ->> 'id', '')::uuid;
  v_status text;
  v_numero int;
  v_sub numeric := 0;
  v_total numeric;
  it jsonb;
  v_peca pecas%rowtype;
begin
  if v_eid is null or not pode_editar(v_eid) then raise exception 'Você não tem permissão para alterar pedidos.'; end if;
  if coalesce(btrim(p ->> 'cliente_nome'), '') = '' then raise exception 'Informe o nome do cliente.'; end if;
  if jsonb_typeof(p -> 'itens') <> 'array' or jsonb_array_length(p -> 'itens') = 0 then
    raise exception 'O pedido precisa ter pelo menos uma peça.';
  end if;
  if (p ->> 'devolucao_data')::date < (p ->> 'retirada_data')::date then
    raise exception 'A devolução não pode ser antes da retirada.';
  end if;

  -- valida as peças e soma o subtotal
  -- (itens sem peca_id são de peças que já saíram do acervo: ficam só com o nome, para o histórico)
  for it in select * from jsonb_array_elements(p -> 'itens') loop
    if nullif(it ->> 'peca_id', '') is not null then
      select * into v_peca from pecas where id = (it ->> 'peca_id')::uuid and empresa_id = v_eid;
      if not found then raise exception 'Peça não encontrada no acervo.'; end if;
    elsif coalesce(btrim(it ->> 'nome'), '') = '' then
      raise exception 'Item sem peça e sem nome.';
    end if;
    if coalesce((it ->> 'quantidade')::int, 0) <= 0 then raise exception 'Quantidade inválida.'; end if;
    v_sub := v_sub + (it ->> 'quantidade')::int * greatest(coalesce((it ->> 'preco_unitario')::numeric, 0), 0);
  end loop;
  v_total := greatest(0, v_sub + coalesce((p ->> 'frete')::numeric, 0) + coalesce((p ->> 'montagem')::numeric, 0) + coalesce((p ->> 'ajuste')::numeric, 0));

  if v_id is null then
    perform 1 from empresas where id = v_eid for update;    -- numeração sem repetir
    select coalesce(max(numero), 0) + 1 into v_numero from pedidos where empresa_id = v_eid;
    insert into pedidos (empresa_id, numero, cliente_nome, cliente_telefone, tema, data_festa,
                         retirada_data, retirada_hora, devolucao_data, devolucao_hora,
                         subtotal_pecas, frete, montagem, ajuste, total, observacoes)
    values (v_eid, v_numero, btrim(p ->> 'cliente_nome'), nullif(btrim(p ->> 'cliente_telefone'), ''), nullif(btrim(p ->> 'tema'), ''),
            (p ->> 'data_festa')::date, (p ->> 'retirada_data')::date, nullif(p ->> 'retirada_hora', '')::time,
            (p ->> 'devolucao_data')::date, nullif(p ->> 'devolucao_hora', '')::time,
            v_sub, coalesce((p ->> 'frete')::numeric, 0), coalesce((p ->> 'montagem')::numeric, 0),
            coalesce((p ->> 'ajuste')::numeric, 0), v_total, nullif(btrim(p ->> 'observacoes'), ''))
    returning id into v_id;

    if coalesce((p -> 'sinal' ->> 'valor')::numeric, 0) > 0 then
      insert into pagamentos (pedido_id, empresa_id, valor, forma, pago_em, observacao)
      values (v_id, v_eid, (p -> 'sinal' ->> 'valor')::numeric, coalesce(nullif(p -> 'sinal' ->> 'forma', ''), 'pix'),
              coalesce(nullif(p -> 'sinal' ->> 'pago_em', '')::date, current_date), 'Sinal');
    end if;
  else
    select status into v_status from pedidos where id = v_id and empresa_id = v_eid for update;
    if not found then raise exception 'Pedido não encontrado.'; end if;
    if v_status not in ('reservado', 'retirado') then raise exception 'Pedidos devolvidos ou cancelados não podem ser editados.'; end if;
    update pedidos set
      cliente_nome = btrim(p ->> 'cliente_nome'), cliente_telefone = nullif(btrim(p ->> 'cliente_telefone'), ''),
      tema = nullif(btrim(p ->> 'tema'), ''), data_festa = (p ->> 'data_festa')::date,
      retirada_data = (p ->> 'retirada_data')::date, retirada_hora = nullif(p ->> 'retirada_hora', '')::time,
      devolucao_data = (p ->> 'devolucao_data')::date, devolucao_hora = nullif(p ->> 'devolucao_hora', '')::time,
      subtotal_pecas = v_sub, frete = coalesce((p ->> 'frete')::numeric, 0), montagem = coalesce((p ->> 'montagem')::numeric, 0),
      ajuste = coalesce((p ->> 'ajuste')::numeric, 0), total = v_total, observacoes = nullif(btrim(p ->> 'observacoes'), '')
    where id = v_id;
    delete from pedido_itens where pedido_id = v_id;
  end if;

  insert into pedido_itens (pedido_id, empresa_id, peca_id, nome, quantidade, preco_unitario)
  select v_id, v_eid, pc.id, left(coalesce(pc.nome, btrim(i ->> 'nome')), 120), (i ->> 'quantidade')::int,
         greatest(coalesce((i ->> 'preco_unitario')::numeric, 0), 0)
  from jsonb_array_elements(p -> 'itens') i
  left join pecas pc on pc.id = nullif(i ->> 'peca_id', '')::uuid and pc.empresa_id = v_eid;

  return v_id;
end $$;

-- Retirado, cancelado ou voltar para reservado
create or replace function public.mudar_status_pedido(p_id uuid, p_status text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_eid uuid := minha_empresa_id();
  v_atual text;
begin
  if v_eid is null or not pode_editar(v_eid) then raise exception 'Você não tem permissão para alterar pedidos.'; end if;
  select status into v_atual from pedidos where id = p_id and empresa_id = v_eid for update;
  if not found then raise exception 'Pedido não encontrado.'; end if;
  if not ((v_atual = 'reservado' and p_status in ('retirado', 'cancelado'))
       or (v_atual = 'retirado' and p_status in ('reservado', 'cancelado'))
       or (v_atual = 'cancelado' and p_status = 'reservado')) then
    raise exception 'Não dá para mudar de % para %.', v_atual, p_status;
  end if;
  update pedidos set status = p_status,
         retirado_em = case when p_status = 'retirado' then now() when p_status = 'reservado' then null else retirado_em end
  where id = p_id;
end $$;

-- Conferência na devolução: conta o aluguel nas peças e separa as que voltaram com problema
-- p_itens = [{id, quantidade_problema, problema}]
create or replace function public.registrar_devolucao(p_id uuid, p_itens jsonb default '[]')
returns void language plpgsql security definer set search_path = public as $$
declare
  v_eid uuid := minha_empresa_id();
  v_atual text;
  it jsonb;
  v_qtd int;
begin
  if v_eid is null or not pode_editar(v_eid) then raise exception 'Você não tem permissão para alterar pedidos.'; end if;
  select status into v_atual from pedidos where id = p_id and empresa_id = v_eid for update;
  if not found then raise exception 'Pedido não encontrado.'; end if;
  if v_atual not in ('reservado', 'retirado') then raise exception 'Esse pedido já foi devolvido ou cancelado.'; end if;

  for it in select * from jsonb_array_elements(coalesce(p_itens, '[]'::jsonb)) loop
    update pedido_itens
       set quantidade_problema = least(quantidade, greatest(0, coalesce((it ->> 'quantidade_problema')::int, 0))),
           problema = nullif(btrim(it ->> 'problema'), '')
     where id = (it ->> 'id')::uuid and pedido_id = p_id;
  end loop;

  -- cada peça conta como alugada; as com problema vão para reparo
  update pecas pc set
    alugueis = pc.alugueis + x.qtd,
    em_reparo = pc.em_reparo + x.prob
  from (select peca_id, sum(quantidade)::int qtd, sum(quantidade_problema)::int prob
          from pedido_itens where pedido_id = p_id and peca_id is not null group by peca_id) x
  where pc.id = x.peca_id and pc.empresa_id = v_eid;

  update pedidos set status = 'devolvido', devolvido_em = now(),
         retirado_em = coalesce(retirado_em, now()) where id = p_id;
end $$;

-- Quantas unidades de cada peça já estão reservadas num período
create or replace function public.disponibilidade(p_inicio date, p_fim date, p_ignorar uuid default null)
returns table (peca_id uuid, reservado integer, pedidos text)
language sql stable security invoker set search_path = public as $$
  select i.peca_id, sum(i.quantidade)::int,
         string_agg(distinct '#' || p.numero || ' ' || p.cliente_nome, ', ')
  from pedido_itens i
  join pedidos p on p.id = i.pedido_id
  where p.empresa_id = minha_empresa_id()
    and p.status in ('reservado', 'retirado')
    and p.retirada_data <= p_fim and p.devolucao_data >= p_inicio
    and (p_ignorar is null or p.id <> p_ignorar)
    and i.peca_id is not null
  group by i.peca_id
$$;

-- Importa pedidos do backup do app antigo (formato já convertido pelo app)
-- p = [{cliente_nome, data_festa, status, frete, ajuste, total, pago, itens:[{peca_id|null, nome, quantidade, preco_unitario, problema}]}]
create or replace function public.importar_pedidos(p jsonb)
returns integer language plpgsql security definer set search_path = public as $$
declare
  v_eid uuid := minha_empresa_id();
  ped jsonb;
  v_id uuid;
  v_num int;
  n int := 0;
  v_sub numeric;
begin
  if v_eid is null or not pode_editar(v_eid) then raise exception 'Você não tem permissão para importar.'; end if;
  perform 1 from empresas where id = v_eid for update;
  select coalesce(max(numero), 0) into v_num from pedidos where empresa_id = v_eid;
  for ped in select * from jsonb_array_elements(p) loop
    v_num := v_num + 1;
    select coalesce(sum((i ->> 'quantidade')::int * coalesce((i ->> 'preco_unitario')::numeric, 0)), 0)
      into v_sub from jsonb_array_elements(ped -> 'itens') i;
    insert into pedidos (empresa_id, numero, cliente_nome, data_festa, retirada_data, devolucao_data, status,
                         subtotal_pecas, frete, ajuste, total, observacoes, retirado_em, devolvido_em)
    values (v_eid, v_num, left(coalesce(nullif(btrim(ped ->> 'cliente_nome'), ''), 'Cliente'), 120),
            (ped ->> 'data_festa')::date, (ped ->> 'data_festa')::date, (ped ->> 'data_festa')::date,
            coalesce(ped ->> 'status', 'reservado'), v_sub,
            greatest(0, coalesce((ped ->> 'frete')::numeric, 0)), coalesce((ped ->> 'ajuste')::numeric, 0),
            greatest(0, coalesce((ped ->> 'total')::numeric, 0)), 'Importado do app antigo',
            case when ped ->> 'status' in ('retirado', 'devolvido') then now() end,
            case when ped ->> 'status' = 'devolvido' then now() end)
    returning id into v_id;
    insert into pedido_itens (pedido_id, empresa_id, peca_id, nome, quantidade, preco_unitario, quantidade_problema, problema)
    select v_id, v_eid, pc.id, left(coalesce(i ->> 'nome', 'Peça'), 120), greatest(1, coalesce((i ->> 'quantidade')::int, 1)),
           greatest(0, coalesce((i ->> 'preco_unitario')::numeric, 0)),
           case when nullif(btrim(i ->> 'problema'), '') is not null then 1 else 0 end, nullif(btrim(i ->> 'problema'), '')
    from jsonb_array_elements(ped -> 'itens') i
    left join pecas pc on pc.id = nullif(i ->> 'peca_id', '')::uuid and pc.empresa_id = v_eid;
    if coalesce((ped ->> 'pago')::numeric, 0) > 0 then
      insert into pagamentos (pedido_id, empresa_id, valor, forma, pago_em, observacao)
      values (v_id, v_eid, (ped ->> 'pago')::numeric, 'outro', (ped ->> 'data_festa')::date, 'Importado do app antigo');
    end if;
    n := n + 1;
  end loop;
  return n;
end $$;

-- ---------------------------------------------------------------------
-- SEGURANÇA
-- ---------------------------------------------------------------------
alter table public.pedidos      enable row level security;
alter table public.pedido_itens enable row level security;
alter table public.pagamentos   enable row level security;

drop policy if exists "membros veem pedidos" on public.pedidos;
create policy "membros veem pedidos" on public.pedidos for select to authenticated
  using (empresa_id = minha_empresa_id());

drop policy if exists "membros veem itens" on public.pedido_itens;
create policy "membros veem itens" on public.pedido_itens for select to authenticated
  using (empresa_id = minha_empresa_id());

drop policy if exists "membros veem pagamentos" on public.pagamentos;
drop policy if exists "editores registram pagamentos" on public.pagamentos;
drop policy if exists "editores apagam pagamentos" on public.pagamentos;
create policy "membros veem pagamentos" on public.pagamentos for select to authenticated
  using (empresa_id = minha_empresa_id());
create policy "editores registram pagamentos" on public.pagamentos for insert to authenticated
  with check (pode_editar(empresa_id)
              and exists (select 1 from pedidos p where p.id = pedido_id and p.empresa_id = pagamentos.empresa_id));
create policy "editores apagam pagamentos" on public.pagamentos for delete to authenticated
  using (pode_editar(empresa_id));

-- pedidos e itens só mudam pelas ações acima (garante número, totais e contagem de aluguéis)
revoke all on public.pedidos, public.pedido_itens, public.pagamentos from anon;
grant select on public.pedidos, public.pedido_itens to authenticated;
grant select, insert, delete on public.pagamentos to authenticated;

revoke execute on function public.salvar_pedido(jsonb) from public, anon;
revoke execute on function public.mudar_status_pedido(uuid, text) from public, anon;
revoke execute on function public.registrar_devolucao(uuid, jsonb) from public, anon;
revoke execute on function public.disponibilidade(date, date, uuid) from public, anon;
revoke execute on function public.importar_pedidos(jsonb) from public, anon;
grant execute on function public.salvar_pedido(jsonb) to authenticated;
grant execute on function public.mudar_status_pedido(uuid, text) to authenticated;
grant execute on function public.registrar_devolucao(uuid, jsonb) to authenticated;
grant execute on function public.disponibilidade(date, date, uuid) to authenticated;
grant execute on function public.importar_pedidos(jsonb) to authenticated;
