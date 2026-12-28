import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getAdminEmails, isAdminUser } from "../config.ts";

describe("isAdminUser and getAdminEmails", () => {
  it("returns empty array when env value is missing or blank", () => {
    assert.deepEqual(getAdminEmails(""), []);
    assert.deepEqual(getAdminEmails("   ,  , "), []);
  });

  it("parses, trims, lowercases, and deduplicates comma-separated emails", () => {
    assert.deepEqual(
      getAdminEmails(" Owner@Zoodi.in , manager@zoodi.in, owner@zoodi.in "),
      ["owner@zoodi.in", "manager@zoodi.in"]
    );
  });

  it("strictly requires verified matching email and rejects all others", () => {
    const env = "admin@zoodi.in, second@zoodi.in";
    assert.equal(isAdminUser(null, env), false);
    assert.equal(isAdminUser({ email: null, emailVerified: true }, env), false);
    assert.equal(
      isAdminUser({ email: "admin@zoodi.in", emailVerified: false }, env),
      false
    );
    assert.equal(
      isAdminUser({ email: "admin@zoodi.in" }, env),
      false
    );
    assert.equal(
      isAdminUser({ email: "customer@example.com", emailVerified: true }, env),
      false
    );
    assert.equal(
      isAdminUser({ email: " Admin@ZOODI.in ", emailVerified: true }, env),
      true
    );
    assert.equal(
      isAdminUser({ email: "admin@zoodi.in", emailVerified: true }, ""),
      false
    );
  });
});
