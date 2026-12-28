import test from 'node:test';
import assert from 'node:assert/strict';
import { makeDb, A, B } from './db.mjs';
const { as } = await makeDb();
const save = (u, id, patch) => as(u, 'select public.save_entry($1,$2::jsonb) as body', [id, JSON.stringify(patch)]).then(r => r[0].body);
test('saving merges fields instead of replacing the page', async () => {
  await save(A, 'day-2027-01-01', { entry: 'hello' });
  assert.deepEqual(await save(A, 'day-2027-01-01', { mood: '🙂' }), { entry: 'hello', mood: '🙂' });
});
test('another account sees and changes nothing', async () => {
  assert.deepEqual(await as(B, 'select * from public.entries'), []);
  assert.deepEqual(await as(B, `update public.entries set body='{}' returning id`), []);
  assert.deepEqual(await as(B, 'delete from public.entries returning id'), []);
  await assert.rejects(as(B, `insert into public.entries(user_id,id) values('${A}','x')`), /row-level security/);
  await save(B, 'day-2027-01-01', { entry: 'mine' });
  assert.equal((await as(A, 'select body from public.entries'))[0].body.entry, 'hello');
});
test('a page cannot be handed to someone else', () =>
  assert.rejects(as(A, `update public.entries set user_id='${B}', id='moved'`), /row-level security/));
test('signed-out visitors are refused', async () => {
  await assert.rejects(as(null, 'select * from public.entries'), /permission denied/);
  await assert.rejects(save(null, 'me', {}), /permission denied/);
});
test('bad or oversized pages are refused', async () => {
  await assert.rejects(save(A, '../x', {}), /check constraint/);
  await assert.rejects(save(A, 'big', { a: 'x'.repeat(1000001) }), /check constraint/);
});
test('photos stay in their owner’s folder', async () => {
  const add = (u, n) => as(u, `insert into storage.objects(bucket_id,name) values('photos',$1)`, [n]);
  await add(A, `${A}/1.jpg`);
  await assert.rejects(add(B, `${A}/2.jpg`), /row-level security/);
  await assert.rejects(add(A, 'loose.jpg'), /row-level security/);
  assert.deepEqual(await as(B, 'select * from storage.objects'), []);
  assert.deepEqual(await as(null, 'select * from storage.objects'), []);
  assert.deepEqual(await as(B, 'delete from storage.objects returning id'), []);
});
