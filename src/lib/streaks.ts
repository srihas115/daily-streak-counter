import { database } from "./database";

export const DEFAULT_TIMEZONE = "America/Chicago";
const FIXED_MILESTONES = [1, 3, 7, 10, 14, 30, 60, 90, 100, 150, 200, 300, 365];

export type StreakRow = {
  user_id: string;
  allow_undo: boolean;
  undo_locked_through: string | null;
  slug: string;
  count: number;
  longest: number;
  last_check_date: string | null;
  longest_start_date: string | null;
  longest_end_date: string | null;
  timezone: string;
  description: string;
};

// IANA zone names double as "closest city" labels (America/Chicago,
// Asia/Kolkata, ...) and already encode each zone's own DST rules, so no
// separate daylight-saving handling is needed here.
export function todayInZone(timezone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(new Date());
}

// Both dates are YYYY-MM-DD strings for the same timezone, so UTC-midnight
// math gives exact calendar-day arithmetic without DST edge cases.
function daysBetween(dateStrA: string, dateStrB: string): number {
  const [ay, am, ad] = dateStrA.split("-").map(Number);
  const [by, bm, bd] = dateStrB.split("-").map(Number);
  const a = Date.UTC(ay, am - 1, ad);
  const b = Date.UTC(by, bm - 1, bd);
  return Math.round((b - a) / 86400000);
}

export function nextMilestone(count: number): number {
  for (const m of FIXED_MILESTONES) {
    if (m > count) return m;
  }
  let m = FIXED_MILESTONES[FIXED_MILESTONES.length - 1];
  while (m <= count) m += 100;
  return m;
}

function defaultRow(userId: string, slug: string): StreakRow {
  return {
    user_id: userId,
    allow_undo: false,
    undo_locked_through: null,
    slug,
    count: 0,
    longest: 0,
    last_check_date: null,
    longest_start_date: null,
    longest_end_date: null,
    timezone: DEFAULT_TIMEZONE,
    description: "",
  };
}

async function loadStreak(userId: string, slug: string): Promise<StreakRow> {
  const [row] = await database()`
    select * from public.streaks
    where user_id = ${userId} and slug = ${slug}
  `;
  return row ? (row as StreakRow) : defaultRow(userId, slug);
}

export type StreakDisplay = {
  slug: string;
  count: number;
  longest: number;
  allowUndo: boolean;
  canUndo: boolean;
  nextMilestone: number;
  longestStartDate: string | null;
  longestEndDate: string | null;
  longestOngoing: boolean;
  timezone: string;
  description: string;
};

// While the current run is tied with (or has just extended) the record, the
// record's "end date" is today, live — it only freezes once that run breaks.
function toDisplay(data: StreakRow, today: string): StreakDisplay {
  const longestOngoing = data.longest > 0 && data.count === data.longest;
  return {
    slug: data.slug,
    allowUndo: data.allow_undo,
    canUndo: data.allow_undo && data.last_check_date === today &&
      (!data.undo_locked_through || today > data.undo_locked_through),
    count: data.count,
    longest: data.longest,
    nextMilestone: nextMilestone(data.count),
    longestStartDate: data.longest_start_date,
    longestEndDate: longestOngoing ? today : data.longest_end_date,
    longestOngoing,
    timezone: data.timezone,
    description: data.description,
  };
}

export function displayStreak(row: StreakRow, today = todayInZone(row.timezone)) {
  const diff = row.last_check_date ? daysBetween(row.last_check_date, today) : Infinity;
  const current = diff > 1 ? { ...row, count: 0 } : row;
  return { ...toDisplay(current, today), checkedInToday: diff <= 0 };
}

export async function getStreakDisplay(userId: string, slug: string) {
  return displayStreak(await loadStreak(userId, slug));
}

export async function listUserStreaks(userId: string) {
  const rows = await database()`
    select * from public.streaks
    where user_id = ${userId}
    order by slug
  `;
  return rows.map((row) => displayStreak(row as StreakRow));
}

export async function checkIn(userId: string, slug: string): Promise<StreakDisplay> {
  const [row] = await database()`select * from public.check_in_streak(${userId}, ${slug})`;
  return displayStreak(row as StreakRow);
}

export async function setTimezone(userId: string, slug: string, timezone: string) {
  todayInZone(timezone);
  const [row] = await database()`
    insert into public.streaks (user_id, slug, timezone)
    values (${userId}, ${slug}, ${timezone})
    on conflict (user_id, slug) do update set timezone = excluded.timezone
    returning *
  `;
  return displayStreak(row as StreakRow);
}

export async function setDescription(userId: string, slug: string, description: string) {
  const [row] = await database()`
    insert into public.streaks (user_id, slug, description)
    values (${userId}, ${slug}, ${description})
    on conflict (user_id, slug) do update set description = excluded.description
    returning *
  `;
  return displayStreak(row as StreakRow);
}

// The DELETE and the history scan share a snapshot, so explicitly exclude
// the removed date. Prefer the newest run on ties, just like check_in_streak.
export const undoTodaySql = `
  with removed as (
    delete from public.check_ins c using public.streaks s
    where s.user_id = $1 and s.slug = $2
      and c.user_id = s.user_id and c.slug = s.slug
      and s.allow_undo
      and (s.undo_locked_through is null or c.checked_date > s.undo_locked_through)
      and c.checked_date = s.last_check_date
      and c.checked_date = (clock_timestamp() at time zone s.timezone)::date
    returning c.checked_date
  ), days as (
    select checked_date, checked_date - (row_number() over (order by checked_date))::int as run
    from public.check_ins
    where user_id = $1 and slug = $2 and checked_date < (select checked_date from removed)
  ), runs as (
    select min(checked_date) as first_day, max(checked_date) as last_day, count(*)::int as length
    from days group by run
  ), latest as (
    select * from runs order by last_day desc limit 1
  ), best as (
    select * from runs order by length desc, last_day desc limit 1
  )
  update public.streaks set
    count = coalesce((select length from latest), 0),
    last_check_date = (select last_day from latest),
    longest = coalesce((select length from best), 0),
    longest_start_date = (select first_day from best),
    longest_end_date = (select last_day from best)
  where user_id = $1 and slug = $2 and exists (select 1 from removed)
`;

export async function undoToday(userId: string, slug: string) {
  const sql = database();
  const [, , rows] = await sql.transaction([
    sql`select 1 from public.streaks where user_id = ${userId} and slug = ${slug} for update`,
    sql.query(undoTodaySql, [userId, slug]),
    sql`select * from public.streaks where user_id = ${userId} and slug = ${slug}`,
  ]);
  if (!rows.length) throw new Error("Streak not found");
  return displayStreak(rows[0] as StreakRow);
}

// Enabling undo only covers future check-ins. Keep the cutoff across time zone changes.
export const setAllowUndoSql = `
  insert into public.streaks as s (user_id, slug, allow_undo) values ($1, $2, $3)
  on conflict (user_id, slug) do update set
    allow_undo = excluded.allow_undo,
    undo_locked_through = case when s.allow_undo and excluded.allow_undo
      then s.undo_locked_through else greatest(s.undo_locked_through, s.last_check_date) end
  returning *
`;

export async function setAllowUndo(userId: string, slug: string, enabled: boolean) {
  const [row] = await database().query(setAllowUndoSql, [userId, slug, enabled]);
  return displayStreak(row as StreakRow);
}
