-- Instagram no formulário de entrada. Fica no perfil, visível para os membros:
-- antes de um evento dá para ver quem é a outra pessoa.
alter table public.applications add column if not exists instagram text;
alter table public.profiles add column if not exists instagram text;

-- "@Fulano", "fulano" ou "instagram.com/fulano/?hl=pt" viram "fulano"
create or replace function public.clean_instagram(h text) returns text
language sql immutable as $$
  select lower(regexp_replace(regexp_replace(regexp_replace(trim(coalesce(h, '')),
    '^(https?://)?(www\.)?instagram\.com/', '', 'i'), '^@+', ''), '[/?#].*$', ''))
$$;

drop function if exists public.complete_onboarding(text, int, text, text, text, text, text, text, text, text);

create or replace function public.complete_onboarding(
  p_full_name text, p_age int, p_purpose text, p_business text,
  p_revenue_goal text, p_sacrifice text, p_referral text,
  p_country text default 'BR', p_language text default 'pt', p_timezone text default 'America/Sao_Paulo',
  p_instagram text default null
) returns public.profiles
language plpgsql security definer set search_path = public as $$
declare
  me public.profiles;
  ref public.profiles;
  verdict text;
  ig text := public.clean_instagram(p_instagram);
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if char_length(trim(coalesce(p_full_name, ''))) < 3 then raise exception 'invalid_name'; end if;

  -- trava a linha: duas chamadas simultâneas não podem dar bônus em dobro
  select * into me from profiles where id = auth.uid() for update;
  if me.onboarded then return me; end if;

  verdict := review_application(p_full_name, p_age, p_purpose, p_business, p_sacrifice);
  if verdict is null and ig !~ '^[a-z0-9._]{1,30}$' then verdict := 'instagram'; end if;

  insert into applications (user_id, instagram, age, purpose, business, revenue_goal, sacrifice, consent_at, status, reason, reviewed_at)
  values (auth.uid(), nullif(ig, ''), p_age, left(p_purpose, 2000), left(p_business, 2000), p_revenue_goal, left(p_sacrifice, 2000), now(),
          case when verdict is null then 'approved' else 'rejected' end, verdict, now())
  on conflict (user_id) do update set
    instagram = excluded.instagram, age = excluded.age, purpose = excluded.purpose, business = excluded.business,
    revenue_goal = excluded.revenue_goal, sacrifice = excluded.sacrifice,
    status = excluded.status, reason = excluded.reason, reviewed_at = excluded.reviewed_at;

  update profiles
     set full_name = left(trim(p_full_name), 80),
         country = left(coalesce(nullif(p_country, ''), 'BR'), 2),
         language = case when p_language in ('pt', 'en', 'it', 'fr', 'es') then p_language else 'pt' end,
         timezone = case when exists (select 1 from pg_timezone_names where name = p_timezone) then p_timezone else 'America/Sao_Paulo' end
   where id = auth.uid()
  returning * into me;

  -- recusado: não entra; pode revisar as respostas e tentar de novo
  if verdict is not null then return me; end if;

  if p_referral is not null and p_referral <> '' then
    select * into ref from profiles where referral_code = upper(trim(p_referral)) and id <> auth.uid();
  end if;

  perform public.give_member_number(auth.uid());  -- número definitivo = vaga no squad
  update profiles set onboarded = true, referred_by = ref.id, instagram = nullif(ig, '') where id = auth.uid() returning * into me;

  if ref.id is not null then
    insert into bonus_points (user_id, season_id, points, reason)
    values (ref.id, (select id from active_season()), 50, 'Indicação: ' || me.full_name);
  end if;

  return me;
end $$;

grant execute on function public.complete_onboarding(text, int, text, text, text, text, text, text, text, text, text) to authenticated;

-- O próprio membro troca o @ no perfil (vazio remove)
create or replace function public.set_my_instagram(p_instagram text) returns text
language plpgsql security definer set search_path = public as $$
declare ig text := public.clean_instagram(p_instagram);
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if ig <> '' and ig !~ '^[a-z0-9._]{1,30}$' then raise exception 'invalid_instagram'; end if;
  update profiles set instagram = nullif(ig, '') where id = auth.uid();
  update applications set instagram = nullif(ig, '') where user_id = auth.uid();
  return nullif(ig, '');
end $$;
revoke all on function public.set_my_instagram(text) from public, anon;
grant execute on function public.set_my_instagram(text) to authenticated;
