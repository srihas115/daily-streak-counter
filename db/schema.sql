create table if not exists streaks (
  slug text primary key,
  count integer not null default 0,
  longest integer not null default 0,
  last_check_date date,
  longest_start_date date,
  longest_end_date date,
  timezone text not null default 'America/Chicago',
  description text not null default ''
);

alter table streaks enable row level security;
create table if not exists app_settings (
  id smallint primary key default 1 check (id = 1),
  site_description text not null default ''
);
insert into app_settings (id) values (1) on conflict (id) do nothing;

alter table app_settings enable row level security;
create table if not exists public.check_ins (
  slug text references public.streaks(slug) on delete cascade,
  checked_date date not null,
  primary key (slug, checked_date)
);
alter table public.check_ins enable row level security;

-- Preserve known dates only. Older runs cannot be reconstructed reliably.
insert into public.check_ins (slug, checked_date)
select slug, last_check_date from public.streaks where last_check_date is not null
on conflict do nothing;

create or replace function public.check_in_streak(p_slug text)
returns public.streaks language plpgsql security invoker set search_path = '' as $$
declare
  s public.streaks;
  local_day date;
  n integer;
begin
  insert into public.streaks (slug) values (p_slug) on conflict do nothing;
  select * into strict s from public.streaks where slug = p_slug for update;
  local_day := (clock_timestamp() at time zone s.timezone)::date;
  if s.last_check_date >= local_day then return s; end if;
  n := case when s.last_check_date = local_day - 1 then s.count + 1 else 1 end;
  insert into public.check_ins values (p_slug, local_day);
  update public.streaks set count = n, last_check_date = local_day,
    longest = greatest(n, s.longest),
    longest_start_date = case when n >= s.longest then local_day - (n - 1) else s.longest_start_date end,
    longest_end_date = case when n >= s.longest then local_day else s.longest_end_date end
    where slug = p_slug returning * into s;
  return s;
end;
$$;
revoke execute on function public.check_in_streak(text) from public;
