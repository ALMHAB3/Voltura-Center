import test from "node:test";
import assert from "node:assert/strict";
import { configuredOwner, verifiedEmail } from "./admin-authorization";

test("only one configured owner is accepted; missing or team configuration fails closed", () => {
  assert.equal(configuredOwner(undefined), null);
  assert.equal(configuredOwner(" , "), null);
  assert.equal(configuredOwner("OWNER@EXAMPLE.COM "), "owner@example.com");
  assert.equal(configuredOwner("owner@example.com,other@example.com"), null);
});

test("only confirmed Supabase emails establish ownership or delegated access", () => {
  assert.equal(verifiedEmail("owner@example.com", null), null);
  assert.equal(verifiedEmail(null, "2026-10-01T00:00:00.000Z"), null);
  assert.equal(verifiedEmail(" STAFF@EXAMPLE.COM ", "2026-10-01T00:00:00.000Z"), "staff@example.com");
});
