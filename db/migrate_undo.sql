alter table public.streaks
  add column if not exists allow_undo boolean not null default false,
  add column if not exists undo_locked_through date;
