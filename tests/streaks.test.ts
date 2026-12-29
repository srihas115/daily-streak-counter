import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { setAllowUndoSql, undoTodaySql, displayStreak, nextMilestone, type StreakRow } from "../src/lib/streaks";

test("calendar days across DST and missed days leave stored records intact", () => {
  const row: StreakRow = {
    user_id: "u1",
    allow_undo: false,
    undo_locked_through: null,
    slug: "x",
    count: 3,
    longest: 3,
    last_check_date: "2026-03-07",
    longest_start_date: "2026-03-05",
    longest_end_date: "2026-03-07",
    description: "",
    timezone: "America/Chicago",
  };
  assert.equal(displayStreak(row, "2026-03-07").checkedInToday, true);
  assert.equal(displayStreak(row, "2026-03-08").count, 3);
  assert.equal(displayStreak(row, "2026-03-09").count, 0);
  assert.equal(row.count, 3);
  assert.equal(nextMilestone(365), 465);
});

test("multi-user schema isolates same slug across users and revokes anon", async () => {
  const db = new PGlite();
  try {
    const schema = readFileSync("db/schema.sql", "utf8");
    await db.exec("create role anon;");
    await db.exec(schema);
    await db.exec(`
      insert into public.profiles (user_id, handle) values ('u1', 'alice'), ('u2', 'bob');
    `);
    const check = async (userId: string, slug: string) =>
      (await db.query("select count, longest from public.check_in_streak($1, $2)", [userId, slug])).rows[0];

    assert.deepEqual(await check("u1", "morning"), { count: 1, longest: 1 });
    assert.deepEqual(await check("u1", "morning"), { count: 1, longest: 1 });
    assert.deepEqual(await check("u2", "morning"), { count: 1, longest: 1 });
    assert.equal((await db.query("select * from public.check_ins")).rows.length, 2);

    await db.query("delete from public.streaks where user_id = $1 and slug = $2", ["u1", "morning"]);
    assert.deepEqual((await db.query("select user_id from public.check_ins")).rows, [{ user_id: "u2" }]);

    await db.exec("set role anon");
    await assert.rejects(check("u1", "morning"), /permission denied/);
  } finally {
    await db.close();
  }
});

test("legacy single-owner upgrade preserves records and scopes them to owner", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create table public.streaks (
        slug text primary key,
        count integer not null default 0,
        longest integer not null default 0,
        last_check_date date,
        longest_start_date date,
        longest_end_date date,
        timezone text not null default 'America/Chicago',
        description text not null default ''
      );
      create table public.app_settings (
        id smallint primary key default 1 check (id = 1),
        site_description text not null default ''
      );
      insert into public.app_settings (id, site_description) values (1, 'My habits');
      create table public.check_ins (
        slug text references public.streaks(slug) on delete cascade,
        checked_date date not null,
        primary key (slug, checked_date)
      );
      insert into public.streaks (slug, count, longest, last_check_date, timezone)
        values ('morning', 3, 3, current_date - 1, 'UTC'), ('night', 4, 5, current_date - 3, 'UTC');
      insert into public.check_ins (slug, checked_date)
        values ('morning', current_date - 1), ('night', current_date - 3);
    `);

    const migration = readFileSync("db/migrate_multi_user.sql", "utf8");
    await db.exec(`
      select set_config('dsc.owner_user_id', 'owner-1', false);
      select set_config('dsc.owner_handle', 'srihas', false);
    `);
    await db.exec(migration);

    const profile = (await db.query("select user_id, handle, site_description from public.profiles")).rows[0];
    assert.deepEqual(profile, { user_id: "owner-1", handle: "srihas", site_description: "My habits" });

    const check = async (userId: string, slug: string) =>
      (await db.query("select count, longest from public.check_in_streak($1, $2)", [userId, slug])).rows[0];
    assert.deepEqual(await check("owner-1", "morning"), { count: 4, longest: 4 });
    assert.deepEqual(await check("owner-1", "night"), { count: 1, longest: 5 });

    // Second user with the same slug starts fresh without touching owner-1
    await db.exec("insert into public.profiles (user_id, handle) values ('user-2', 'alex')");
    assert.deepEqual(await check("user-2", "morning"), { count: 1, longest: 1 });
    assert.equal(
      ((await db.query("select count from public.streaks where user_id = 'owner-1' and slug = 'morning'")).rows[0] as { count: number }).count,
      4
    );
  } finally {
    await db.close();
  }
});

test("undo only today for the owner, restoring the prior best and allowing recheck", async () => {
  const db = new PGlite();
  try {
    await db.exec(readFileSync("db/schema.sql", "utf8"));
    await db.exec(`
      set time zone 'America/Chicago';
      insert into profiles(user_id, handle) values ('a','alice'),('b','bob');
      insert into streaks(user_id,slug,allow_undo) values ('a','walk',true);
      select check_in_streak('a','walk');
      select check_in_streak('b','walk');
    `);
    const undo = () => db.query(undoTodaySql, ["a", "walk"]);
    const stats = async () => (await db.query("select count, longest from streaks where user_id='a'")).rows[0];
    await undo();
    assert.deepEqual(await stats(), { count: 0, longest: 0 });
    assert.deepEqual((await db.query("select user_id from check_ins")).rows, [{ user_id: "b" }]);
    await db.exec(`
      insert into check_ins values ('a','walk',current_date-5),('a','walk',current_date-4),('a','walk',current_date-1);
      update streaks set count=1, longest=2, last_check_date=current_date-1 where user_id='a';
      select check_in_streak('a','walk');
    `);
    await undo();
    await undo();
    assert.deepEqual(await stats(), { count: 1, longest: 2 });
    assert.equal((await db.query<{ restored: boolean }>("select longest_end_date=current_date-4 as restored from streaks where user_id='a'")).rows[0].restored, true);
    await db.exec("select check_in_streak('a','walk')");
    assert.deepEqual(await stats(), { count: 2, longest: 2 });
  } finally {
    await db.close();
  }
});

test("undo is opt-in and cannot unlock an existing check-in", async () => {
  const db = new PGlite();
  try {
    await db.exec(readFileSync("db/schema.sql", "utf8"));
    await db.exec("insert into profiles(user_id,handle) values ('a','alice'); select check_in_streak('a','run')");
    const args = ["a", "run"];
    for (const enabled of [false, true, false, true]) {
      await db.query(setAllowUndoSql, [...args, enabled]);
      await db.query(undoTodaySql, args);
      assert.equal((await db.query("select * from check_ins")).rows.length, 1);
    }
    await db.exec("set time zone 'America/Chicago'; update check_ins set checked_date=current_date-1; update streaks set last_check_date=current_date-1, undo_locked_through=current_date-1; select check_in_streak('a','run')");
    await db.query(undoTodaySql, args);
    assert.deepEqual((await db.query("select checked_date=current_date-1 as yesterday from check_ins")).rows, [{yesterday:true}]);
  } finally {
    await db.close();
  }
});
