import test from "node:test";
import assert from "node:assert/strict";
import { isOwner, authConfigured } from "../src/lib/session";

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

