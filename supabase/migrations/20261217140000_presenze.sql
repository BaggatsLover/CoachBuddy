-- CoachBuddy: presenze agli allenamenti.
-- Regola: ogni allenamento (martedì e venerdì, salvo eccezioni) conta come presenza,
-- tranne quando c'è un'assenza segnalata dal giocatore o corretta dal responsabile.
-- La sezione Presenze la vedono coach, responsabile assenze, tesoriere e admin,
-- dopo aver inserito la password della sezione; scrivono solo responsabile e admin.
-- La password NON è in questo file: nel database se ne salva solo l'impronta
-- (tabella app_secrets, riga 'presenze'), inserita a parte.

-- ---------- admin dell'app ----------
create table public.app_admins (
  player_id text primary key,
  created_at timestamptz not null default now()
);
alter table public.app_admins enable row level security;
revoke all on public.app_admins from anon, authenticated;

create function public.cb_is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.members m join public.app_admins a on a.player_id = m.player_id
    where m.user_id = auth.uid()
  )
$$;

-- ruoli facoltativi nella scheda: data.absences (responsabile assenze), data.treasurer (tesoriere)
create function public.cb_has_flag(p_flag text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.members m
    join public.docs d on d.collection = 'players' and d.id = m.player_id
    where m.user_id = auth.uid() and d.data -> p_flag = 'true'::jsonb
  )
$$;

-- solo l'admin assegna o toglie i ruoli facoltativi
create function public.cb_protect_player_flags()
returns trigger language plpgsql set search_path = '' as $$
declare
  k text;
begin
  if new.collection <> 'players' or public.cb_is_admin() then return new; end if;
  foreach k in array array['absences', 'treasurer'] loop
    if tg_op = 'INSERT' then
      new.data := new.data - k;
    elsif (old.data -> k) is distinct from (new.data -> k) then
      new.data := case when old.data ? k then jsonb_set(new.data, array[k], old.data -> k) else new.data - k end;
    end if;
  end loop;
  return new;
end;
$$;
create trigger docs_protect_player_flags
  before insert or update on public.docs
  for each row execute function public.cb_protect_player_flags();

-- ---------- password della sezione Presenze ----------
create table public.app_secrets (
  name text primary key,
  hash text not null
);
alter table public.app_secrets enable row level security;
revoke all on public.app_secrets from anon, authenticated;

create table public.presence_unlocks (
  user_id uuid primary key references auth.users(id) on delete cascade,
  unlocked_at timestamptz,
  fails int not null default 0,
  last_fail timestamptz
);
alter table public.presence_unlocks enable row level security;
revoke all on public.presence_unlocks from anon, authenticated;

-- ruolo nella sezione, senza contare la password
create function public.cb_presence_role()
returns text language sql stable security definer set search_path = '' as $$
  select case
    when public.cb_is_admin() or public.cb_has_flag('absences') then 'write'
    when public.cb_is_coach() or public.cb_has_flag('treasurer') then 'read'
    else null end
$$;

create function public.cb_presence_unlocked()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.presence_unlocks u
    where u.user_id = auth.uid() and u.unlocked_at > now() - interval '30 days'
  )
$$;

create function public.cb_presence_reader()
returns boolean language sql stable security definer set search_path = '' as $$
  select public.cb_presence_role() is not null and public.cb_presence_unlocked()
$$;

create function public.cb_presence_writer()
returns boolean language sql stable security definer set search_path = '' as $$
  select public.cb_presence_role() = 'write' and public.cb_presence_unlocked()
$$;

create function public.cb_presence_status()
returns table (role text, unlocked boolean, admin boolean)
language sql stable security definer set search_path = '' as $$
  select public.cb_presence_role(), public.cb_presence_unlocked(), public.cb_is_admin()
$$;

-- sblocca la sezione su questo telefono per 30 giorni; dopo 5 errori, attesa di 15 minuti
create function public.cb_presence_unlock(p_password text)
returns boolean language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_hash text;
  v_row public.presence_unlocks;
begin
  if v_uid is null or public.cb_presence_role() is null then
    raise exception 'sezione non disponibile' using errcode = '42501';
  end if;
  select * into v_row from public.presence_unlocks where user_id = v_uid;
  if v_row.fails >= 5 and v_row.last_fail > now() - interval '15 minutes' then
    raise exception 'troppi tentativi' using errcode = '54000';
  end if;
  select hash into v_hash from public.app_secrets where name = 'presenze';
  if v_hash is not null and extensions.crypt(coalesce(p_password, ''), v_hash) = v_hash then
    insert into public.presence_unlocks (user_id, unlocked_at, fails) values (v_uid, now(), 0)
      on conflict (user_id) do update set unlocked_at = now(), fails = 0, last_fail = null;
    return true;
  end if;
  insert into public.presence_unlocks (user_id, fails, last_fail) values (v_uid, 1, now())
    on conflict (user_id) do update set
      fails = case when public.presence_unlocks.last_fail > now() - interval '15 minutes'
                   then public.presence_unlocks.fails + 1 else 1 end,
      last_fail = now();
  return false;
end;
$$;

create function public.cb_presence_lock()
returns void language sql volatile security definer set search_path = '' as $$
  update public.presence_unlocks set unlocked_at = null where user_id = auth.uid()
