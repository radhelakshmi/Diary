-- The Diary Archive — Supabase schema
-- Run in Supabase SQL Editor as project owner.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  role text not null default 'reader' check (role in ('author','reader')),
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, role)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email,'@',1)), 'reader')
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

create table if not exists public.diaries (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  subtitle text,
  volume_label text,
  description text,
  cover_url text,
  start_date date,
  end_date date,
  status text not null default 'draft' check (status in ('draft','published')),
  sort_order integer not null default 0,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.chapters (
  id uuid primary key default gen_random_uuid(),
  diary_id uuid not null references public.diaries(id) on delete cascade,
  chapter_number integer not null default 1,
  title text not null,
  subtitle text,
  chapter_date date,
  location text,
  status text not null default 'draft' check (status in ('draft','published')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (diary_id, chapter_number)
);

create table if not exists public.stories (
  id uuid primary key default gen_random_uuid(),
  chapter_id uuid not null unique references public.chapters(id) on delete cascade,
  content_html text not null default '',
  word_count integer not null default 0,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);

create table if not exists public.bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  chapter_id uuid not null references public.chapters(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(user_id, chapter_id)
);

create table if not exists public.reading_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  chapter_id uuid not null references public.chapters(id) on delete cascade,
  progress_percent integer not null default 0 check (progress_percent between 0 and 100),
  updated_at timestamptz not null default now(),
  primary key(user_id, chapter_id)
);

create table if not exists public.story_versions (
  id uuid primary key default gen_random_uuid(),
  chapter_id uuid not null references public.chapters(id) on delete cascade,
  content_html text not null,
  saved_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create or replace function public.is_author()
returns boolean language sql stable security definer set search_path = public
as $$
  select exists(select 1 from public.profiles where id = auth.uid() and role = 'author');
$$;

alter table public.profiles enable row level security;
alter table public.diaries enable row level security;
alter table public.chapters enable row level security;
alter table public.stories enable row level security;
alter table public.bookmarks enable row level security;
alter table public.reading_progress enable row level security;
alter table public.story_versions enable row level security;

drop policy if exists "profile self read" on public.profiles;
create policy "profile self read" on public.profiles for select to authenticated using (id = auth.uid() or public.is_author());
drop policy if exists "profile author update" on public.profiles;
create policy "profile author update" on public.profiles for update to authenticated using (public.is_author()) with check (public.is_author());

drop policy if exists "published diaries or author" on public.diaries;
create policy "published diaries or author" on public.diaries for select to authenticated using (status = 'published' or public.is_author());
drop policy if exists "author manages diaries" on public.diaries;
create policy "author manages diaries" on public.diaries for all to authenticated using (public.is_author()) with check (public.is_author());

drop policy if exists "published chapters or author" on public.chapters;
create policy "published chapters or author" on public.chapters for select to authenticated using (
  public.is_author() or (status = 'published' and exists(select 1 from public.diaries d where d.id = diary_id and d.status = 'published'))
);
drop policy if exists "author manages chapters" on public.chapters;
create policy "author manages chapters" on public.chapters for all to authenticated using (public.is_author()) with check (public.is_author());

drop policy if exists "published stories or author" on public.stories;
create policy "published stories or author" on public.stories for select to authenticated using (
  public.is_author() or exists(select 1 from public.chapters c join public.diaries d on d.id = c.diary_id where c.id = chapter_id and c.status = 'published' and d.status = 'published')
);
drop policy if exists "author manages stories" on public.stories;
create policy "author manages stories" on public.stories for all to authenticated using (public.is_author()) with check (public.is_author());

drop policy if exists "users manage own bookmarks" on public.bookmarks;
create policy "users manage own bookmarks" on public.bookmarks for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "users manage own progress" on public.reading_progress;
create policy "users manage own progress" on public.reading_progress for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "author reads versions" on public.story_versions;
create policy "author reads versions" on public.story_versions for select to authenticated using (public.is_author());
drop policy if exists "author inserts versions" on public.story_versions;
create policy "author inserts versions" on public.story_versions for insert to authenticated with check (public.is_author());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('diary-media', 'diary-media', false, 10485760, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do nothing;

drop policy if exists "authenticated view diary media" on storage.objects;
create policy "authenticated view diary media" on storage.objects for select to authenticated using (bucket_id = 'diary-media');
drop policy if exists "author uploads diary media" on storage.objects;
create policy "author uploads diary media" on storage.objects for insert to authenticated with check (bucket_id = 'diary-media' and public.is_author());
drop policy if exists "author updates diary media" on storage.objects;
create policy "author updates diary media" on storage.objects for update to authenticated using (bucket_id = 'diary-media' and public.is_author()) with check (bucket_id = 'diary-media' and public.is_author());
drop policy if exists "author deletes diary media" on storage.objects;
create policy "author deletes diary media" on storage.objects for delete to authenticated using (bucket_id = 'diary-media' and public.is_author());

-- Promote the intended author after creating their Auth account:
-- update public.profiles set role='author' where id='AUTH-USER-UUID';
