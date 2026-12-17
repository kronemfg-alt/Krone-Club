-- Squads de 5 por ordem de entrada, sem buracos.
-- O número de membro (que define o squad) só é dado quando a pessoa é APROVADA.
-- Quem ainda não entrou (ou foi recusado) fica com um número provisório alto.
create sequence if not exists public.pending_number_seq start 1;
alter table public.profiles alter column member_number set default (1000000 + nextval('public.pending_number_seq'))::int;

-- quem ainda não entrou libera o número
update public.profiles set member_number = (1000000 + nextval('public.pending_number_seq'))::int
 where not onboarded and member_number < 1000000;

-- o próximo aprovado continua de onde o último membro parou
select setval('public.member_number_seq',
  coalesce((select max(member_number) from public.profiles where onboarded and member_number < 1000000), 0) + 1, false);

-- dá o número definitivo na aprovação (chamado pela entrada e pelo admin)
create or replace function public.give_member_number(p_user uuid) returns void
language sql security definer set search_path = public as $$
  update profiles set member_number = nextval('public.member_number_seq')::int
   where id = p_user and member_number >= 1000000;
$$;
revoke all on function public.give_member_number(uuid) from public, anon, authenticated;

create or replace function public.admin_approve(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  perform public.give_member_number(p_user);
  update profiles set onboarded = true where id = p_user;
  update applications set status = 'approved', reason = 'aprovado pelo admin', reviewed_at = now() where user_id = p_user;
end $$;
