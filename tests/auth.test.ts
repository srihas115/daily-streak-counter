import test from "node:test";
import assert from "node:assert/strict";
import {
  isAllowedUser,
  authConfigured,
  sessionCookieOptions,
  normalizeEmail,
  validateNewPassword,
  normalizeHandle,
  generateTenDigitId,
  isTenDigitId,
  isValidSlug,
} from "../src/lib/session";

test("any verified user with an id is allowed when Neon Auth is configured", (t) => {
  const original = process.env.NEON_AUTH_BASE_URL;
  t.after(() => {
    if (original === undefined) delete process.env.NEON_AUTH_BASE_URL;
    else process.env.NEON_AUTH_BASE_URL = original;
  });
  delete process.env.NEON_AUTH_BASE_URL;
  assert.equal(authConfigured(), false);
  process.env.NEON_AUTH_BASE_URL = "https://example.invalid/auth";
  assert.equal(authConfigured(), true);
  assert.equal(isAllowedUser(null), false);
  assert.equal(isAllowedUser({ id: "u1", emailVerified: false }), false);
  assert.equal(isAllowedUser({ id: "", emailVerified: true }), false);
  assert.equal(isAllowedUser({ id: "u1", emailVerified: true }), true);
  assert.equal(isAllowedUser({ id: "u2", emailVerified: true }), true);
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

test("handle and slug helpers validate IDs and URL segments", () => {
  const idA = generateTenDigitId();
  const idB = generateTenDigitId();
  assert.equal(isTenDigitId(idA), true);
  assert.equal(isTenDigitId(idB), true);
  assert.notEqual(idA, idB);
  assert.equal(isTenDigitId("012345678"), false);
  assert.equal(isTenDigitId("srihas"), false);
  assert.equal(normalizeHandle("  Srihas "), "srihas");
  assert.equal(normalizeHandle(idA), idA);
  assert.equal(normalizeHandle("api"), null);
  assert.equal(normalizeHandle("bad handle"), null);
  assert.equal(normalizeHandle("-leading"), null);
  assert.equal(isValidSlug("morning-walk"), true);
  assert.equal(isValidSlug("Bad/Slug"), false);
});
