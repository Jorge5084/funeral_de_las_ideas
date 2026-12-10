insert into storage.buckets (id, name, public)
values ('idea-images', 'idea-images', true)
on conflict (id) do update set public = excluded.public;

create policy "idea images are public to read"
  on storage.objects for select using (bucket_id = 'idea-images');

create policy "anyone can upload idea images"
  on storage.objects for insert with check (bucket_id = 'idea-images');
