-- Upgrade a single-owner database to per-user profiles and streaks.
-- Set the existing owner's user_id and handle in the transaction before running:
--   select set_config('dsc.owner_user_id', '<user-id>', true);
--   select set_config('dsc.owner_handle', '<handle>', true);

create table if not exists public.profiles (
  user_id text primary key,
  handle text not null unique check (handle ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and length(handle) <= 32),
  site_description text not null default ''
);
alter table public.profiles enable row level security;

insert into public.profiles (user_id, handle, site_description)
select
  current_setting('dsc.owner_user_id'),
  current_setting('dsc.owner_handle'),
  coalesce((select site_description from public.app_settings where id = 1), '')
on conflict (user_id) do nothing;

alter table public.check_ins drop constraint if exists check_ins_slug_fkey;
alter table public.check_ins drop constraint if exists check_ins_pkey;
alter table public.streaks drop constraint if exists streaks_pkey;

alter table public.streaks add column if not exists user_id text;
update public.streaks set user_id = current_setting('dsc.owner_user_id') where user_id is null;
alter table public.streaks alter column user_id set not null;
alter table public.streaks add primary key (user_id, slug);
alter table public.streaks
  add constraint streaks_user_id_fkey foreign key (user_id) references public.profiles(user_id) on delete cascade;

alter table public.check_ins add column if not exists user_id text;
update public.check_ins set user_id = current_setting('dsc.owner_user_id') where user_id is null;
alter table public.check_ins alter column user_id set not null;
alter table public.check_ins add primary key (user_id, slug, checked_date);
alter table public.check_ins
  add constraint check_ins_user_slug_fkey foreign key (user_id, slug) references public.streaks(user_id, slug) on delete cascade;

drop function if exists public.check_in_streak(text);

create or replace function public.check_in_streak(p_user_id text, p_slug text)
returns public.streaks language plpgsql security invoker set search_path = '' as $$
declare
  s public.streaks;
  local_day date;
  n integer;
begin
  insert into public.streaks (user_id, slug) values (p_user_id, p_slug) on conflict do nothing;
  select * into strict s from public.streaks where user_id = p_user_id and slug = p_slug for update;
  local_day := (clock_timestamp() at time zone s.timezone)::date;
  if s.last_check_date >= local_day then return s; end if;
  n := case when s.last_check_date = local_day - 1 then s.count + 1 else 1 end;
  insert into public.check_ins (user_id, slug, checked_date) values (p_user_id, p_slug, local_day);
  update public.streaks set count = n, last_check_date = local_day,
    longest = greatest(n, s.longest),
    longest_start_date = case when n >= s.longest then local_day - (n - 1) else s.longest_start_date end,
    longest_end_date = case when n >= s.longest then local_day else s.longest_end_date end
    where user_id = p_user_id and slug = p_slug returning * into s;
  return s;
end;
$$;
revoke execute on function public.check_in_streak(text, text) from public;
