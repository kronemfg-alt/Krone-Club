-- Eventos só aparecem para todos depois que um admin aprova.
-- Quem criou e os admins veem o evento pendente.
do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'events' and column_name = 'approved') then
    alter table public.events add column approved boolean not null default false;
    update public.events set approved = true; -- eventos que já existiam continuam no ar
  end if;
end $$;

drop policy if exists "members read events" on public.events;
create policy "members read events" on public.events for select to authenticated
  using (approved or host_id = auth.uid() or public.is_admin());

drop policy if exists "onboarded create events" on public.events;
create policy "onboarded create events" on public.events for insert to authenticated
  with check (host_id = auth.uid() and sponsored = false and (approved = false or public.is_admin())
    and exists (select 1 from profiles where id = auth.uid() and onboarded));

drop policy if exists "host or admin update events" on public.events;
create policy "host or admin update events" on public.events for update to authenticated
  using (host_id = auth.uid() or public.is_admin())
  with check (public.is_admin() or (
    sponsored = (select e.sponsored from public.events e where e.id = events.id)
    and approved = (select e.approved from public.events e where e.id = events.id)));

drop policy if exists "own rsvp" on public.event_rsvps;
create policy "own rsvp" on public.event_rsvps for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from public.events e where e.id = event_id and e.approved));
