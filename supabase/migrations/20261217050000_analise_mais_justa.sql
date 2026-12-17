-- Análise mais justa: só barra o que claramente não é resposta.
-- Propósito pode ser curto ("Liberdade financeira"), pontuação repetida ("...." "!!!!")
-- e números ("15.000/mês", "2020") não reprovam mais. "Nenhum" vale como resposta de negócio.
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
  if char_length(plain) < 2 then return 'curta'; end if;
  letters := regexp_replace(plain, '[^a-z]', '', 'g');
  n_letters := char_length(letters);
  if n_letters < char_length(regexp_replace(plain, '\s', '', 'g')) * 0.35 then return 'simbolos'; end if;
  n_vowels := char_length(regexp_replace(letters, '[^aeiouy]', '', 'g'));
  if n_letters = 0 then return 'sem_sentido'; end if;
  if n_letters >= 10 and (n_vowels::numeric / n_letters < 0.2 or n_vowels::numeric / n_letters > 0.75) then return 'sem_sentido'; end if;
  if plain ~ '([a-z])\1{3,}' then return 'repeticao'; end if;   -- kkkk, aaaa (pontuação repetida pode)
  if plain ~ '(asdf|qwer|sdfg|dfgh|fghj|ghjk|hjkl|zxcv|xcvb|cvbn|vbnm|jkjk|lorem ipsum|blabla|bla bla)' then return 'teclado'; end if;
  if plain ~ '^(teste|test|testando|sei la|nao sei|qualquer coisa|qualquer|ok|sim|oi|ola|hello|hi|idk|xxx|x|\?+)[.!? ]*$' then return 'vazia'; end if;
  if plain ~ '(^|[^a-z])(caralho|buceta|viado|puta|putaria|merda|fdp|vtnc|vsf|tnc|fodase|foda-se|piroca|cuzao|arrombado|arrombada|vagabundo|vagabunda|fuck|shit|bitch)([^a-z]|$)' then return 'ofensiva'; end if;
  for w in select unnest(regexp_split_to_array(plain, '[^a-z]+')) loop
    if char_length(w) > 30 then return 'sem_sentido'; end if;
    if char_length(w) >= 2 or w in ('a', 'e', 'o') then words := words + 1; end if;
  end loop;
  if words < min_words then return 'curta'; end if;
  return null;
end $$;

create or replace function public.review_application(p_name text, p_age int, p_purpose text, p_business text, p_sacrifice text) returns text
language plpgsql immutable set search_path = public as $$
declare
  r text;
  norm text := translate(lower(trim(coalesce(p_name, ''))), 'áàâãäéèêëíìîïóòôõöúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn');
  biz text := translate(lower(trim(coalesce(p_business, ''))), 'áàâãäéèêëíìîïóòôõöúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn');
begin
  if norm !~ '^[a-z][a-z .''-]*[a-z]$' or norm !~ '[aeiouy]' or norm ~ '([a-z])\1{2,}' then return 'nome'; end if;
  if p_age is null or p_age < 13 or p_age > 90 then return 'idade'; end if;
  -- propósito: pelo menos 2 palavras, de verdade
  r := answer_problem(p_purpose, 2); if r is not null then return 'proposito:' || r; end if;
  -- negócio: não ter negócio também é resposta
  if biz !~ '^(nenhum|nenhuma|nada|nao|nao tenho|ainda nao|ainda nao tenho|nenhum ainda|nada ainda|none|nothing|no)[.!? ]*$' then
    r := answer_problem(p_business, 1); if r is not null then return 'negocio:' || r; end if;
  end if;
  r := answer_problem(p_sacrifice, 1); if r is not null then return 'abre_mao:' || r; end if;
  if lower(trim(p_purpose)) = lower(trim(p_sacrifice)) or (char_length(trim(p_business)) > 8 and lower(trim(p_purpose)) = lower(trim(p_business))) then
    return 'respostas_iguais';
  end if;
  return null;
end $$;
