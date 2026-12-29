create table if not exists public.profiles (
  user_id text primary key,
  handle text not null unique check (handle ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and length(handle) <= 32),
  site_description text not null default ''
);
alter table public.profiles enable row level security;

create table if not exists public.streaks (
  user_id text not null references public.profiles(user_id) on delete cascade,
  slug text not null check (length(slug) > 0 and length(slug) <= 64),
  count integer not null default 0,
  longest integer not null default 0,
  last_check_date date,
  longest_start_date date,
  longest_end_date date,
  timezone text not null default 'America/Chicago',
  description text not null default '',
  primary key (user_id, slug)
);
alter table public.streaks enable row level security;

create table if not exists public.check_ins (
  user_id text not null,
  slug text not null,
  checked_date date not null,
  primary key (user_id, slug, checked_date),
  foreign key (user_id, slug) references public.streaks(user_id, slug) on delete cascade
);
alter table public.check_ins enable row level security;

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
alter table public.streaks
  add column if not exists allow_undo boolean not null default false,
  add column if not exists undo_locked_through date;
