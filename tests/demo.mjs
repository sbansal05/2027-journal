// Runs the site on this computer with a pretend Supabase. Nothing is kept after it stops.
// Sign in with demo@example.com or other@example.com, password: demo-password
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeDb, A, B } from './db.mjs';
const { as } = await makeDb(), port = +process.env.PORT || 4173, base = `http://localhost:${port}`, root = fileURLToPath(new URL('../public/', import.meta.url));
const users = { 'demo@example.com': A, 'other@example.com': B }, pw = { [A]: 'demo-password', [B]: 'demo-password' }, files = new Map();
const headers = Object.fromEntries(JSON.parse(await readFile(new URL('../vercel.json', import.meta.url))).headers[0].headers.map(h => [h.key, h.value.replaceAll('https://*.supabase.co', base)]));
delete headers['Strict-Transport-Security'];
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain' };
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const user = id => ({ id, aud: 'authenticated', role: 'authenticated', email: Object.keys(users).find(e => users[e] === id), app_metadata: {}, user_metadata: {}, created_at: '2026-12-28T00:00:00Z' });
const session = id => { const exp = Math.floor(Date.now() / 1000) + 3600; return { access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: id, exp })}.demo`, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: id, user: user(id) }; };
http.createServer(async (q, s) => {
  const u = new URL(q.url, base), p = decodeURIComponent(u.pathname), send = (c, o) => { s.writeHead(c, { 'content-type': 'application/json' }); s.end(o === undefined ? '' : JSON.stringify(o)); };
  const chunks = []; for await (const c of q) chunks.push(c); const raw = Buffer.concat(chunks), json = () => JSON.parse(raw || '{}');
  let uid = null; try { uid = JSON.parse(Buffer.from(q.headers.authorization.split('.')[1], 'base64url')).sub; } catch {}
  try {
    if (p === '/auth/v1/token') { const b = json(), id = b.refresh_token || users[b.email]; return b.refresh_token || (id && pw[id] === b.password) ? send(200, session(id)) : send(400, { code: 'invalid_credentials', error_code: 'invalid_credentials', msg: 'Invalid login credentials' }); }
    if (p === '/auth/v1/user') { if (q.method === 'PUT') pw[uid] = json().password; return send(200, user(uid)); }
    if (p === '/auth/v1/logout') return send(204);
    if (p === '/rest/v1/entries') return send(200, await as(uid, 'select id,body from public.entries order by id limit $1 offset $2', [+u.searchParams.get('limit') || 1000, +u.searchParams.get('offset') || 0]));
    if (p === '/rest/v1/rpc/save_entry') { const b = json(); return send(200, (await as(uid, 'select public.save_entry($1,$2::jsonb) as body', [b.p_id, JSON.stringify(b.p_patch)]))[0].body); }
    if (p === '/storage/v1/object/sign/photos') { const seen = new Set((await as(uid, `select name from storage.objects where bucket_id='photos'`)).map(r => r.name)); return send(200, json().paths.map(path => seen.has(path) ? { path, signedURL: `/object/signed/${path}`, error: null } : { path, signedURL: null, error: 'Not found' })); }
    if (p.startsWith('/storage/v1/object/signed/')) { s.writeHead(200, { 'content-type': 'image/jpeg' }); return s.end(files.get(p.slice(26))); }
    if (p === '/storage/v1/object/photos' && q.method === 'DELETE') return send(200, await as(uid, 'delete from storage.objects where name = any($1) returning name', [json().prefixes]));
    if (p.startsWith('/storage/v1/object/photos/')) { const name = p.slice(26), form = /multipart/.test(q.headers['content-type']) ? await new Response(raw, { headers: { 'content-type': q.headers['content-type'] } }).formData() : null, file = form && [...form.values()].find(v => v instanceof Blob), body = file ? Buffer.from(await file.arrayBuffer()) : raw; await as(uid, `insert into storage.objects(bucket_id,name) values('photos',$1)`, [name]); files.set(name, body); return send(200, { Key: name, Id: name }); }
    if (p === '/config.js') { s.writeHead(200, { ...headers, 'content-type': 'text/javascript' }); return s.end(`window.DIARY_CONFIG={url:'${base}',key:'sb_publishable_demo'}`); }
    const f = join(root, normalize(p === '/' ? '/index.html' : p)), data = await readFile(f);
    s.writeHead(200, { ...headers, 'content-type': types[extname(f)] || 'application/octet-stream' }); s.end(data);
  } catch (e) { send(e.code === 'ENOENT' ? 404 : 400, { message: e.message, code: e.code }); }
}).listen(port, () => console.log('Demo diary: ' + base));
