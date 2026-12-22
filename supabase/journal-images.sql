-- Private meal images. The first folder segment is the authenticated user's id.
insert into storage.buckets (id, name, public)
values ('journal-images', 'journal-images', false)
on conflict (id) do update set public = false;

create policy "journal images read own" on storage.objects
for select to authenticated
using (bucket_id = 'journal-images' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "journal images insert own" on storage.objects
for insert to authenticated
with check (bucket_id = 'journal-images' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "journal images delete own" on storage.objects
for delete to authenticated
using (bucket_id = 'journal-images' and (storage.foldername(name))[1] = auth.uid()::text);
