create extension if not exists pgcrypto;
create table if not exists public.profiles(id uuid primary key references auth.users(id) on delete cascade,username text unique not null check(char_length(username) between 3 and 24),avatar text,bio text not null default '' check(char_length(bio)<=160),created_at timestamptz not null default now());
create table if not exists public.scripts(id uuid primary key default gen_random_uuid(),title text not null check(char_length(title) between 4 and 80),description text not null check(char_length(description) between 20 and 1000),source_code text not null check(octet_length(source_code)<=100000),game_name text not null,category text not null,thumbnail text,author_id uuid not null references public.profiles(id) on delete cascade,views bigint not null default 0 check(views>=0),copy_count bigint not null default 0 check(copy_count>=0),version text not null default '1.0.0',visibility text not null default 'public' check(visibility in ('public','private')),created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create table if not exists public.comments(id uuid primary key default gen_random_uuid(),script_id uuid not null references public.scripts(id) on delete cascade,user_id uuid not null references public.profiles(id) on delete cascade,content text not null check(char_length(content) between 1 and 500),created_at timestamptz not null default now());
create table if not exists public.favorites(id uuid primary key default gen_random_uuid(),user_id uuid not null references public.profiles(id) on delete cascade,script_id uuid not null references public.scripts(id) on delete cascade,created_at timestamptz not null default now(),unique(user_id,script_id));
create table if not exists public.reports(id uuid primary key default gen_random_uuid(),script_id uuid not null references public.scripts(id) on delete cascade,reporter_id uuid not null references public.profiles(id) on delete cascade,reason text not null check(char_length(reason) between 3 and 500),created_at timestamptz not null default now());
create index if not exists scripts_public_updated on public.scripts(visibility,updated_at desc);
create index if not exists scripts_author on public.scripts(author_id);
create index if not exists comments_script on public.comments(script_id,created_at desc);
alter table public.profiles enable row level security;alter table public.scripts enable row level security;alter table public.comments enable row level security;alter table public.favorites enable row level security;alter table public.reports enable row level security;
create policy "Users read own private profile record" on public.profiles for select using(auth.uid()=id);
create policy "Users create own profile" on public.profiles for insert to authenticated with check(auth.uid()=id);
create policy "Users update own profile" on public.profiles for update to authenticated using(auth.uid()=id) with check(auth.uid()=id);
create policy "Public scripts or owner" on public.scripts for select using(visibility='public' or auth.uid()=author_id);
create policy "Create own scripts" on public.scripts for insert to authenticated with check(auth.uid()=author_id);
create policy "Update own scripts" on public.scripts for update to authenticated using(auth.uid()=author_id) with check(auth.uid()=author_id);
create policy "Delete own scripts" on public.scripts for delete to authenticated using(auth.uid()=author_id);
create policy "Read public comments" on public.comments for select using(exists(select 1 from public.scripts s where s.id=script_id and s.visibility='public'));
create policy "Create own comments" on public.comments for insert to authenticated with check(auth.uid()=user_id and exists(select 1 from public.scripts s where s.id=script_id and s.visibility='public'));
create policy "Delete own comments" on public.comments for delete to authenticated using(auth.uid()=user_id);
create policy "Read own favorites" on public.favorites for select to authenticated using(auth.uid()=user_id);
create policy "Add own favorites" on public.favorites for insert to authenticated with check(auth.uid()=user_id);
create policy "Remove own favorites" on public.favorites for delete to authenticated using(auth.uid()=user_id);
create policy "Read own reports" on public.reports for select to authenticated using(auth.uid()=reporter_id);
create policy "Create own reports" on public.reports for insert to authenticated with check(auth.uid()=reporter_id);
-- Email remains in Supabase Auth (auth.users) and is intentionally not duplicated into the public profile table.
-- Production: add rate limits, moderation and storage bucket policies; use trusted RPCs for counters.



