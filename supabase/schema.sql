-- Rachou · banco de dados (v2: contas de usuário, várias viagens por pessoa)
--
-- Rode este arquivo inteiro no Supabase: SQL Editor → New query → cole → Run.
-- Pode rodar de novo sem perder dados: as tabelas só são criadas se não existirem
-- e as funções são recriadas.
--
-- Modelo:
--   rc_viagens   uma linha por viagem, com o código de convite (10 caracteres)
--   rc_membros   quem (conta do Supabase Auth) participa de qual viagem, e qual
--                pessoa da lista da viagem essa conta é
--   rc_dados     o conteúdo da viagem em documentos JSON: viagem (nome, pessoas,
--                casais, grupos), hospedagem, despesas, pagamentos, mercado, perfis
--
-- O navegador não acessa as tabelas: tudo passa pelas funções abaixo, que conferem
-- se quem chama (auth.uid()) é membro da viagem. Por isso as tabelas têm RLS ligado
-- e nenhuma política.

create extension if not exists pgcrypto with schema extensions;

/* ---------- tabelas ---------- */
create table if not exists public.rc_viagens (
  id          text primary key,
  codigo      text not null unique,
  criada_por  uuid references auth.users(id) on delete set null,
  criada_em   timestamptz not null default now(),
  mudou_em    timestamptz not null default now()
);

