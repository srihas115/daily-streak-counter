import test from "node:test";
import assert from "node:assert/strict";
import { isOwner, authConfigured, sessionCookieOptions, normalizeEmail, validateNewPassword } from "../src/lib/session";

test("only the configured, confirmed owner can write", (t) => {
  const original = process.env.OWNER_USER_ID;
  t.after(() => {
    if (original === undefined) delete process.env.OWNER_USER_ID;
    else process.env.OWNER_USER_ID = original;
  });
  const owner = { id: "owner", emailVerified: true };
  delete process.env.OWNER_USER_ID;
  assert.equal(authConfigured(), false);
  assert.equal(isOwner(owner), false);
  process.env.OWNER_USER_ID = owner.id;
  assert.equal(isOwner(null), false);
  assert.equal(isOwner({ id: owner.id, emailVerified: false }), false);
  assert.equal(isOwner({ ...owner, id: "other" }), false);
  assert.equal(isOwner(owner), true);
});

test("session cookie attributes match across dev and production", () => {
  assert.deepEqual(sessionCookieOptions(true), {
    path: "/",
    secure: true,
    httpOnly: true,
    sameSite: "none",
  });
  assert.deepEqual(sessionCookieOptions(false), {
    path: "/",
    secure: false,
    httpOnly: true,
    sameSite: "lax",
  });
});

test("normalizeEmail and validateNewPassword enforce reset constraints", () => {
  assert.equal(normalizeEmail("  User@Example.COM "), "user@example.com");
  assert.equal(normalizeEmail(""), null);
  assert.equal(normalizeEmail("not-an-email"), null);
  assert.equal(normalizeEmail("a@b"), null);
  assert.equal(validateNewPassword("short"), "Use at least 12 characters.");
  assert.equal(validateNewPassword("a".repeat(129)), "Use 128 characters or fewer.");
  assert.equal(validateNewPassword("a-strong-password-123"), null);
});

