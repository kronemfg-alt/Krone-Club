-- Krone Club: schema, regras de acesso (RLS) e funções.
-- Fuso horário de referência para "o dia" do check-in.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Perfis (dados públicos dentro do club)
-- ---------------------------------------------------------------------------
create sequence if not exists public.member_number_seq start 1;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  member_number int not null unique default nextval('public.member_number_seq'),
  full_name text not null default '',
  avatar_url text,
  goals text[] not null default array['Treinar', '2h de deep work', 'Zero álcool'],
  season_goal text not null default '',
  referral_code text not null unique default upper(substr(encode(gen_random_bytes(6), 'hex'), 1, 6)),
  referred_by uuid references public.profiles (id) on delete set null,
  onboarded boolean not null default false,
  goals_set boolean not null default false,
  is_admin boolean not null default false,
  country text not null default 'BR',
  language text not null default 'pt' check (language in ('pt', 'en', 'it', 'fr', 'es')),
  timezone text not null default 'America/Sao_Paulo',
  created_at timestamptz not null default now()
);

-- Respostas da entrada: privadas (só a própria pessoa e os admins leem)
create table public.applications (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  age int,
  purpose text,
  business text,
  revenue_goal text,
  sacrifice text,
  consent_at timestamptz not null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Seasons, check-ins e pontos
-- ---------------------------------------------------------------------------
create table public.seasons (
  id serial primary key,
  name text not null,
  starts_on date not null,
  ends_on date not null,
  prize text not null default '',
  is_active boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index one_active_season on public.seasons (is_active) where is_active;

create table public.checkins (
  id bigserial primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  season_id int not null references public.seasons (id) on delete cascade,
  day date not null,
  goals_done boolean[] not null default array[false, false, false],
  photo_url text,
  points int not null default 0,
  is_joker boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, day)
);
create index on public.checkins (season_id, user_id);

-- Pontos extras (indicação, bônus de squad, etc.)
create table public.bonus_points (
  id bigserial primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  season_id int references public.seasons (id) on delete cascade,
  points int not null,
  reason text not null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Salas (posts) e eventos
-- ---------------------------------------------------------------------------
create table public.posts (
  id bigserial primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  room text not null check (room in ('IA', 'DINHEIRO', 'CORPO', 'MINDSET', 'WINS')),
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index on public.posts (room, created_at desc);

create table public.post_likes (
  post_id bigint references public.posts (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete cascade,
  primary key (post_id, user_id)
);

create table public.comments (
  id bigserial primary key,
  post_id bigint not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);

create table public.events (
  id bigserial primary key,
  host_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('TREINO', 'JANTAR', 'ENCONTRO', 'VIAGEM')),
  title text not null check (char_length(title) between 3 and 80),
  starts_at timestamptz not null,
  place text not null check (char_length(place) between 2 and 120),
  description text not null default '',
  sponsored boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.event_rsvps (
  event_id bigint references public.events (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.today_br() returns date
language sql stable as $$ select (now() at time zone 'America/Sao_Paulo')::date $$;

-- "Hoje" no fuso horário de quem está fazendo o check-in
create or replace function public.today_for(uid uuid) returns date
language sql stable security definer set search_path = public as $$
  select (now() at time zone coalesce((select timezone from profiles where id = uid), 'America/Sao_Paulo'))::date
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.active_season() returns public.seasons
language sql stable as $$ select * from public.seasons where is_active limit 1 $$;

-- Dias seguidos com check-in (ou coringa) terminando hoje ou ontem.
create or replace function public.streak_of(uid uuid) returns int
language plpgsql stable security definer set search_path = public as $$
declare
  d date := public.today_for(uid);
  n int := 0;
begin
  if not exists (select 1 from checkins where user_id = uid and day = d) then
    d := d - 1;
  end if;
  while exists (select 1 from checkins where user_id = uid and day = d) loop
    n := n + 1;
    d := d - 1;
  end loop;
  return n;
end $$;

-- Novo usuário => perfil. O primeiro cadastro vira admin.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, is_admin)
  values (new.id, not exists (select 1 from public.profiles where is_admin));
  return new;
end $$;

create trigger on_auth_user_created
after insert on auth.users for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Funções chamadas pelo app (regras de negócio no servidor)
-- ---------------------------------------------------------------------------
create or replace function public.complete_onboarding(
  p_full_name text, p_age int, p_purpose text, p_business text,
  p_revenue_goal text, p_sacrifice text, p_referral text,
  p_country text default 'BR', p_language text default 'pt', p_timezone text default 'America/Sao_Paulo'
) returns public.profiles
language plpgsql security definer set search_path = public as $$
declare
  me public.profiles;
  ref public.profiles;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if char_length(trim(coalesce(p_full_name, ''))) < 3 then raise exception 'invalid_name'; end if;

  -- trava a linha: duas chamadas simultâneas não podem dar bônus em dobro
  select * into me from profiles where id = auth.uid() for update;
  if me.onboarded then return me; end if;

  insert into applications (user_id, age, purpose, business, revenue_goal, sacrifice, consent_at)
  values (auth.uid(), p_age, left(p_purpose, 2000), left(p_business, 2000), p_revenue_goal, left(p_sacrifice, 2000), now())
  on conflict (user_id) do nothing;

  if p_referral is not null and p_referral <> '' then
    select * into ref from profiles where referral_code = upper(trim(p_referral)) and id <> auth.uid();
  end if;

  update profiles
     set full_name = left(trim(p_full_name), 80),
         onboarded = true,
         country = left(coalesce(nullif(p_country, ''), 'BR'), 2),
         language = case when p_language in ('pt', 'en', 'it', 'fr', 'es') then p_language else 'pt' end,
         timezone = case when exists (select 1 from pg_timezone_names where name = p_timezone) then p_timezone else 'America/Sao_Paulo' end,
         referred_by = ref.id
   where id = auth.uid()
  returning * into me;

  if ref.id is not null then
    insert into bonus_points (user_id, season_id, points, reason)
    values (ref.id, (select id from active_season()), 50, 'Indicação: ' || me.full_name);
  end if;

  return me;
end $$;

create or replace function public.update_profile(
  p_full_name text, p_avatar_url text, p_goals text[], p_season_goal text,
  p_language text default null, p_country text default null, p_timezone text default null
) returns public.profiles
language plpgsql security definer set search_path = public as $$
declare me public.profiles;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if p_goals is not null and (array_length(p_goals, 1) <> 3 or exists (select 1 from unnest(p_goals) g where char_length(trim(g)) = 0)) then
    raise exception 'need_three_goals';
  end if;
  update profiles set
    full_name = coalesce(nullif(left(trim(p_full_name), 80), ''), full_name),
    avatar_url = coalesce(p_avatar_url, avatar_url),
    goals = coalesce((select array_agg(left(trim(g), 60)) from unnest(p_goals) g), goals),
    goals_set = goals_set or p_goals is not null,
    season_goal = coalesce(left(trim(p_season_goal), 120), season_goal),
    language = case when p_language in ('pt', 'en', 'it', 'fr', 'es') then p_language else language end,
    country = coalesce(left(nullif(p_country, ''), 2), country),
    timezone = case when exists (select 1 from pg_timezone_names where name = p_timezone) then p_timezone else timezone end
  where id = auth.uid()
  returning * into me;
  return me;
end $$;

-- Check-in do dia: pontos calculados aqui, nunca no celular.
-- 10 pts por meta + 10 pela prova (foto) + 20 se bater as 3. Multiplicador: +0,1 a cada 7 dias de streak (máx. 1,5).
create or replace function public.do_checkin(p_goals_done boolean[], p_photo_url text) returns json
language plpgsql security definer set search_path = public as $$
declare
  s public.seasons := public.active_season();
  d date := public.today_for(auth.uid());
  done int;
  streak int;
  mult numeric;
  pts int;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if s.id is null or d < s.starts_on or d > s.ends_on then raise exception 'no_active_season'; end if;
  if p_photo_url is null or p_photo_url = '' then raise exception 'photo_required'; end if;
  if array_length(p_goals_done, 1) <> 3 then raise exception 'invalid_goals'; end if;
  if exists (select 1 from checkins where user_id = auth.uid() and day = d) then raise exception 'already_checked_in'; end if;

  select count(*) into done from unnest(p_goals_done) x where x;
  if done = 0 then raise exception 'no_goals_done'; end if;

  streak := public.streak_of(auth.uid()) + 1;
  mult := least(1 + floor(streak / 7.0) * 0.1, 1.5);
  pts := round((done * 10 + 10 + case when done = 3 then 20 else 0 end) * mult);

  insert into checkins (user_id, season_id, day, goals_done, photo_url, points)
  values (auth.uid(), s.id, d, p_goals_done, p_photo_url, pts);

  return json_build_object('points', pts, 'streak', streak, 'multiplier', mult);
end $$;

-- Coringa: salva o streak cobrindo ontem. 1 por mês. Vale 0 pontos.
create or replace function public.use_joker() returns json
language plpgsql security definer set search_path = public as $$
declare
  s public.seasons := public.active_season();
  y date := public.today_for(auth.uid()) - 1;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if s.id is null or y < s.starts_on then raise exception 'no_active_season'; end if;
  if exists (select 1 from checkins where user_id = auth.uid() and day = y) then raise exception 'not_needed'; end if;
  if not exists (select 1 from checkins where user_id = auth.uid() and day = y - 1) then raise exception 'no_streak_to_save'; end if;
  if exists (select 1 from checkins where user_id = auth.uid() and is_joker
             and date_trunc('month', day) = date_trunc('month', public.today_for(auth.uid()))) then
    raise exception 'joker_used_this_month';
  end if;
  insert into checkins (user_id, season_id, day, goals_done, points, is_joker)
  values (auth.uid(), s.id, y, array[false, false, false], 0, true);
  return json_build_object('ok', true);
end $$;

-- Ranking da season ativa
create or replace function public.leaderboard() returns table (
  user_id uuid, full_name text, avatar_url text, member_number int, points bigint, streak int, rank bigint
)
language sql stable security definer set search_path = public as $$
  with s as (select id from public.active_season()),
  pts as (
    select p.id, p.full_name, p.avatar_url, p.member_number,
      coalesce((select sum(c.points) from checkins c, s where c.user_id = p.id and c.season_id = s.id), 0)
      + coalesce((select sum(b.points) from bonus_points b, s where b.user_id = p.id and b.season_id = s.id), 0) as points
    from profiles p where p.onboarded
  )
  select id, full_name, avatar_url, member_number, points::bigint, public.streak_of(id),
         rank() over (order by points desc, member_number asc)
  from pts order by points desc, member_number asc
$$;

-- Squad = grupos de 5 por ordem de entrada
create or replace function public.squad_of(n int) returns int
language sql immutable as $$ select ((n - 1) / 5) + 1 $$;

create or replace function public.my_squad() returns table (
  user_id uuid, full_name text, avatar_url text, member_number int, squad int,
  checked_today boolean, goals_today int, photo_today text, streak int, week_rate int
)
language sql stable security definer set search_path = public as $$
  with me as (select public.squad_of(member_number) sq from profiles where id = auth.uid()),
  wk as (select generate_series(public.today_for(auth.uid()) - 6, public.today_for(auth.uid()), '1 day')::date d)
  select p.id, p.full_name, p.avatar_url, p.member_number, me.sq,
    c.id is not null,
    coalesce((select count(*) from unnest(c.goals_done) x where x), 0)::int,
    c.photo_url,
    public.streak_of(p.id),
    (select round(100.0 * count(*) / 7) from checkins c2 where c2.user_id = p.id and c2.day in (select d from wk) and not c2.is_joker)::int
  from profiles p
  cross join me
  left join checkins c on c.user_id = p.id and c.day = public.today_for(p.id)
  where p.onboarded and public.squad_of(p.member_number) = me.sq
  order by p.member_number
$$;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.applications enable row level security;
alter table public.seasons enable row level security;
alter table public.checkins enable row level security;
alter table public.bonus_points enable row level security;
alter table public.posts enable row level security;
alter table public.post_likes enable row level security;
alter table public.comments enable row level security;
alter table public.events enable row level security;
alter table public.event_rsvps enable row level security;

-- Perfis: membros leem; escrita só pelas funções (ou admin)
create policy "members read profiles" on public.profiles for select to authenticated using (true);
create policy "admin updates profiles" on public.profiles for update to authenticated using (public.is_admin());

create policy "own or admin read application" on public.applications for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

create policy "members read seasons" on public.seasons for select to authenticated using (true);
create policy "admin manages seasons" on public.seasons for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "members read checkins" on public.checkins for select to authenticated using (true);
create policy "admin deletes checkins" on public.checkins for delete to authenticated using (public.is_admin());

create policy "own or admin read bonus" on public.bonus_points for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "admin manages bonus" on public.bonus_points for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "members read posts" on public.posts for select to authenticated using (true);
create policy "onboarded write posts" on public.posts for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from profiles where id = auth.uid() and onboarded));
create policy "own or admin delete posts" on public.posts for delete to authenticated using (user_id = auth.uid() or public.is_admin());

create policy "members read likes" on public.post_likes for select to authenticated using (true);
create policy "own like" on public.post_likes for insert to authenticated with check (user_id = auth.uid());
create policy "own unlike" on public.post_likes for delete to authenticated using (user_id = auth.uid());

create policy "members read comments" on public.comments for select to authenticated using (true);
create policy "onboarded write comments" on public.comments for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from profiles where id = auth.uid() and onboarded));
create policy "own or admin delete comments" on public.comments for delete to authenticated using (user_id = auth.uid() or public.is_admin());

create policy "members read events" on public.events for select to authenticated using (true);
create policy "onboarded create events" on public.events for insert to authenticated
  with check (host_id = auth.uid() and sponsored = false and exists (select 1 from profiles where id = auth.uid() and onboarded));
create policy "host or admin update events" on public.events for update to authenticated
  using (host_id = auth.uid() or public.is_admin())
  with check (public.is_admin() or sponsored = (select e.sponsored from public.events e where e.id = events.id));
create policy "host or admin delete events" on public.events for delete to authenticated using (host_id = auth.uid() or public.is_admin());

create policy "members read rsvps" on public.event_rsvps for select to authenticated using (true);
create policy "own rsvp" on public.event_rsvps for insert to authenticated with check (user_id = auth.uid());
create policy "own unrsvp" on public.event_rsvps for delete to authenticated using (user_id = auth.uid());

-- Funções: só para usuários logados
revoke execute on function public.complete_onboarding, public.update_profile, public.do_checkin, public.use_joker,
  public.leaderboard, public.my_squad, public.streak_of from anon, public;
grant execute on function public.complete_onboarding, public.update_profile, public.do_checkin, public.use_joker,
  public.leaderboard, public.my_squad, public.streak_of to authenticated;

-- ---------------------------------------------------------------------------
-- Storage: fotos de check-in e avatares (pasta = id do usuário)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('checkins', 'checkins', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
       ('avatars', 'avatars', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "own uploads" on storage.objects for insert to authenticated
  with check (bucket_id in ('checkins', 'avatars') and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own overwrite" on storage.objects for update to authenticated
  using (bucket_id in ('checkins', 'avatars') and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own or admin delete files" on storage.objects for delete to authenticated
  using (bucket_id in ('checkins', 'avatars') and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- ---------------------------------------------------------------------------
-- Season 01: começa hoje, 90 dias. Ajuste as datas no painel admin.
-- ---------------------------------------------------------------------------
insert into public.seasons (name, starts_on, ends_on, prize, is_active)
values ('Season 01', public.today_br(), public.today_br() + 89, 'R$2.000 em Krone', true);

-- LGPD: a própria pessoa exclui a conta e todos os dados dela.
create or replace function public.delete_me() returns void
language plpgsql security definer set search_path = public, auth, storage as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke execute on function public.delete_me from anon, public;
grant execute on function public.delete_me to authenticated;

-- ---------------------------------------------------------------------------
-- Permissões das tabelas para quem está logado.
-- Projetos Supabase criados depois de 30/05/2026 não liberam as tabelas sozinhos.
-- Quem pode ver ou mudar cada linha continua definido pelas regras (RLS) acima.
-- ---------------------------------------------------------------------------
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
