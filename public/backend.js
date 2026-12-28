// Sign-in, database and photo storage. app.js only talks to window.backend.
(() => {
  const $ = id => document.getElementById(id), cfg = window.DIARY_CONFIG || {};
  const say = t => { $('login-msg').textContent = t; };
  if (!cfg.url || !cfg.key) { say('This diary is not connected yet. Add the two values in config.js (see README).'); $('login-go').disabled = true; return; }
  const sb = window.supabase.createClient(cfg.url, cfg.key);
  const check = ({ data, error }) => { if (error) throw error; return data; };
  const urls = new Map(), DAY = 86400;
  let uid = null;

  // Photos are private: the browser gets links that expire after a day, renewed twice a day.
  async function sign(ids) {
    const need = ids.filter(id => !(urls.get(id)?.until > Date.now() + DAY * 500));
    for (let i = 0; i < need.length; i += 200) {
      const part = need.slice(i, i + 200);
      for (const r of check(await sb.storage.from('photos').createSignedUrls(part, DAY)))
        if (r.signedUrl) urls.set(r.path, { url: r.signedUrl, until: Date.now() + DAY * 1000 });
    }
  }
  window.backend = {
    get uid() { return uid; },
    async load() {
      const pages = {};
      for (let from = 0; ; from += 500) {
        const rows = check(await sb.from('entries').select('id,body').order('id').range(from, from + 499));
        rows.forEach(r => { pages[r.id] = r.body; });
        if (rows.length < 500) break;
      }
      const ids = Object.values(pages).flatMap(b => [0, 1, 2, 3].map(i => b['pic' + i]).filter(Boolean));
      try { await sign(ids); } catch (e) { console.warn('Photos could not be loaded', e); }
      return pages;
    },
    save: async (id, patch) => check(await sb.rpc('save_entry', { p_id: id, p_patch: patch })),
    photoUrl: id => urls.get(id)?.url || '',
    async addPhoto(blob) {
      const id = `${uid}/${crypto.randomUUID()}.jpg`;
      check(await sb.storage.from('photos').upload(id, blob, { contentType: 'image/jpeg' }));
      await sign([id]);
      return id;
    },
    removePhoto: async id => { check(await sb.storage.from('photos').remove([id])); },
    changePassword: async password => { check(await sb.auth.updateUser({ password })); },
    signOut: () => sb.auth.signOut({ scope: 'local' })
  };

  function open(session) {
    if (uid) return;
    uid = session.user.id;
    $('login').hidden = true; $('diary').hidden = false;
    const s = document.createElement('script'); s.src = 'app.js'; document.body.append(s);
  }
  sb.auth.onAuthStateChange((event, session) => {
    if (session && !uid) open(session);
    else if (event === 'SIGNED_OUT' && uid) location.reload();
    else if (!session) { $('login').hidden = false; }
  });
  $('login').addEventListener('submit', async e => {
    e.preventDefault();
    $('login-go').disabled = true; say('Opening your diary…');
    const { error } = await sb.auth.signInWithPassword({ email: $('email').value.trim(), password: $('password').value });
    $('password').value = ''; $('login-go').disabled = false;
    say(!error ? '' : error.code === 'invalid_credentials' ? 'That email and password do not match. Please try again.'
      : error.status === 429 ? 'Too many tries. Wait a minute, then try again.' : 'Could not sign in. Check your connection and try again.');
  });
})();
