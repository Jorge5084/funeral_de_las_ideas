create extension if not exists "pgcrypto";

create type public.idea_status as enum ('buried', 'resurrected');
create type public.reaction_type as enum ('love', 'laugh', 'sad', 'resurrect');

create table public.ideas (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 1 and 100),
  epitaph text not null check (char_length(trim(epitaph)) between 1 and 180),
  story text not null check (char_length(trim(story)) between 1 and 2000),
  cause_of_death text not null check (char_length(trim(cause_of_death)) between 1 and 80),
  author_name text not null check (char_length(trim(author_name)) between 1 and 50),
  image_url text,
  creator_session_id text not null,
  status public.idea_status not null default 'buried',
  resurrection_count integer not null default 0 check (resurrection_count >= 0),
  created_at timestamptz not null default now(),
  buried_at timestamptz not null default now()
);

create table public.resurrections (
  id uuid primary key default gen_random_uuid(),
  idea_id uuid not null references public.ideas(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 100),
  pitch text not null check (char_length(trim(pitch)) between 1 and 1000),
  author_name text not null check (char_length(trim(author_name)) between 1 and 50),
  creator_session_id text not null,
  created_at timestamptz not null default now()
);

create table public.reactions (
  id uuid primary key default gen_random_uuid(),
  idea_id uuid not null references public.ideas(id) on delete cascade,
  session_id text not null,
  reaction_type public.reaction_type not null,
  created_at timestamptz not null default now(),
  unique (idea_id, session_id, reaction_type)
);

create index ideas_buried_at_idx on public.ideas (buried_at desc);
create index resurrections_idea_id_idx on public.resurrections (idea_id);
create index reactions_idea_id_idx on public.reactions (idea_id);

create or replace function public.resurrect_idea(
  source_idea_id uuid,
  resurrection_title text,
  resurrection_pitch text,
  resurrection_author_name text,
  resurrection_session_id text
)
returns public.resurrections
language plpgsql
security definer
set search_path = public
as $$
declare
  result public.resurrections;
  current_status public.idea_status;
begin
  select status into current_status
  from public.ideas
  where id = source_idea_id
  for update;

  if current_status is distinct from 'buried' then
    raise exception 'Esta idea ya ha sido resucitada o no existe';
  end if;

  insert into public.resurrections (idea_id, title, pitch, author_name, creator_session_id)
  values (source_idea_id, trim(resurrection_title), trim(resurrection_pitch),
          trim(resurrection_author_name), resurrection_session_id)
  returning * into result;

  update public.ideas
  set status = 'resurrected', resurrection_count = resurrection_count + 1
  where id = source_idea_id;

  return result;
end;
$$;

alter table public.ideas enable row level security;
alter table public.resurrections enable row level security;
alter table public.reactions enable row level security;

create policy "ideas are public to read"
  on public.ideas for select using (true);
create policy "anyone can bury an idea"
  on public.ideas for insert with check (true);

create policy "resurrections are public to read"
  on public.resurrections for select using (true);
create policy "anyone can propose a resurrection"
  on public.resurrections for insert with check (true);

create policy "reactions are public to read"
  on public.reactions for select using (true);
create policy "anyone can react"
  on public.reactions for insert with check (true);
create policy "users can remove their reaction"
  on public.reactions for delete using (true);

grant usage on type public.idea_status to anon, authenticated;
grant usage on type public.reaction_type to anon, authenticated;
grant select, insert on public.ideas to anon, authenticated;
grant select, insert on public.resurrections to anon, authenticated;
grant select, insert, delete on public.reactions to anon, authenticated;
grant execute on function public.resurrect_idea(uuid, text, text, text, text) to anon, authenticated;
