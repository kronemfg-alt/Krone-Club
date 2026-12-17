-- Análise automática das respostas da entrada.
-- A pessoa só entra se responder as perguntas de verdade. Não precisa faturar
-- nem ter negócio; precisa ter um propósito e responder com seriedade.

alter table public.applications add column if not exists status text not null default 'approved';
alter table public.applications add column if not exists reason text;
alter table public.applications add column if not exists reviewed_at timestamptz;

-- Devolve null se a resposta está ok, ou o motivo da recusa.
create or replace function public.answer_problem(txt text, min_words int) returns text
language plpgsql immutable set search_path = public as $$
declare
  plain text := translate(lower(trim(coalesce(txt, ''))), 'áàâãäéèêëíìîïóòôõöúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn');
  letters text;
  n_letters int;
  n_vowels int;
  w text;
  words int := 0;
begin
  if char_length(plain) < 3 then return 'curta'; end if;
  letters := regexp_replace(plain, '[^a-z]', '', 'g');
  n_letters := char_length(letters);
  if n_letters < char_length(regexp_replace(plain, '\s', '', 'g')) * 0.6 then return 'simbolos'; end if;
  n_vowels := char_length(regexp_replace(letters, '[^aeiouy]', '', 'g'));
  if n_letters = 0 or n_vowels::numeric / n_letters < 0.2 or n_vowels::numeric / n_letters > 0.75 then return 'sem_sentido'; end if;
  if plain ~ '(.)\1{3,}' then return 'repeticao'; end if;
  if plain ~ '(asdf|qwer|wert|sdfg|dfgh|fghj|ghjk|hjkl|zxcv|xcvb|cvbn|vbnm|jkjk|lorem ipsum|blabla|bla bla)' then return 'teclado'; end if;
  if plain ~ '^(teste|test|testando|nada|nenhum|nenhuma|sei la|nao sei|qualquer coisa|qualquer|ok|sim|nao|oi|ola|hello|hi|idk|nothing|none|no|yes|xxx|x)[.!?]*$' then return 'vazia'; end if;
  if plain ~ '(^|[^a-z])(caralho|porra|buceta|viado|puta|putaria|merda|fdp|vtnc|vsf|tnc|fodase|foda-se|piroca|cuzao|arrombado|arrombada|vagabundo|vagabunda|fuck|shit|bitch)([^a-z]|$)' then return 'ofensiva'; end if;
  for w in select unnest(regexp_split_to_array(plain, '[^a-z]+')) loop
    if char_length(w) > 25 then return 'sem_sentido'; end if;
    if char_length(w) >= 2 and w ~ '[aeiouy]' then words := words + 1; end if;
  end loop;
  if words < min_words then return 'curta'; end if;
  return null;
end $$;

create or replace function public.review_application(p_name text, p_age int, p_purpose text, p_business text, p_sacrifice text) returns text
language plpgsql immutable set search_path = public as $$
declare
  r text;
  norm text := translate(lower(trim(coalesce(p_name, ''))), 'áàâãäéèêëíìîïóòôõöúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn');
begin
  if norm !~ '^[a-z][a-z .''-]*[a-z]$' or norm !~ '[aeiouy]' or norm ~ '(.)\1{2,}' then return 'nome'; end if;
  if p_age is null or p_age < 13 or p_age > 90 then return 'idade'; end if;
  r := answer_problem(p_purpose, 3); if r is not null then return 'proposito:' || r; end if;
  r := answer_problem(p_business, 2); if r is not null then return 'negocio:' || r; end if;
  r := answer_problem(p_sacrifice, 1); if r is not null then return 'abre_mao:' || r; end if;
  if lower(trim(p_purpose)) = lower(trim(p_business)) or lower(trim(p_purpose)) = lower(trim(p_sacrifice)) or lower(trim(p_business)) = lower(trim(p_sacrifice)) then
    return 'respostas_iguais';
  end if;
  return null;
end $$;

create or replace function public.complete_onboarding(
  p_full_name text, p_age int, p_purpose text, p_business text,
  p_revenue_goal text, p_sacrifice text, p_referral text,
  p_country text default 'BR', p_language text default 'pt', p_timezone text default 'America/Sao_Paulo'
) returns public.profiles
language plpgsql security definer set search_path = public as $$
declare
  me public.profiles;
  ref public.profiles;
  verdict text;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if char_length(trim(coalesce(p_full_name, ''))) < 3 then raise exception 'invalid_name'; end if;

  -- trava a linha: duas chamadas simultâneas não podem dar bônus em dobro
  select * into me from profiles where id = auth.uid() for update;
  if me.onboarded then return me; end if;

  verdict := review_application(p_full_name, p_age, p_purpose, p_business, p_sacrifice);

  insert into applications (user_id, age, purpose, business, revenue_goal, sacrifice, consent_at, status, reason, reviewed_at)
  values (auth.uid(), p_age, left(p_purpose, 2000), left(p_business, 2000), p_revenue_goal, left(p_sacrifice, 2000), now(),
          case when verdict is null then 'approved' else 'rejected' end, verdict, now())
  on conflict (user_id) do update set
    age = excluded.age, purpose = excluded.purpose, business = excluded.business, revenue_goal = excluded.revenue_goal,
    sacrifice = excluded.sacrifice, status = excluded.status, reason = excluded.reason, reviewed_at = excluded.reviewed_at;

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

  update profiles set onboarded = true, referred_by = ref.id where id = auth.uid() returning * into me;

  if ref.id is not null then
    insert into bonus_points (user_id, season_id, points, reason)
    values (ref.id, (select id from active_season()), 50, 'Indicação: ' || me.full_name);
  end if;

  return me;
end $$;

-- Admin aprova manualmente alguém que a análise recusou
create or replace function public.admin_approve(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  update profiles set onboarded = true where id = p_user;
  update applications set status = 'approved', reason = 'aprovado pelo admin', reviewed_at = now() where user_id = p_user;
end $$;

revoke all on function public.admin_approve(uuid) from public, anon;
grant execute on function public.admin_approve(uuid) to authenticated;
grant execute on function public.complete_onboarding(text, int, text, text, text, text, text, text, text, text) to authenticated;
