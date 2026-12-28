-- Siddhi's diary: one row per diary page, readable and writable only by its owner.
create table public.entries (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id         text not null check (id ~ '^[a-z0-9-]{1,64}$'),
  body       jsonb not null default '{}'::jsonb
             check (jsonb_typeof(body) = 'object' and octet_length(body::text) <= 1000000),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.entries enable row level security;
revoke all on public.entries from anon, authenticated;
grant select, insert, update, delete on public.entries to authenticated;

create policy "read own pages"   on public.entries for select to authenticated using ((select auth.uid()) = user_id);
create policy "add own pages"    on public.entries for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "change own pages" on public.entries for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "delete own pages" on public.entries for delete to authenticated using ((select auth.uid()) = user_id);

-- Saves only the fields that changed, so a phone and a laptop never overwrite each other's other fields.
create function public.save_entry(p_id text, p_patch jsonb) returns jsonb
language sql security invoker set search_path = '' as $$
  insert into public.entries as e (id, body) values (p_id, p_patch)
  on conflict (user_id, id) do update set body = e.body || excluded.body, updated_at = now()
  returning e.body;
$$;
revoke execute on function public.save_entry(text, jsonb) from public, anon;
grant execute on function public.save_entry(text, jsonb) to authenticated;

-- Private photo storage. Each person's photos live in a folder named after their user id.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 5242880, array['image/jpeg']);

create policy "see own photos"    on storage.objects for select to authenticated using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "add own photos"    on storage.objects for insert to authenticated with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "delete own photos" on storage.objects for delete to authenticated using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
