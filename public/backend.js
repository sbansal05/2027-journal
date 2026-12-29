// Accounts, database and photos. Everything is locked here before it is sent, and unlocked here after it arrives.
// app.js only talks to window.backend.
(() => {
  const $ = id => document.getElementById(id), cfg = window.DIARY_CONFIG || {}, C = window.diaryCrypto;
  const say = t => { $('login-msg').textContent = t; };
  let uid = null, email = '', keys = null, opened = false, mode = 'signin', pending = null;

  // ---------- the sign-in card: one form, several steps ----------
  const MODES = {
    signin: { go: 'Open my diary', show: ['email', 'password'], links: ['signup', 'forgot'] },
    signup: { go: 'Create my diary', show: ['email', 'password', 'again'], links: ['signin'], note: 'Your password locks your diary. Nobody else can open it, not even the people who run this site. Use at least 10 characters.' },
    forgot: { go: 'Send reset link', show: ['email'], links: ['signin'], note: 'You will also need your recovery code to open your old pages.' },
    reset: { go: 'Save and open my diary', show: ['password', 'again', 'code'], links: ['fresh'], note: 'Choose a new password, then enter the recovery code you saved when you joined.' },
    unlock: { go: 'Open my diary', show: ['code'], links: ['fresh'], note: 'Your password is right, but this diary needs its recovery code once.' },
    fresh: { go: 'Erase and start again', show: ['password', 'again', 'erase'], links: ['back'], note: 'Without the recovery code your old pages cannot be opened by anyone. This erases them and starts an empty diary.' },
    code: { go: 'Open my diary', show: ['saved'], links: [], note: 'This is your recovery code. If you ever forget your password, it is the only way back to your pages. Keep it somewhere safe.' }
  };
  const LINKS = { signin: 'I already have an account', signup: 'Create an account', forgot: 'Forgot password?', fresh: 'I do not have my recovery code', back: 'Go back' };
  let before = 'signin';
  function show(next, message = '') {
    if (next === 'back') next = before; else if (next === 'fresh') before = mode;
    mode = next; const m = MODES[mode];
    $('login').hidden = false; $('login-go').textContent = m.go; $('login-go').disabled = false;
    for (const f of ['email', 'password', 'again', 'code', 'erase', 'saved']) {
      const on = m.show.includes(f), box = $(f); box.closest('.f').hidden = !on; box.disabled = !on; if (f !== 'email') { if (box.type === 'checkbox') box.checked = false; else box.value = ''; }
    }
    $('password').autocomplete = mode === 'signin' ? 'current-password' : 'new-password';
    if (mode === 'signin') $('password').removeAttribute('minlength'); else $('password').minLength = 10;
    $('pw-label').textContent = mode === 'signin' || mode === 'signup' ? 'Password' : 'New password';
    $('login-note').textContent = m.note || ''; $('login-links').textContent = '';
    for (const l of m.links) { const b = document.createElement('button'); b.type = 'button'; b.textContent = LINKS[l]; b.onclick = () => show(l); $('login-links').append(b); }
    say(message);
  }
  if (!cfg.url || !cfg.key) { show('signin', 'This diary is not connected yet. Add the two values in config.js (see README).'); $('login-go').disabled = true; return; }
  if (!window.crypto?.subtle) { show('signin', 'Please open this site through its https:// address.'); $('login-go').disabled = true; return; }

  // What brought us here, read before the Supabase client tidies the address.
  const link = new URLSearchParams(location.hash.slice(1)), arrived = link.get('type'), linkError = link.get('error_code') || link.get('error');
  if (linkError) history.replaceState(null, '', location.pathname);
  const sb = window.supabase.createClient(cfg.url, cfg.key), home = location.origin + '/';
  const check = ({ data, error }) => { if (error) throw error; return data; };
  const friendly = e => e.code === 'invalid_credentials' ? 'That email and password do not match. Please try again.'
    : e.code === 'email_not_confirmed' ? 'Please open the link we emailed you first.'
    : e.code === 'signup_disabled' ? 'New accounts are closed at the moment.'
    : e.code === 'email_address_not_authorized' || e.code === 'over_email_send_rate_limit' ? 'The email could not be sent. Please try again later.'
    : e.code === 'same_password' ? 'That is already your password.'
    : e.status === 429 ? 'Too many tries. Wait a few minutes, then try again.'
    : e.plain ? e.message : navigator.onLine ? 'Something went wrong. Please try again.' : 'You are offline. Connect and try again.';
  const plain = message => Object.assign(new Error(message), { plain: true });

  // ---------- this device's copy of the key (cannot be exported from the browser) ----------
  const idb = (how, run) => new Promise((ok, no) => {
    const o = indexedDB.open('diary-keys', 1);
    o.onupgradeneeded = () => o.result.createObjectStore('keys'); o.onerror = () => no(o.error);
    o.onsuccess = () => { const t = o.result.transaction('keys', how), r = run(t.objectStore('keys')); t.oncomplete = () => { o.result.close(); ok(r.result); }; t.onerror = t.onabort = () => { o.result.close(); no(t.error); }; };
  });
  const remember = k => idb('readwrite', s => s.put(k, uid)).catch(() => {});
  const recall = id => idb('readonly', s => s.get(id)).catch(() => null);
  const forget = id => idb('readwrite', s => s.delete(id)).catch(() => {});

  // ---------- vault ----------
  const readVault = async () => check(await sb.from('vaults').select('pw_wrap,rec_wrap').eq('user_id', uid).maybeSingle());
  const changeVault = async patch => { check(await sb.from('vaults').update({ ...patch, updated_at: new Date().toISOString() }).eq('user_id', uid).select('user_id').single()); };
  const codeOpens = async (vault, code) => { try { return await C.unwrap(await C.codeKey(code), vault.rec_wrap, uid); } catch { throw plain('That recovery code does not open this diary. Check it and try again.'); } };
  function setUser(session) { uid = session.user.id; email = session.user.email; }

  async function createVault(s) {
    const master = C.newMaster(), code = C.newCode();
    check(await sb.from('vaults').insert({ pw_wrap: await C.wrap(s.key, master, uid), rec_wrap: await C.wrap(await C.codeKey(code), master, uid) }));
    pending = { master, code }; show('code'); $('code-text').textContent = code;
  }
  async function afterPassword(session, s) {
    setUser(session);
    const vault = await readVault();
    if (!vault) return createVault(s);
    let master; try { master = await C.unwrap(s.key, vault.pw_wrap, uid); } catch { pending = { s, vault }; return show('unlock'); }
    await open(master);
  }
  async function open(master) { keys = await C.keys(master); pending = null; await remember(keys); await start(); }
  const draftKey = () => 'diary-draft-' + uid;
  let draft = {};
  async function start() {
    if (opened) return; opened = true;
    try { const t = localStorage.getItem(draftKey()); if (t) draft = await C.openText(keys, t, 'draft'); } catch {}
    for (const f of ['password', 'again', 'code', 'erase']) $(f).value = '';
    $('login').hidden = true; $('diary').hidden = false; $('acc-email').textContent = email;
    const el = document.createElement('script'); el.src = 'app.js'; document.body.append(el);
  }

  const newPassword = () => { const p = $('password').value; if (p !== $('again').value) throw plain('The two passwords are not the same.'); return p; };
  const typedEmail = () => $('email').value.trim().toLowerCase();
  const actions = {
    async signin() {
      const s = await C.stretch($('email').value, $('password').value);
      await afterPassword(check(await sb.auth.signInWithPassword({ email: typedEmail(), password: s.auth })).session, s);
    },
    async signup() {
      const s = await C.stretch($('email').value, newPassword());
      const { session } = check(await sb.auth.signUp({ email: typedEmail(), password: s.auth, options: { emailRedirectTo: home } }));
      if (session) return afterPassword(session, s);
      show('signin', 'Almost there. Open the link we emailed you, then sign in. If you already had an account, just sign in.');
    },
    async forgot() {
      check(await sb.auth.resetPasswordForEmail(typedEmail(), { redirectTo: home }));
      show('signin', 'If that email has an account, a reset link is on its way.');
    },
    async reset() {
      const p = newPassword(), vault = await readVault(), s = await C.stretch(email, p);
      const master = vault && await codeOpens(vault, $('code').value);
      await setPassword(s);
      sessionStorage.removeItem('diary-reset');
      if (!vault) return createVault(s);
      await changeVault({ pw_wrap: await C.wrap(s.key, master, uid) });
      await open(master);
    },
    async unlock() {
      const master = await codeOpens(pending.vault, $('code').value);
      await changeVault({ pw_wrap: await C.wrap(pending.s.key, master, uid) });
      await open(master);
    },
    async fresh() {
      if ($('erase').value.trim().toUpperCase() !== 'ERASE') throw plain('Type ERASE to confirm.');
      const s = await C.stretch(email, newPassword()), master = C.newMaster(), code = C.newCode();
      await setPassword(s);
      sessionStorage.removeItem('diary-reset');
      await erasePhotos();
      check(await sb.from('entries').delete().eq('user_id', uid));
      const wraps = { pw_wrap: await C.wrap(s.key, master, uid), rec_wrap: await C.wrap(await C.codeKey(code), master, uid) };
      if (await readVault()) await changeVault(wraps); else check(await sb.from('vaults').insert(wraps));
      try { localStorage.removeItem(draftKey()); } catch {}
      pending = { master, code }; show('code'); $('code-text').textContent = code;
    },
    code: () => open(pending.master)
  };
  async function setPassword(s) { const { error } = await sb.auth.updateUser({ password: s.auth }); if (error && error.code !== 'same_password') throw error; }
  $('login').addEventListener('submit', async e => {
    e.preventDefault(); $('login-go').disabled = true; say('One moment…');
    const was = mode;
    try { await actions[mode](); if (mode === was) say(''); } catch (x) { console.warn(x); say(friendly(x)); }
    $('login-go').disabled = false;
  });
  const saveCode = code => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([`Petals & Pitstops recovery code\n\n${code}\n\nKeep this somewhere safe and private. With it and access to your email, you can get back into your diary if you forget your password.\n`], { type: 'text/plain' })); a.download = 'diary-recovery-code.txt'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); };
  $('code-copy').onclick = async () => { try { await navigator.clipboard.writeText($('code-text').textContent); say('Copied.'); } catch { say('Select the code and copy it.'); } };
  $('code-save').onclick = () => saveCode($('code-text').textContent);

  // ---------- database ----------
  const known = new Map(); // locked text -> what it says, so unchanged fields are not unlocked again
  async function readRow(row, pages) {
    await Promise.all(Object.entries(row.body).map(async ([f, text]) => {
      let v = known.get(text);
      if (!v) { try { v = await C.openText(keys, text, row.id + '.' + f); known.set(text, v); } catch { console.warn('A field could not be opened'); return; } }
      (pages[v[0]] ??= {})[v[1]] = v[2];
    }));
  }
  const urls = new Map(), loading = new Map(), photoName = id => 'photo:' + id;
  async function erasePhotos() {
    for (;;) {
      const files = check(await sb.storage.from('photos').list(uid, { limit: 100 }));
      if (!files.length) return;
      check(await sb.storage.from('photos').remove(files.map(f => `${uid}/${f.name}`)));
    }
  }
  let writing = Promise.resolve();
  async function prove(password) { // checks the current password and returns the diary key
    const s = await C.stretch(email, password);
    check(await sb.auth.signInWithPassword({ email, password: s.auth }));
    return C.unwrap(s.key, (await readVault()).pw_wrap, uid);
  }
  window.backend = {
    get uid() { return uid; }, friendly,
    get draft() { return draft; },
    // Unsaved writing waits on this device, locked as well.
    keepDraft(pages) {
      const copy = JSON.stringify(pages);
      writing = writing.then(async () => { try { if (copy === '{}') localStorage.removeItem(draftKey()); else localStorage.setItem(draftKey(), await C.sealText(keys, JSON.parse(copy), 'draft')); } catch (e) { console.warn(e); } });
    },
    async load() {
      const pages = {};
      for (let from = 0; ; from += 500) {
        const rows = check(await sb.from('entries').select('id,body').order('id').range(from, from + 499));
        for (const r of rows) await readRow(r, pages);
        if (rows.length < 500) return pages;
      }
    },
    async save(page, patch) {
      const id = await C.name(keys, 'page:' + page), body = {};
      for (const [field, value] of Object.entries(patch)) {
        const f = await C.name(keys, `field:${page}:${field}`), v = [page, field, value];
        body[f] = await C.sealText(keys, v, id + '.' + f); known.set(body[f], v);
      }
      const pages = {}; await readRow({ id, body: check(await sb.rpc('save_entry', { p_id: id, p_patch: body })) }, pages);
      return pages[page] || {};
    },
    photoUrl: id => urls.get(id) || '',
    loadPhoto(id) {
      if (!loading.has(id)) loading.set(id, (async () => {
        try {
          const locked = new Uint8Array(await check(await sb.storage.from('photos').download(id)).arrayBuffer());
          const url = URL.createObjectURL(new Blob([await C.openBytes(keys, locked, photoName(id))], { type: 'image/jpeg' }));
          urls.set(id, url); return url;
        } catch (e) { loading.delete(id); throw e; }
      })());
      return loading.get(id);
    },
    async addPhoto(blob) {
      const id = `${uid}/${crypto.randomUUID()}.bin`, locked = await C.sealBytes(keys, new Uint8Array(await blob.arrayBuffer()), photoName(id));
      check(await sb.storage.from('photos').upload(id, new Blob([locked], { type: 'application/octet-stream' }), { contentType: 'application/octet-stream' }));
      urls.set(id, URL.createObjectURL(blob)); return id;
    },
    removePhoto: async id => { check(await sb.storage.from('photos').remove([id])); },
    async changePassword(current, next) {
      const master = await prove(current), s = await C.stretch(email, next), wrap = await C.wrap(s.key, master, uid);
      check(await sb.auth.updateUser({ password: s.auth }));
      await changeVault({ pw_wrap: wrap });
    },
    async newRecoveryCode(current) {
      const master = await prove(current), code = C.newCode();
      await changeVault({ rec_wrap: await C.wrap(await C.codeKey(code), master, uid) });
      return code;
    },
    saveCode,
    async deleteAccount(current) {
      await prove(current); await erasePhotos(); check(await sb.rpc('delete_account'));
      try { localStorage.removeItem(draftKey()); } catch {}
      await this.signOut();
    },
    async signOut() { await writing; await forget(uid); await sb.auth.signOut({ scope: 'local' }); location.replace(home); }
  };

  // ---------- opening the site ----------
  sb.auth.onAuthStateChange(event => { if (event === 'SIGNED_OUT' && opened) location.reload(); });
  (async () => {
    const { data: { session } } = await sb.auth.getSession();
    if (linkError) return show('signin', 'That link has expired or was already used. Please ask for a new one.');
    if (!session) return show('signin');
    setUser(session); $('email').value = email;
    if (arrived === 'recovery') try { sessionStorage.setItem('diary-reset', '1'); } catch {}
    if (arrived === 'recovery' || sessionStorage.getItem('diary-reset')) { show('reset'); if (!await readVault()) { $('code').disabled = true; $('code').closest('.f').hidden = true; $('login-note').textContent = 'Choose a new password.'; $('login-links').textContent = ''; } return; }
    keys = await recall(uid);
    if (keys) return start();
    show('signin', arrived ? 'Your email is confirmed. Enter your password to open your diary.' : 'Enter your password to unlock your diary on this device.');
  })().catch(e => { console.warn(e); show('signin', friendly(e)); });
})();