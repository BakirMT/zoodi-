import test from "node:test";
import assert from "node:assert/strict";
import {
  buildProfileStorageKey,
  filterCustomerOrders,
  getUserInitials,
  isAdminRoute,
  mapFirebaseAuthError,
} from "./authUtils";
import { normalizeOrderRecord } from "./adminUtils";

test("isAdminRoute detects /admin with optional trailing slash or casing", () => {
  assert.equal(isAdminRoute("/admin"), true);
  assert.equal(isAdminRoute("/admin/"), true);
  assert.equal(isAdminRoute("/ADMIN"), true);
  assert.equal(isAdminRoute("/"), false);
  assert.equal(isAdminRoute("/products"), false);
});

test("getUserInitials computes dynamic initials without hardcoded fallback", () => {
  assert.equal(getUserInitials("Arjun Nair", "a@example.com"), "AN");
  assert.equal(getUserInitials("  Mohammed   Bakir   Malik  ", "m@example.com"), "MM");
  assert.equal(getUserInitials("Zoodi", "z@example.com"), "ZO");
  assert.equal(getUserInitials("A", "a@example.com"), "A");
  assert.equal(getUserInitials(null, "bakir@zoodi.in"), "B");
  assert.equal(getUserInitials("   ", "arjun@example.com"), "A");
  assert.equal(getUserInitials("", ""), "");
});

test("mapFirebaseAuthError returns human-friendly messages", () => {
  assert.match(
    mapFirebaseAuthError({ code: "auth/invalid-credential" }),
    /incorrect email or password/i
  );
  assert.match(
    mapFirebaseAuthError({ code: "auth/unauthorized-domain" }),
    /authorized domains/i
  );
  assert.match(
    mapFirebaseAuthError({ code: "auth/weak-password" }),
    /6 characters/i
  );
});

test("filterCustomerOrders matches by last 10 phone digits or local Order ID", () => {
  const orders = [
    normalizeOrderRecord({
      orderId: "ZD-101",
      phone: "+91 98765 43210",
      total: 400,
    }),
    normalizeOrderRecord({
      orderId: "ZD-102",
      phone: "9111122222",
      total: 800,
    }),
    normalizeOrderRecord({
      orderId: "ZD-103",
      phone: "9000000000",
      total: 1200,
    }),
  ];

  const matched = filterCustomerOrders(orders, "9876543210", ["ZD-102"]);
  assert.deepEqual(
    matched.map((o) => o.orderId),
    ["ZD-101", "ZD-102"]
  );
  assert.equal(buildProfileStorageKey("u123"), "zoodi_profile_u123");
});
