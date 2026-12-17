-- CoachBuddy: accesso con codice personale.
-- Ogni telefono entra in modo anonimo (Supabase Auth) e si collega a una persona
-- della rosa inserendo un codice creato dal coach.
-- Regola: ognuno legge solo i propri dati, i coach leggono tutto.
-- Chi è coach lo decide il campo "staff" della scheda in rosa (players).

-- ---------- chi è chi ----------
create table public.members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  player_id text not null,
  created_at timestamptz not null default now()
);
create index members_player_id_idx on public.members (player_id);
comment on table public.members is 'Collega un telefono (utente anonimo) a una persona della rosa.';

create table public.invites (
  player_id text primary key,
  code_hash text not null unique,
  created_at timestamptz not null default now()
);
comment on table public.invites is 'Codici d''invito in attesa (si salva solo l''impronta del codice).';

alter table public.members enable row level security;
alter table public.invites enable row level security;
revoke all on public.members from anon, authenticated;
revoke all on public.invites from anon, authenticated;

-- ---------- funzioni di supporto ----------
create function public.cb_player_id()
returns text language sql stable security definer set search_path = '' as $$
  select m.player_id from public.members m where m.user_id = auth.uid()
$$;

create function public.cb_is_coach()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.members m
    join public.docs d on d.collection = 'players' and d.id = m.player_id
    where m.user_id = auth.uid() and d.data -> 'staff' = 'true'::jsonb
  )
$$;

create function public.cb_me()
returns table (player_id text, coach boolean, name text)
language sql stable security definer set search_path = '' as $$
  select m.player_id,
         coalesce(d.data -> 'staff' = 'true'::jsonb, false),
         d.data ->> 'name'
    from public.members m
    join public.docs d on d.collection = 'players' and d.id = m.player_id
   where m.user_id = auth.uid()
$$;

create function public.cb_hash(p_code text)
returns text language sql immutable set search_path = '' as $$
  select encode(extensions.digest(upper(regexp_replace(p_code, '[^A-Za-z0-9]', '', 'g')), 'sha256'), 'hex')
$$;

create function public.cb_new_code()
returns text language plpgsql volatile set search_path = '' as $$
declare
  abc constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  b bytea := extensions.gen_random_bytes(8);
  c text := '';
begin
  for i in 0..7 loop
    c := c || substr(abc, (get_byte(b, i) % length(abc)) + 1, 1);
    if i = 3 then c := c || '-'; end if;
  end loop;
  return c;
end;
$$;

-- vero finché nessuno è ancora entrato nell'app
create function public.cb_setup_needed()
returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.members)
$$;

-- primo avvio: chi entra per primo diventa il primo coach
create function public.cb_claim_first_coach(p_name text)
returns text language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_name text := btrim(coalesce(p_name, ''));
  v_pid text := 'p' || replace(gen_random_uuid()::text, '-', '');
begin
  if v_uid is null then raise exception 'accesso mancante' using errcode = '28000'; end if;
  if char_length(v_name) not between 1 and 60 then raise exception 'nome non valido' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtext('coachbuddy_first_coach'));
  if exists (select 1 from public.members) then
    raise exception 'app già attivata' using errcode = '42501';
  end if;
  insert into public.docs (collection, id, data) values ('players', v_pid, jsonb_build_object(
    'name', v_name, 'num', null, 'role', 'Staff', 'staff', true,
    'createdAt', (extract(epoch from now()) * 1000)::bigint));
  insert into public.members (user_id, player_id) values (v_uid, v_pid);
  return v_pid;
end;
$$;

-- il coach crea (o rigenera) il codice di una persona della rosa;
-- i telefoni già collegati a quella persona vengono scollegati
create function public.cb_create_invite(p_player_id text)
returns text language plpgsql volatile security definer set search_path = '' as $$
declare
  v_code text;
begin
  if not public.cb_is_coach() then raise exception 'solo i coach possono creare codici' using errcode = '42501'; end if;
  if not exists (select 1 from public.docs where collection = 'players' and id = p_player_id) then
    raise exception 'persona non trovata' using errcode = 'P0002';
  end if;
  v_code := public.cb_new_code();
  delete from public.invites where player_id = p_player_id;
  insert into public.invites (player_id, code_hash) values (p_player_id, public.cb_hash(v_code));
  delete from public.members where player_id = p_player_id and user_id <> auth.uid();
  return v_code;
