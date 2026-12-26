import { neon, types } from "@neondatabase/serverless";

// Keep SQL dates as calendar strings independent of the server's timezone.
types.setTypeParser(1082, value => value);

export function database() {
  if (!process.env.DATABASE_URL) throw new Error("Missing DATABASE_URL");
  return neon(process.env.DATABASE_URL);
}