create table if not exists public.rc_membros (
  viagem_id  text not null references public.rc_viagens(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  papel      text not null default 'membro' check (papel in ('dono', 'membro')),
  pessoa_id  text,
  entrou_em  timestamptz not null default now(),
  primary key (viagem_id, user_id)
);
create index if not exists rc_membros_user on public.rc_membros(user_id);

create table if not exists public.rc_dados (
  viagem_id   text not null references public.rc_viagens(id) on delete cascade,
  col         text not null check (col in ('viagem', 'hospedagem', 'despesas', 'pagamentos', 'mercado', 'perfis')),
  id          text not null check (length(id) between 1 and 64),
  data        jsonb not null,
  mudou_em    timestamptz not null default now(),
  mudou_por   uuid,
  primary key (viagem_id, col, id)
);

-- Códigos errados digitados, para travar tentativas em massa.
create table if not exists public.rc_tentativas (
  user_id  uuid not null,
  em       timestamptz not null default now()
);
create index if not exists rc_tentativas_user on public.rc_tentativas(user_id, em);

alter table public.rc_viagens    enable row level security;
alter table public.rc_membros    enable row level security;
alter table public.rc_dados      enable row level security;
alter table public.rc_tentativas enable row level security;

/* ---------- funções ---------- */
-- Remove as funções rachou_* anteriores (inclusive as da v1, com chave de dono),
-- para recriar só as desta versão. Os dados das tabelas não são tocados.
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname like 'rachou\_%'
  loop
    execute 'drop function ' || f.sig || ' cascade';
  end loop;
end $$;

-- Código de convite: 10 caracteres sem letras/números que se confundem (0/O, 1/I/L).
create function public.rachou_novo_codigo() returns text
language plpgsql volatile set search_path = public, extensions as $$
declare
  alfabeto constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  b bytea; c text;
begin
  loop
    b := extensions.gen_random_bytes(10);
    c := '';
    for i in 0..9 loop
      c := c || substr(alfabeto, 1 + (get_byte(b, i) % length(alfabeto)), 1);
    end loop;
    exit when not exists (select 1 from rc_viagens v where v.codigo = c);
  end loop;
  return c;
end $$;

create function public.rachou_membro(p_trip text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from rc_membros m where m.viagem_id = p_trip and m.user_id = auth.uid());
$$;

create function public.rachou_dono(p_trip text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from rc_membros m where m.viagem_id = p_trip and m.user_id = auth.uid() and m.papel = 'dono');
$$;

-- Viagens da conta logada, com um resumo para a tela "Minhas viagens".
create function public.rachou_minhas_viagens()
returns table (trip_id text, codigo text, papel text, pessoa_id text, mudou_em timestamptz,
               viagem jsonb, hospedagem jsonb, membros int, gasto bigint, despesas int)
language sql stable security definer set search_path = public as $$
  select v.id, v.codigo, m.papel, m.pessoa_id, v.mudou_em,
    (select d.data from rc_dados d where d.viagem_id = v.id and d.col = 'viagem' and d.id = 'atual'),
    (select d.data from rc_dados d where d.viagem_id = v.id and d.col = 'hospedagem' and d.id = 'atual'),
    (select count(*)::int from rc_membros x where x.viagem_id = v.id),
    (select coalesce(sum(case when jsonb_typeof(d.data->'total') = 'number' then (d.data->>'total')::numeric else 0 end), 0)::bigint
       from rc_dados d where d.viagem_id = v.id and d.col = 'despesas'),
    (select count(*)::int from rc_dados d where d.viagem_id = v.id and d.col = 'despesas')
  from rc_membros m join rc_viagens v on v.id = m.viagem_id
  where m.user_id = auth.uid()
  order by v.mudou_em desc;
$$;

-- Cria uma viagem; quem cria vira dono e membro. p_pessoa é o id da pessoa que
-- representa quem criou dentro de p_data.people.
create function public.rachou_criar_viagem(p_data jsonb, p_pessoa text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_id text; v_codigo text;
begin
  if auth.uid() is null then raise exception 'login necessario' using errcode = '28000'; end if;
  if jsonb_typeof(p_data) is distinct from 'object' or length(p_data::text) > 100000 then
    raise exception 'dados invalidos' using errcode = '22023';
  end if;
  if (select count(*) from rc_viagens v where v.criada_por = auth.uid() and v.criada_em > now() - interval '1 day') >= 30 then
    raise exception 'limite diario' using errcode = '54000';
  end if;
  v_id := encode(extensions.gen_random_bytes(16), 'hex');
  v_codigo := rachou_novo_codigo();
  insert into rc_viagens (id, codigo, criada_por) values (v_id, v_codigo, auth.uid());
  insert into rc_membros (viagem_id, user_id, papel, pessoa_id) values (v_id, auth.uid(), 'dono', nullif(p_pessoa, ''));
  insert into rc_dados (viagem_id, col, id, data, mudou_por) values (v_id, 'viagem', 'atual', p_data, auth.uid());
  return jsonb_build_object('trip_id', v_id, 'codigo', v_codigo);
end $$;

-- Entra numa viagem pelo código. Devolve o id da viagem, null se o código não
-- existe, ou 'bloqueado' depois de 20 códigos errados em 15 minutos.
create function public.rachou_entrar(p_codigo text) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_codigo text := upper(regexp_replace(coalesce(p_codigo, ''), '[^A-Za-z0-9]', '', 'g'));
  v_id text;
begin
  if auth.uid() is null then raise exception 'login necessario' using errcode = '28000'; end if;
  delete from rc_tentativas t where t.em < now() - interval '1 day';
  if (select count(*) from rc_tentativas t where t.user_id = auth.uid() and t.em > now() - interval '15 minutes') >= 20 then
    return 'bloqueado';
  end if;
  select v.id into v_id from rc_viagens v where v.codigo = v_codigo;
  if v_id is null then
    insert into rc_tentativas (user_id) values (auth.uid());
    return null;
  end if;
  insert into rc_membros (viagem_id, user_id) values (v_id, auth.uid()) on conflict do nothing;
  return v_id;
end $$;

-- Membros da viagem: qual pessoa cada conta é (para ninguém escolher a mesma).
create function public.rachou_membros(p_trip text)
returns table (pessoa_id text, papel text, eu boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not rachou_membro(p_trip) then raise exception 'sem acesso' using errcode = '42501'; end if;
  return query select m.pessoa_id, m.papel, m.user_id = auth.uid()
    from rc_membros m where m.viagem_id = p_trip order by m.entrou_em;
end $$;

-- Diz qual pessoa da viagem a conta logada é. Recusa se outra conta já é essa pessoa.
create function public.rachou_sou(p_trip text, p_pessoa text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not rachou_membro(p_trip) then return false; end if;
  if nullif(p_pessoa, '') is not null and exists (
    select 1 from rc_membros m where m.viagem_id = p_trip and m.pessoa_id = p_pessoa and m.user_id <> auth.uid()
  ) then return false; end if;
  update rc_membros m set pessoa_id = nullif(p_pessoa, '') where m.viagem_id = p_trip and m.user_id = auth.uid();
  return true;
end $$;

create function public.rachou_list(p_trip text)
returns table (col text, id text, data jsonb)
language plpgsql stable security definer set search_path = public as $$
begin
  if not rachou_membro(p_trip) then raise exception 'sem acesso' using errcode = '42501'; end if;
  return query select d.col, d.id, d.data from rc_dados d where d.viagem_id = p_trip;
end $$;

-- A conta logada é esta pessoa da viagem? Só ela muda o próprio perfil (onde fica a chave Pix).
create function public.rachou_sou_eu(p_trip text, p_pessoa text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from rc_membros m where m.viagem_id = p_trip and m.user_id = auth.uid() and m.pessoa_id = p_pessoa);
$$;

-- Grava um documento. Devolve false se a conta não é membro da viagem.
create function public.rachou_put(p_trip text, p_col text, p_id text, p_data jsonb) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not rachou_membro(p_trip) then return false; end if;
  if p_col = 'perfis' and not rachou_sou_eu(p_trip, p_id) then
    raise exception 'perfil de outra pessoa' using errcode = '42501';
  end if;
  if jsonb_typeof(p_data) is distinct from 'object' or length(p_data::text) > 200000 then
    raise exception 'dados invalidos' using errcode = '22023';
  end if;
  insert into rc_dados as d (viagem_id, col, id, data, mudou_em, mudou_por)
  values (p_trip, p_col, p_id, p_data, now(), auth.uid())
  on conflict (viagem_id, col, id) do update set data = excluded.data, mudou_em = now(), mudou_por = auth.uid();
  update rc_viagens v set mudou_em = now() where v.id = p_trip;
  return true;
end $$;

create function public.rachou_del(p_trip text, p_col text, p_id text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not rachou_membro(p_trip) then return false; end if;
  if p_col = 'perfis' and not rachou_sou_eu(p_trip, p_id) then
    raise exception 'perfil de outra pessoa' using errcode = '42501';
  end if;
  delete from rc_dados d where d.viagem_id = p_trip and d.col = p_col and d.id = p_id;
  update rc_viagens v set mudou_em = now() where v.id = p_trip;
  return true;
end $$;

-- Troca o código de convite (só quem criou). O antigo para de funcionar; quem já entrou continua.
create function public.rachou_trocar_codigo(p_trip text) returns text
language plpgsql security definer set search_path = public as $$
declare v_codigo text;
begin
  if not rachou_dono(p_trip) then return null; end if;
  v_codigo := rachou_novo_codigo();
  update rc_viagens v set codigo = v_codigo where v.id = p_trip;
  return v_codigo;
end $$;

-- Sai da viagem. Se era o último membro, a viagem é apagada; se era o dono, o
-- membro mais antigo vira dono.
create function public.rachou_sair(p_trip text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  delete from rc_membros m where m.viagem_id = p_trip and m.user_id = auth.uid();
  if not found then return false; end if;
  if not exists (select 1 from rc_membros m where m.viagem_id = p_trip) then
    delete from rc_viagens v where v.id = p_trip;
  elsif not exists (select 1 from rc_membros m where m.viagem_id = p_trip and m.papel = 'dono') then
    update rc_membros m set papel = 'dono'
    where m.viagem_id = p_trip and m.user_id = (
      select x.user_id from rc_membros x where x.viagem_id = p_trip order by x.entrou_em limit 1);
  end if;
  return true;
end $$;

-- Apaga a viagem para todo mundo (só o dono).
create function public.rachou_apagar_viagem(p_trip text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not rachou_dono(p_trip) then return false; end if;
  delete from rc_viagens v where v.id = p_trip;
  return true;
end $$;

/* ---------- permissões ---------- */
-- Só contas logadas chamam as funções; visitantes anônimos não.
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname like 'rachou\_%'
  loop
    execute 'revoke all on function ' || f.sig || ' from public, anon';
    execute 'grant execute on function ' || f.sig || ' to authenticated';
  end loop;
end $$;
revoke execute on function public.rachou_novo_codigo() from authenticated;

/* ---------- fotos (Supabase Storage) ---------- */
-- Bucket público para leitura (as fotos abrem por link); só membros da viagem
-- enviam fotos, sempre dentro da pasta com o id da viagem.
insert into storage.buckets (id, name, public) values ('fotos', 'fotos', true)
on conflict (id) do update set public = true;

drop policy if exists "rachou: membros enviam fotos" on storage.objects;
create policy "rachou: membros enviam fotos" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'fotos' and public.rachou_membro((storage.foldername(name))[1]));