end;
$$;

-- il telefono inserisce il codice e si collega alla persona (il codice si usa una volta sola)
create function public.cb_redeem_invite(p_code text)
returns table (player_id text, coach boolean, name text)
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_pid text;
begin
  if v_uid is null then raise exception 'accesso mancante' using errcode = '28000'; end if;
  delete from public.invites i where i.code_hash = public.cb_hash(p_code) returning i.player_id into v_pid;
  if v_pid is null then raise exception 'codice non valido' using errcode = 'P0002'; end if;
  delete from public.members m where m.user_id = v_uid;
  insert into public.members (user_id, player_id) values (v_uid, v_pid);
  return query select * from public.cb_me();
end;
$$;

-- per la pagina Squadra: chi ha il telefono collegato e chi ha un codice in attesa
create function public.cb_roster_status()
returns table (player_id text, active boolean, pending boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.cb_is_coach() then raise exception 'solo i coach' using errcode = '42501'; end if;
  return query
    select d.id,
           exists (select 1 from public.members m where m.player_id = d.id),
           exists (select 1 from public.invites i where i.player_id = d.id)
      from public.docs d where d.collection = 'players';
end;
$$;

-- se una persona viene tolta dalla rosa, perde anche l'accesso
create function public.cb_cleanup_player()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.collection = 'players' then
    delete from public.members where player_id = old.id;
    delete from public.invites where player_id = old.id;
  end if;
  return old;
end;
$$;
create trigger docs_cleanup_player after delete on public.docs
  for each row execute function public.cb_cleanup_player();

revoke execute on function public.cb_player_id(), public.cb_is_coach(), public.cb_me(),
  public.cb_hash(text), public.cb_new_code(), public.cb_setup_needed(),
  public.cb_claim_first_coach(text), public.cb_create_invite(text),
  public.cb_redeem_invite(text), public.cb_roster_status(), public.cb_cleanup_player() from public, anon;
grant execute on function public.cb_player_id(), public.cb_is_coach(), public.cb_me(),
  public.cb_setup_needed(), public.cb_claim_first_coach(text), public.cb_create_invite(text),
  public.cb_redeem_invite(text), public.cb_roster_status() to authenticated;

-- ---------- nuove regole sulla tabella docs ----------
drop policy "docs leggibili dall'app" on public.docs;
drop policy "docs creabili dall'app" on public.docs;
drop policy "docs modificabili dall'app" on public.docs;
drop policy "docs cancellabili tranne la config" on public.docs;
revoke all on public.docs from anon;
revoke execute on function public.doc_merge(text, text, jsonb) from anon;

-- lettura: i coach tutto; gli altri gli allenamenti, la config dello staff
-- (serve la chiave pubblica per cifrare i commenti), la propria scheda e i propri feedback
create policy "docs: ognuno legge il suo, i coach tutto" on public.docs
  for select to authenticated using (
    (select public.cb_is_coach())
    or ((select public.cb_player_id()) is not null and (
          collection in ('sessions', 'config')
       or (collection = 'players' and id = (select public.cb_player_id()))
       or (collection = 'feedback'
           and data ->> 'author' = 'player'
           and data ->> 'playerId' = (select public.cb_player_id()))
    ))
  );

-- scrittura: i coach tutto; i giocatori solo il proprio feedback
create policy "docs: i coach scrivono, i giocatori il proprio feedback" on public.docs
  for insert to authenticated with check (
    (select public.cb_is_coach())
    or (collection = 'feedback'
        and data ->> 'author' = 'player'
        and data ->> 'playerId' = (select public.cb_player_id())
        and id = (data ->> 'sessionId') || '_' || (select public.cb_player_id()))
  );

create policy "docs: i coach modificano, i giocatori il proprio feedback" on public.docs
  for update to authenticated
  using (
    (select public.cb_is_coach())
    or (collection = 'feedback'
        and data ->> 'author' = 'player'
        and data ->> 'playerId' = (select public.cb_player_id()))
  )
  with check (
    (select public.cb_is_coach())
    or (collection = 'feedback'
        and data ->> 'author' = 'player'
        and data ->> 'playerId' = (select public.cb_player_id())
        and id = (data ->> 'sessionId') || '_' || (select public.cb_player_id()))
  );

create policy "docs: solo i coach cancellano (non la config)" on public.docs
  for delete to authenticated using ((select public.cb_is_coach()) and collection <> 'config');