$$;

-- ---------- calendario ----------
create table public.training_exceptions (
  day date primary key,
  kind text not null check (kind in ('annullato', 'extra')),
  note text check (char_length(note) <= 120),
  updated_at timestamptz not null default now()
);
comment on table public.training_exceptions is 'Allenamenti annullati o extra rispetto a martedì e venerdì.';

create function public.cb_today()
returns date language sql stable set search_path = '' as $$
  select (now() at time zone 'Europe/Rome')::date
$$;

create function public.cb_is_training_day(p_day date)
returns boolean language sql stable security definer set search_path = '' as $$
  select case
    when exists (select 1 from public.training_exceptions e where e.day = p_day and e.kind = 'extra') then true
    when exists (select 1 from public.training_exceptions e where e.day = p_day and e.kind = 'annullato') then false
    else extract(isodow from p_day) in (2, 5) end
$$;

alter table public.training_exceptions enable row level security;
revoke all on public.training_exceptions from anon;
grant select, insert, update, delete on public.training_exceptions to authenticated;
create policy "calendario: lo leggono tutti quelli entrati" on public.training_exceptions
  for select to authenticated using ((select public.cb_player_id()) is not null);
create policy "calendario: lo cambia chi scrive le presenze" on public.training_exceptions
  for all to authenticated using ((select public.cb_presence_writer())) with check ((select public.cb_presence_writer()));

-- ---------- assenze ----------
create table public.attendance (
  player_id text not null,
  day date not null,
  status text not null check (status in ('assente', 'presente')),
  reason text check (char_length(reason) <= 200),
  source text not null check (source in ('giocatore', 'responsabile')),
  updated_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  primary key (player_id, day)
);
comment on table public.attendance is 'Eccezioni alla presenza: assenze segnalate o correzioni del responsabile. Senza riga = presente.';
create index attendance_day_idx on public.attendance (day);

alter table public.attendance enable row level security;
revoke all on public.attendance from anon;
grant select, insert, update, delete on public.attendance to authenticated;

create policy "assenze: ognuno le sue, la sezione tutte" on public.attendance
  for select to authenticated using (
    player_id = (select public.cb_player_id()) or (select public.cb_presence_reader())
  );

-- il giocatore segnala solo per sé, per oggi o per un allenamento futuro
create policy "assenze: segnalazione o responsabile" on public.attendance
  for insert to authenticated with check (
    (select public.cb_presence_writer())
    or (player_id = (select public.cb_player_id()) and status = 'assente' and source = 'giocatore'
        and day >= public.cb_today() and public.cb_is_training_day(day))
  );
create policy "assenze: modifica propria o responsabile" on public.attendance
  for update to authenticated
  using (
    (select public.cb_presence_writer())
    or (player_id = (select public.cb_player_id()) and source = 'giocatore' and day >= public.cb_today())
  )
  with check (
    (select public.cb_presence_writer())
    or (player_id = (select public.cb_player_id()) and status = 'assente' and source = 'giocatore'
        and day >= public.cb_today() and public.cb_is_training_day(day))
  );
create policy "assenze: annulla propria o responsabile" on public.attendance
  for delete to authenticated using (
    (select public.cb_presence_writer())
    or (player_id = (select public.cb_player_id()) and source = 'giocatore' and day >= public.cb_today())
  );

-- nella sezione serve l'elenco di chi gioca (anche per il tesoriere, che non legge le schede)
create function public.cb_presence_roster()
returns table (player_id text, name text, num jsonb, created_at bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.cb_presence_reader() then raise exception 'sezione bloccata' using errcode = '42501'; end if;
  return query
    select d.id, d.data ->> 'name', d.data -> 'num',
           coalesce((d.data ->> 'createdAt')::bigint, 0)
      from public.docs d
     where d.collection = 'players'
       and (d.data -> 'staff' is distinct from 'true'::jsonb or d.data -> 'plays' = 'true'::jsonb)
     order by d.data ->> 'name';
end;
$$;

-- se una persona viene tolta dalla squadra, spariscono anche le sue assenze
create or replace function public.cb_cleanup_player()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.collection = 'players' then
    delete from public.members where player_id = old.id;
    delete from public.invites where player_id = old.id;
    delete from public.attendance where player_id = old.id;
    delete from public.app_admins where player_id = old.id;
  end if;
  return old;
end;
$$;

revoke execute on function public.cb_is_admin(), public.cb_has_flag(text), public.cb_protect_player_flags(),
  public.cb_presence_role(), public.cb_presence_unlocked(), public.cb_presence_reader(),
  public.cb_presence_writer(), public.cb_presence_status(), public.cb_presence_unlock(text),
  public.cb_presence_lock(), public.cb_today(), public.cb_is_training_day(date),
  public.cb_presence_roster() from public, anon;
grant execute on function public.cb_is_admin(), public.cb_presence_role(), public.cb_presence_unlocked(),
  public.cb_presence_reader(), public.cb_presence_writer(), public.cb_presence_status(),
  public.cb_presence_unlock(text), public.cb_presence_lock(), public.cb_today(),
  public.cb_is_training_day(date), public.cb_presence_roster(), public.cb_has_flag(text) to authenticated;

alter publication supabase_realtime add table public.attendance, public.training_exceptions;
