-- CoachBuddy: multe di squadra e regolamento privato.
-- Le multe le danno responsabile assenze e admin (con la sezione Presenze aperta),
-- per un'assenza o per altro (es. ritardo). Il giocatore vede le sue e segna "pagata";
-- tesoriere, responsabile e admin vedono lo storico di tutti. I coach no.

create table public.fines (
  id uuid primary key default gen_random_uuid(),
  player_id text not null,
  day date not null,
  amount numeric(8,2) not null check (amount > 0 and amount <= 1000),
  reason text check (char_length(reason) <= 200),
  paid boolean not null default false,
  paid_at timestamptz,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.fines is 'Multe di squadra in euro, con causale e stato di pagamento.';
create index fines_player_idx on public.fines (player_id);
create index fines_day_idx on public.fines (day);

-- ruolo sulle multe, senza contare la password della sezione
create function public.cb_fines_role()
returns text language sql stable security definer set search_path = '' as $$
  select case
    when public.cb_is_admin() or public.cb_has_flag('absences') then 'write'
    when public.cb_has_flag('treasurer') then 'read'
    else null end
$$;

create function public.cb_fines_reader()
returns boolean language sql stable security definer set search_path = '' as $$
  select public.cb_fines_role() is not null and public.cb_presence_unlocked()
$$;

create function public.cb_fines_writer()
returns boolean language sql stable security definer set search_path = '' as $$
  select public.cb_fines_role() = 'write' and public.cb_presence_unlocked()
$$;

-- il giocatore può cambiare solo lo stato di pagamento delle proprie multe
create function public.cb_fines_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if not public.cb_fines_writer() then
    new.id := old.id; new.player_id := old.player_id; new.day := old.day;
    new.amount := old.amount; new.reason := old.reason;
    new.created_by := old.created_by; new.created_at := old.created_at;
  end if;
  if new.paid is distinct from old.paid then
    new.paid_at := case when new.paid then now() else null end;
  else
    new.paid_at := old.paid_at;
  end if;
  new.updated_at := now();
  return new;
end;
$$;
create trigger fines_guard before update on public.fines
  for each row execute function public.cb_fines_guard();

alter table public.fines enable row level security;
revoke all on public.fines from anon;
grant select, insert, update, delete on public.fines to authenticated;

create policy "multe: le proprie, o tutte per chi gestisce" on public.fines
  for select to authenticated using (
    player_id = (select public.cb_player_id()) or (select public.cb_fines_reader())
  );
create policy "multe: le dà il responsabile" on public.fines
  for insert to authenticated with check ((select public.cb_fines_writer()));
create policy "multe: pagamento dal giocatore, il resto dal responsabile" on public.fines
  for update to authenticated
  using ((select public.cb_fines_writer()) or player_id = (select public.cb_player_id()))
  with check ((select public.cb_fines_writer()) or player_id = (select public.cb_player_id()));
create policy "multe: le cancella il responsabile" on public.fines
  for delete to authenticated using ((select public.cb_fines_writer()));

-- se una persona viene tolta dalla squadra, spariscono anche le sue multe
create or replace function public.cb_cleanup_player()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.collection = 'players' then
    delete from public.members where player_id = old.id;
    delete from public.invites where player_id = old.id;
    delete from public.attendance where player_id = old.id;
    delete from public.fines where player_id = old.id;
    delete from public.app_admins where player_id = old.id;
  end if;
  return old;
end;
$$;

revoke execute on function public.cb_fines_role(), public.cb_fines_reader(), public.cb_fines_writer(),
  public.cb_fines_guard() from public, anon;
grant execute on function public.cb_fines_role(), public.cb_fines_reader(), public.cb_fines_writer() to authenticated;

alter publication supabase_realtime add table public.fines;

-- ---------- regolamento: immagini in uno spazio privato ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('regolamento', 'regolamento', false, 5242880, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

create policy "regolamento: lo legge chi è entrato" on storage.objects
  for select to authenticated using (bucket_id = 'regolamento' and (select public.cb_player_id()) is not null);
create policy "regolamento: lo carica l'admin" on storage.objects
  for insert to authenticated with check (bucket_id = 'regolamento' and (select public.cb_is_admin()));
create policy "regolamento: lo aggiorna l'admin" on storage.objects
  for update to authenticated using (bucket_id = 'regolamento' and (select public.cb_is_admin()))
  with check (bucket_id = 'regolamento' and (select public.cb_is_admin()));
