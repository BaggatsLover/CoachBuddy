-- CoachBuddy: un'unica tabella "docs" che conserva i dati dell'app
-- (giocatori, allenamenti, feedback e configurazione dello staff) come JSON.
-- Le note dei coach sono cifrate nel browser prima di arrivare qui,
-- e i commenti dei giocatori sono cifrati con la chiave pubblica dello staff.

create table public.docs (
  collection text not null
    check (collection in ('players', 'sessions', 'feedback', 'config')),
  id text not null
    check (char_length(id) between 1 and 200),
  data jsonb not null default '{}'::jsonb
    check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 200000),
  updated_at timestamptz not null default now(),
  primary key (collection, id),
  -- l'unico documento di configurazione ammesso è quello dello staff
  check (collection <> 'config' or id = 'staff')
);

comment on table public.docs is 'CoachBuddy: dati dell''app (players, sessions, feedback, config) come documenti JSON.';

alter table public.docs enable row level security;

grant select, insert, update, delete on public.docs to anon, authenticated;

create policy "docs leggibili dall'app" on public.docs
  for select to anon, authenticated using (true);

create policy "docs creabili dall'app" on public.docs
  for insert to anon, authenticated with check (true);

create policy "docs modificabili dall'app" on public.docs
  for update to anon, authenticated using (true) with check (true);

-- la configurazione dello staff non si può cancellare dall'app
create policy "docs cancellabili tranne la config" on public.docs
  for delete to anon, authenticated using (collection <> 'config');

-- Una volta creata, la configurazione dello staff tiene fermi i campi che
-- proteggono la password (salt, check) e la coppia di chiavi (pub, priv):
-- dall'app si può cambiare solo l'elenco dei coach.
create function public.protect_staff_config()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  k text;
begin
  if new.collection = 'config' and new.id = 'staff' then
    foreach k in array array['salt', 'check', 'createdAt'] loop
      if old.data ? k then
        new.data := jsonb_set(new.data, array[k], old.data -> k);
      end if;
    end loop;
    if old.data ? 'pub' then
      new.data := jsonb_set(new.data, '{pub}', old.data -> 'pub');
      new.data := jsonb_set(new.data, '{priv}', old.data -> 'priv');
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create trigger docs_protect_staff_config
  before update on public.docs
  for each row execute function public.protect_staff_config();

-- Aggiorna solo i campi indicati di un documento (come "update" nell'app).
create function public.doc_merge(p_collection text, p_id text, p_patch jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.docs
     set data = data || p_patch
   where collection = p_collection and id = p_id;
  if not found then
    raise exception 'documento non trovato: %/%', p_collection, p_id
      using errcode = 'P0002';
  end if;
end;
$$;

revoke execute on function public.doc_merge(text, text, jsonb) from public;
grant execute on function public.doc_merge(text, text, jsonb) to anon, authenticated;

-- aggiornamenti in tempo reale verso tutti i telefoni aperti
alter publication supabase_realtime add table public.docs;
