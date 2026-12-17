/* CoachBuddy: il "ponte" tra l'app e i servizi esterni.
 * Offre all'app la stessa interfaccia che aveva dentro Claude (claude.use(...)),
 * ma usa:
 *  - db        → Supabase (tabella public.docs, aggiornata in tempo reale)
 *  - user      → l'accesso anonimo di questo telefono, collegato a una persona
 *                della rosa tramite il codice personale (window.cbAuth)
 *  - sample    → la funzione Supabase "ai" (Claude, con la chiave tenuta sul server)
 *  - dictation → la dettatura vocale del browser (dove disponibile)
 *
 * L'URL e la chiave qui sotto sono pubblici per natura: la "publishable key"
 * di Supabase è fatta per stare nel sito. I permessi veri sono nel database.
 */
(function () {
  'use strict';
  const SUPABASE_URL = 'https://btvsikxmbzgmwszbrfda.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_kudsBYFs-XUqGcJ9jE-QLw_bWo_k1QF';
  const AI_URL = SUPABASE_URL + '/functions/v1/ai';

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage pieno o bloccato */ } },
  };
  const randomId = (n) => {
    const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    const b = crypto.getRandomValues(new Uint8Array(n));
    return Array.from(b, (x) => abc[x % abc.length]).join('');
  };
  const splitPath = (p) => { const i = p.lastIndexOf('/'); return [p.slice(0, i), p.slice(i + 1)]; };

  /* ---------------- accesso: telefono anonimo + codice personale ---------------- */
  const sb = window.supabase && window.supabase.createClient
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
        auth: { persistSession: true, autoRefreshToken: true, storageKey: 'cb.auth' },
      })
    : null;

  let me = null; // { player_id, coach, name } della persona collegata a questo telefono
  const rpcErr = (e) => ({ code: (e && e.code) || 'unavailable', message: (e && e.message) || '' });

  const cbAuth = {
    // crea (o riprende) l'accesso anonimo di questo telefono
    async ensureSession() {
      if (!sb) throw { code: 'unavailable' };
      const { data } = await sb.auth.getSession();
      if (data && data.session) return data.session;
      const r = await sb.auth.signInAnonymously();
      if (r.error) {
        const disabled = /anonymous/i.test(r.error.message || '') && /disabled/i.test(r.error.message || '');
        throw { code: disabled ? 'anon_disabled' : 'unavailable', message: r.error.message };
      }
      return r.data.session;
    },
    async me() {
      const { data, error } = await sb.rpc('cb_me');
      if (error) throw rpcErr(error);
      me = (data && data[0]) || null;
      return me;
    },
    current: () => me,
    async setupNeeded() {
      const { data, error } = await sb.rpc('cb_setup_needed');
      if (error) throw rpcErr(error);
      return !!data;
    },
    async claimFirstCoach(name) {
      const { error } = await sb.rpc('cb_claim_first_coach', { p_name: name });
      if (error) throw rpcErr(error);
      return cbAuth.me();
    },
    async redeem(code) {
      const { data, error } = await sb.rpc('cb_redeem_invite', { p_code: code });
      if (error) throw rpcErr(error);
      me = (data && data[0]) || null;
      return me;
    },
    async createInvite(playerId) {
      const { data, error } = await sb.rpc('cb_create_invite', { p_player_id: playerId });
      if (error) throw rpcErr(error);
      return data;
    },
    async rosterStatus() {
      const { data, error } = await sb.rpc('cb_roster_status');
      if (error) throw rpcErr(error);
      return data || [];
    },
    // scollega questo telefono: servirà di nuovo un codice
    async leave() {
      try { await sb.auth.signOut(); } catch (e) { /* già scollegato */ }
      me = null;
    },
  };
  window.cbAuth = cbAuth;

  const user = {
    // serve solo a ritrovare sul telefono le copie dei propri commenti:
    // chi aveva già usato l'app tiene il vecchio identificativo
    id: async () => {
      const old = store.get('cb.uid');
      if (old) return old;
      const { data } = await sb.auth.getSession();
      return data && data.session ? data.session.user.id : null;
    },
    // l'area staff la attiva solo un coach
    isOwner: async () => !!(me && me.coach),
  };

  /* ---------------- db: Supabase ---------------- */
  const toErr = (e) => {
    const msg = (e && e.message) || '';
    const code = e && e.code === '23514' && /data_check|pg_column_size/.test(msg) ? 'quota_exceeded'
      : e && e.code === '42501' ? 'permission_denied' : 'write_failed';
    return { code, message: msg };
  };

  const colListeners = new Map(); // collection -> Set<{cb, err}>
  const docListeners = new Map(); // "collection/id" -> Set<{cb, err}>
  const cache = new Map();        // collection -> rows [{id, data}]
  const timers = new Map();

  // copie personali dei giocatori: restano solo su questo telefono
  const isLocal = (c) => c.startsWith('data/');
  const localKey = (c) => 'cb.local.' + c;
  const localRows = (c) => {
    try { const o = JSON.parse(store.get(localKey(c)) || '{}'); return Object.keys(o).map((id) => ({ id, data: o[id] })); }
    catch (e) { return []; }
  };
  const localWrite = (c, id, fn) => {
    let o = {};
    try { o = JSON.parse(store.get(localKey(c)) || '{}'); } catch (e) { o = {}; }
    fn(o, id);
    store.set(localKey(c), JSON.stringify(o));
    emit(c, localRows(c));
  };

  async function fetchCollection(c) {
    const rows = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await sb.from('docs').select('id,data').eq('collection', c).range(from, from + 999);
      if (error) throw error;
      rows.push(...data);
      if (data.length < 1000) break;
    }
    return rows;
  }

  function emit(c, rows) {
    cache.set(c, rows);
    const snap = { docs: rows.map((r) => ({ id: r.id, data: () => r.data })), metadata: { fromCache: false } };
    (colListeners.get(c) || []).forEach((l) => { try { l.cb(snap); } catch (e) { console.error(e); } });
    docListeners.forEach((set, path) => {
      const [dc, id] = splitPath(path);
      if (dc !== c) return;
      const row = rows.find((r) => r.id === id);
      const ds = { exists: !!row, id, data: () => (row ? row.data : undefined), metadata: { fromCache: false } };
      set.forEach((l) => { try { l.cb(ds); } catch (e) { console.error(e); } });
    });
  }

  function emitError(c, e) {
    const err = { code: (e && e.code) || 'unavailable', message: (e && e.message) || '' };
    (colListeners.get(c) || []).forEach((l) => l.err && l.err(err));
    docListeners.forEach((set, path) => { if (splitPath(path)[0] === c) set.forEach((l) => l.err && l.err(err)); });
  }

  function refresh(c, wait) {
    if (!c || isLocal(c)) return;
    clearTimeout(timers.get(c));
    timers.set(c, setTimeout(async () => {
      try { emit(c, await fetchCollection(c)); } catch (e) { emitError(c, e); }
    }, wait == null ? 120 : wait));
  }
  const watched = () => {
    const s = new Set(colListeners.keys());
    docListeners.forEach((_, p) => s.add(splitPath(p)[0]));
    return [...s].filter((c) => !isLocal(c));
  };

  let channel = null;
  function ensureRealtime() {
    if (channel || !sb) return;
    let first = true;
    channel = sb.channel('coachbuddy-docs')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'docs' }, (p) => {
        refresh((p.new && p.new.collection) || (p.old && p.old.collection));
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') { if (!first) watched().forEach((c) => refresh(c)); first = false; }
      });
    // quando il telefono si risveglia, riallinea i dati
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') watched().forEach((c) => refresh(c, 0));
    });
  }

  function listen(map, key, cb, err) {
    if (!map.has(key)) map.set(key, new Set());
    const l = { cb, err };
    map.get(key).add(l);
    return () => map.get(key).delete(l);
  }

  const db = {
    collection(c) {
      return {
        doc() { return { id: randomId(20) }; },
        onSnapshot(cb, err) {
          const off = listen(colListeners, c, cb, err);
          if (isLocal(c)) { setTimeout(() => emit(c, localRows(c)), 0); return off; }
          ensureRealtime();
          refresh(c, 0);
          return off;
        },
      };
    },
    doc(path) {
      const [c, id] = splitPath(path);
      return {
        onSnapshot(cb, err) {
          const off = listen(docListeners, path, cb, err);
          ensureRealtime();
          refresh(c, 0);
          return off;
        },
        async set(data) {
          if (isLocal(c)) return localWrite(c, id, (o) => { o[id] = data; });
          const { error } = await sb.from('docs').upsert({ collection: c, id, data }, { onConflict: 'collection,id' });
          if (error) throw toErr(error);
          refresh(c, 0);
        },
        async update(patch) {
          if (isLocal(c)) return localWrite(c, id, (o) => { o[id] = Object.assign({}, o[id], patch); });
          const { error } = await sb.rpc('doc_merge', { p_collection: c, p_id: id, p_patch: patch });
          if (error) throw toErr(error);
          refresh(c, 0);
        },
        async delete() {
          if (isLocal(c)) return localWrite(c, id, (o) => { delete o[id]; });
          const { error } = await sb.from('docs').delete().eq('collection', c).eq('id', id);
          if (error) throw toErr(error);
          refresh(c, 0);
        },
      };
    },
  };

  /* ---------------- sample: funzione Supabase "ai" ---------------- */
  const blobToB64 = (blob) => new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(',')[1] || '');
    r.onerror = () => rej(r.error);
    r.readAsDataURL(blob);
  });

  async function callAI(payload) {
    let resp;
    const headers = { 'Content-Type': 'application/json', apikey: SUPABASE_KEY };
    try {
      const { data } = await sb.auth.getSession();
      if (data && data.session) headers.Authorization = 'Bearer ' + data.session.access_token;
    } catch (e) { /* senza accesso la funzione risponde solo al controllo iniziale */ }
    try {
      resp = await fetch(AI_URL, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
    } catch (e) { throw { code: 'unavailable' }; }
    let body = {};
    try { body = await resp.json(); } catch (e) { body = {}; }
    if (resp.status === 429) throw { code: 'rate_limited' };
    if (resp.status === 503 || resp.status === 401) throw { code: 'not_granted' };
    if (!resp.ok) throw { code: body.code || 'unavailable' };
    return body;
  }

  function parseJSON(text) {
    const t = String(text || '').replace(/```(?:json)?/gi, '');
    const a = t.indexOf('{'), b = t.lastIndexOf('}');
    if (a < 0 || b <= a) throw { code: 'invalid_json' };
    return JSON.parse(t.slice(a, b + 1));
  }

  async function makeSample() {
    try { const r = await callAI({ ping: true }); if (!r.ok) return null; } catch (e) { return null; }
    const sample = async (prompt, opts) => {
      const r = await callAI({ prompt });
      if (opts && typeof opts.onText === 'function') opts.onText({ text: r.text || '' });
      return { text: r.text || '' };
    };
    sample.json = async (prompt, opts) => {
      const images = opts && Array.isArray(opts.images)
        ? await Promise.all(opts.images.map(async (b) => ({ media_type: b.type || 'image/jpeg', data: await blobToB64(b) })))
        : undefined;
      const r = await callAI({ prompt, images, quick: !!(opts && opts.modelTier === 'quick') });
      return parseJSON(r.text);
    };
    sample.limits = async () => ({ images: true });
    return sample;
  }

  /* ---------------- dictation: dettatura del browser ---------------- */
  function makeDictation() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return null;
    const cbs = { partial: [], final: [], state: [] };
    const fire = (k, v) => cbs[k].forEach((f) => { try { f(v); } catch (e) { console.error(e); } });
    let rec = null;
    return {
      onPartial(f) { cbs.partial.push(f); },
      onFinal(f) { cbs.final.push(f); },
      onState(f) { cbs.state.push(f); },
      start() {
        return new Promise((resolve, reject) => {
          rec = new SR();
          rec.lang = 'it-IT';
          rec.interimResults = true;
          rec.continuous = true;
          let started = false;
          rec.onstart = () => { started = true; fire('state', { state: 'listening' }); resolve(); };
          rec.onresult = (ev) => {
            let partial = '';
            for (let i = ev.resultIndex; i < ev.results.length; i++) {
              const r = ev.results[i];
              if (r.isFinal) fire('final', { text: r[0].transcript.trim() });
              else partial += r[0].transcript;
            }
            if (partial) fire('partial', { text: partial.trim() });
          };
          rec.onerror = (ev) => {
            const code = ev.error === 'not-allowed' || ev.error === 'service-not-allowed' ? 'not_granted' : ev.error;
            if (!started) reject({ code });
          };
          rec.onend = () => { rec = null; fire('state', { state: 'idle' }); };
          try { rec.start(); } catch (e) { reject({ code: 'unavailable' }); }
        });
      },
      async stop() { if (rec) rec.stop(); },
    };
  }

  /* ---------------- presenze: calendario, assenze e sezione protetta ---------------- */
  const pErr = (e) => ({ code: (e && e.code) || 'unavailable', message: (e && e.message) || '' });
  const presenceListeners = new Set();
  let presenceChannel = null;
  const cbPresence = {
    // { role: 'write' | 'read' | null, unlocked, admin }
    async status() {
      const { data, error } = await sb.rpc('cb_presence_status');
      if (error) throw pErr(error);
      return (data && data[0]) || { role: null, unlocked: false, admin: false };
    },
    async unlock(password) {
      const { data, error } = await sb.rpc('cb_presence_unlock', { p_password: password });
      if (error) throw pErr(error);
      return !!data;
    },
    async lock() {
      const { error } = await sb.rpc('cb_presence_lock');
      if (error) throw pErr(error);
    },
    async roster() {
      const { data, error } = await sb.rpc('cb_presence_roster');
      if (error) throw pErr(error);
      return data || [];
    },
    // giorni annullati o extra tra due date 'AAAA-MM-GG'
    async exceptions(from, to) {
      const { data, error } = await sb.from('training_exceptions').select('day,kind,note').gte('day', from).lte('day', to);
      if (error) throw pErr(error);
      return data || [];
    },
    // assenze e correzioni visibili a chi chiede (le proprie, o tutte se la sezione è aperta)
    async attendance(from, to, playerId) {
      let q = sb.from('attendance').select('player_id,day,status,reason,source').gte('day', from).lte('day', to);
      if (playerId) q = q.eq('player_id', playerId);
      const { data, error } = await q;
      if (error) throw pErr(error);
      return data || [];
    },
    async report(playerId, day, reason) {
      const { error } = await sb.from('attendance').upsert(
        { player_id: playerId, day, status: 'assente', reason: reason || null, source: 'giocatore', updated_at: new Date().toISOString() },
        { onConflict: 'player_id,day' });
      if (error) throw pErr(error);
    },
    async clear(playerId, day) {
      const { error } = await sb.from('attendance').delete().eq('player_id', playerId).eq('day', day);
      if (error) throw pErr(error);
    },
    // solo responsabile/admin: status 'assente' | 'presente'
    async set(playerId, day, status, reason) {
      const { error } = await sb.from('attendance').upsert(
        { player_id: playerId, day, status, reason: reason || null, source: 'responsabile', updated_at: new Date().toISOString() },
        { onConflict: 'player_id,day' });
      if (error) throw pErr(error);
    },
    // solo responsabile/admin: kind 'annullato' | 'extra' | null (torna normale)
    async setDay(day, kind, note) {
      const r = kind
        ? await sb.from('training_exceptions').upsert({ day, kind, note: note || null, updated_at: new Date().toISOString() }, { onConflict: 'day' })
        : await sb.from('training_exceptions').delete().eq('day', day);
      if (r.error) throw pErr(r.error);
    },
    onChange(cb) {
      presenceListeners.add(cb);
      if (!presenceChannel && sb) {
        const fire = () => presenceListeners.forEach((f) => { try { f(); } catch (e) { console.error(e); } });
        presenceChannel = sb.channel('coachbuddy-presenze')
          .on('postgres_changes', { event: '*', schema: 'public', table: 'attendance' }, fire)
          .on('postgres_changes', { event: '*', schema: 'public', table: 'training_exceptions' }, fire)
          .on('postgres_changes', { event: '*', schema: 'public', table: 'fines' }, fire)
          .subscribe();
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') fire(); });
      }
      return () => presenceListeners.delete(cb);
    },
  };
  window.cbPresence = cbPresence;

  /* ---------------- multe e regolamento ---------------- */
  const cbFines = {
    // 'write' (responsabile, admin) | 'read' (tesoriere) | null; vale con la sezione Presenze aperta
    async role() {
      const { data, error } = await sb.rpc('cb_fines_role');
      if (error) throw pErr(error);
      return data || null;
    },
    // le proprie multe, o tutte per chi gestisce (il database decide)
    async list(playerId) {
      let q = sb.from('fines').select('id,player_id,day,amount,reason,paid,paid_at,created_at').order('day', { ascending: false });
      if (playerId) q = q.eq('player_id', playerId);
      const { data, error } = await q;
      if (error) throw pErr(error);
      return (data || []).map((f) => Object.assign(f, { amount: Number(f.amount) }));
    },
    async add(playerId, day, amount, reason) {
      const { error } = await sb.from('fines').insert({ player_id: playerId, day, amount, reason: reason || null });
      if (error) throw pErr(error);
    },
    async setPaid(id, paid) {
      const { error } = await sb.from('fines').update({ paid }).eq('id', id);
      if (error) throw pErr(error);
    },
    async remove(id) {
      const { error } = await sb.from('fines').delete().eq('id', id);
      if (error) throw pErr(error);
    },
    // immagine del regolamento dallo spazio privato (link valido un'ora)
    async rulesUrl(lang) {
      const { data, error } = await sb.storage.from('regolamento').createSignedUrl('regole_' + (lang === 'en' ? 'en' : 'it') + '.png', 3600);
      if (error) throw pErr(error);
      return data.signedUrl;
    },
  };
  window.cbFines = cbFines;

  /* ---------------- punto d'ingresso usato dall'app ---------------- */
  window.claude = {
    use(name) {
      switch (name) {
        case 'db': return Promise.resolve(sb ? db : null);
        case 'user': return Promise.resolve(user);
        case 'sample': return makeSample();
        case 'dictation': return Promise.resolve(makeDictation());
        default: return Promise.resolve(null);
      }
    },
  };
})();
