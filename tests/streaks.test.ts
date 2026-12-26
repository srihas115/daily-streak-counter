import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { displayStreak, nextMilestone, type StreakRow } from "../src/lib/streaks";

test("calendar days across DST and missed days leave stored records intact", () => {
  const row: StreakRow = { slug: "x", count: 3, longest: 3, last_check_date: "2026-03-07",
    longest_start_date: "2026-03-05", longest_end_date: "2026-03-07",
    description: "", timezone: "America/Chicago" };
  assert.equal(displayStreak(row, "2026-03-07").checkedInToday, true);
  assert.equal(displayStreak(row, "2026-03-08").count, 3);
  assert.equal(displayStreak(row, "2026-03-09").count, 0);
  assert.equal(row.count, 3);
  assert.equal(nextMilestone(365), 465);
});

test("upgrade preserves records, logs once per day and resets after a gap", async () => {
  const db = new PGlite();
  try {
    const schema = readFileSync("db/schema.sql", "utf8");
    const split = schema.indexOf("create table if not exists public.check_ins");
    const upgrade = schema.slice(split);
    await db.exec("create role anon;");
    await db.exec(schema.slice(0, split));
    await db.exec(`insert into streaks(slug, count, longest, last_check_date, timezone)
      values ('a', 3, 3, current_date - 1, 'UTC'), ('b', 4, 5, current_date - 3, 'UTC')`);
    await db.exec(upgrade);
    const check = async (slug: string) => (await db.query(
      "select count, longest from check_in_streak($1)", [slug])).rows[0];
    assert.deepEqual(await check("a"), { count: 4, longest: 4 });
    assert.deepEqual(await check("a"), { count: 4, longest: 4 });
    assert.deepEqual(await check("b"), { count: 1, longest: 5 });
    assert.deepEqual(await check("new"), { count: 1, longest: 1 });
    assert.equal((await db.query("select * from check_ins")).rows.length, 5);
    await db.exec("set role anon");
    await assert.rejects(check("new"), /permission denied/);
  } finally {
    await db.close();
  }
});
