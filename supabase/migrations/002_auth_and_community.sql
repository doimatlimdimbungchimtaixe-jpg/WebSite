-- Apply after 001_initial_schema.sql in the Supabase SQL Editor.
alter table public.scripts add column if not exists tags text[] not null default '{}';

-- Public profile fields contain no email or private account data.
drop policy if exists "Users read own private profile record" on public.profiles;
drop policy if exists "Public creator profiles" on public.profiles;
create policy "Public creator profiles" on public.profiles for select using (true);

-- Create a safe public profile automatically after signup.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  chosen_username text;
  base_username text;
begin
  base_username := lower(regexp_replace(coalesce(new.raw_user_meta_data ->> 'username', split_part(coalesce(new.email, 'creator'), '@', 1)), '[^a-zA-Z0-9_.-]', '', 'g'));
  base_username := left(base_username, 24);
  if char_length(base_username) < 3 then base_username := 'creator'; end if;
  chosen_username := base_username;
  if exists(select 1 from public.profiles p where p.username = chosen_username) then
    chosen_username := left(base_username, 15) || '_' || left(replace(new.id::text, '-', ''), 8);
  end if;
  insert into public.profiles (id, username, bio)
  values (new.id, chosen_username, '')
  on conflict (id) do nothing;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

-- Backfill profiles for users who signed up before this migration.
insert into public.profiles (id, username, bio)
select u.id, 'member_' || left(replace(u.id::text, '-', ''), 12), ''
from auth.users u
where not exists(select 1 from public.profiles p where p.id = u.id)
on conflict (id) do nothing;

-- Keep updated_at trustworthy when creators edit their scripts.
create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end;
$$;
drop trigger if exists scripts_set_updated_at on public.scripts;
create trigger scripts_set_updated_at before update on public.scripts
for each row execute procedure public.set_updated_at();

-- Atomic counters cannot be used to edit arbitrary script fields.
create or replace function public.increment_script_counter(script_id uuid, counter_name text)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if counter_name not in ('views', 'copy_count') then raise exception 'Invalid counter'; end if;
  update public.scripts
  set views = case when counter_name = 'views' then views + 1 else views end,
      copy_count = case when counter_name = 'copy_count' then copy_count + 1 else copy_count end
  where id = script_id and visibility = 'public';
end;
$$;
revoke all on function public.increment_script_counter(uuid, text) from public;
grant execute on function public.increment_script_counter(uuid, text) to anon, authenticated;

-- Favorites and reports must point to public scripts.
drop policy if exists "Add own favorites" on public.favorites;
create policy "Add own favorites" on public.favorites for insert to authenticated
with check (auth.uid() = user_id and exists(select 1 from public.scripts s where s.id = script_id and s.visibility = 'public'));
drop policy if exists "Create own reports" on public.reports;
create policy "Create own reports" on public.reports for insert to authenticated
with check (auth.uid() = reporter_id and exists(select 1 from public.scripts s where s.id = script_id and s.visibility = 'public'));

-- Explicit grants complement RLS. RLS remains the row-level security boundary.
grant usage on schema public to anon, authenticated;
revoke all on public.profiles, public.scripts, public.comments, public.favorites, public.reports from anon, authenticated;
grant select on public.profiles, public.scripts, public.comments to anon, authenticated;
grant update (username, avatar, bio) on public.profiles to authenticated;
grant insert (title, description, source_code, game_name, category, thumbnail, author_id, version, visibility, tags) on public.scripts to authenticated;
grant update (title, description, source_code, game_name, category, thumbnail, version, visibility, tags) on public.scripts to authenticated;
grant delete on public.scripts to authenticated;
grant insert, delete on public.comments to authenticated;
grant select, insert, delete on public.favorites to authenticated;
grant select, insert on public.reports to authenticated;
