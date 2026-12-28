import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  ADMIN_LOCK_SESSION_KEY,
  clearAdminLockSession,
  formatLockErrorMessage,
  getLockScreenCopy,
  normalizeLockMeta,
  readAdminLockSession,
  sanitizePinInput,
  shouldClearLockSession,
  validateAdminLockUpdate,
  validatePasscodeForMode,
  writeAdminLockSession,
} from "./adminLockUtils";

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (key: string) => map.get(key) ?? null,
    key: (index: number) => Array.from(map.keys())[index] ?? null,
    removeItem: (key: string) => {
      map.delete(key);
    },
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  };
}

describe("adminLockUtils", () => {
  it("normalizes lock metadata strictly", () => {
    assert.deepEqual(
      normalizeLockMeta({
        configured: true,
        lockType: "pin",
        lockVersion: "v42",
      }),
      { configured: true, lockType: "pin", lockVersion: "v42" }
    );

    assert.deepEqual(
      normalizeLockMeta({
        configured: false,
        lockType: "unexpected",
        lockVersion: "",
      }),
      { configured: false, lockType: "password", lockVersion: "" }
    );
  });

  it("sanitizes PIN input to digits only with max 6 characters", () => {
    assert.equal(sanitizePinInput("12a3-4 5678"), "123456");
    assert.equal(sanitizePinInput("abcd"), "");
  });

  it("returns exact lock screen copy for PIN and password modes", () => {
    const pinCopy = getLockScreenCopy("pin");
    assert.equal(pinCopy.label, "Admin PIN");
    assert.equal(
      pinCopy.subtitle,
      "Enter your secret PIN to open the ZOODI Admin Dashboard."
    );
    assert.equal(pinCopy.inputMode, "numeric");
    assert.equal(pinCopy.maxLength, 6);

    const pwCopy = getLockScreenCopy("password");
    assert.equal(pwCopy.label, "Admin Password");
    assert.equal(
      pwCopy.subtitle,
      "Enter your secret password to open the ZOODI Admin Dashboard."
    );
    assert.equal(pwCopy.inputMode, "text");
    assert.equal(pwCopy.maxLength, undefined);
  });

  it("validates PIN (4-6 digits) and password (6+ chars)", () => {
    assert.equal(validatePasscodeForMode("123", "pin").valid, false);
    assert.equal(validatePasscodeForMode("1234", "pin").valid, true);
    assert.equal(validatePasscodeForMode("123456", "pin").valid, true);
    assert.equal(validatePasscodeForMode("1234567", "pin").valid, false);
    assert.equal(validatePasscodeForMode("12ab", "pin").valid, false);

    assert.equal(validatePasscodeForMode("abc12", "password").valid, false);
    assert.equal(validatePasscodeForMode("      ", "password").valid, false);
    assert.equal(validatePasscodeForMode("secret1", "password").valid, true);
  });

  it("validates lock update form fields and matching confirmation", () => {
    assert.equal(
      validateAdminLockUpdate({
        currentPasscode: "",
        newPasscode: "1234",
        confirmPasscode: "1234",
        newMode: "pin",
      }).valid,
      false
    );

    assert.equal(
      validateAdminLockUpdate({
        currentPasscode: "9999",
        newPasscode: "1234",
        confirmPasscode: "1235",
        newMode: "pin",
      }).valid,
      false
    );

    assert.equal(
      validateAdminLockUpdate({
        currentPasscode: "9999",
        newPasscode: "short",
        confirmPasscode: "short",
        newMode: "password",
      }).valid,
      false
    );

    assert.equal(
      validateAdminLockUpdate({
        currentPasscode: "1234",
        newPasscode: "newSecret!",
        confirmPasscode: "newSecret!",
        newMode: "password",
      }).valid,
      true
    );
  });

  it("formats backend error messages including attempts left without duplication", () => {
    assert.equal(
      formatLockErrorMessage({ message: "Wrong PIN", attemptsLeft: 3 }),
      "Wrong PIN (3 attempts left)"
    );
    assert.equal(
      formatLockErrorMessage({
        message: "Wrong PIN. 2 attempts remaining.",
        attemptsLeft: 2,
      }),
      "Wrong PIN. 2 attempts remaining."
    );
    assert.equal(
      formatLockErrorMessage({
        locked: true,
        message: "Locked for 15 minutes.",
        attemptsLeft: 0,
      }),
      "Locked for 15 minutes."
    );
    assert.equal(
      formatLockErrorMessage({ message: "Wrong code", attemptsLeft: 1 }),
      "Wrong code (1 attempt left)"
    );
  });

  it("invalidates session when lockVersion changes or lock is unconfigured", () => {
    assert.equal(
      shouldClearLockSession(
        { unlocked: true, lockVersion: "v1" },
        { configured: true, lockVersion: "v1" }
      ),
      false
    );
    assert.equal(
      shouldClearLockSession(
        { unlocked: true, lockVersion: "v1" },
        { configured: true, lockVersion: "v2" }
      ),
      true
    );
    assert.equal(
      shouldClearLockSession(
        { unlocked: true, lockVersion: "v1" },
        { configured: false, lockVersion: "v1" }
      ),
      true
    );
    assert.equal(
      shouldClearLockSession(null, { configured: true, lockVersion: "v1" }),
      true
    );
  });

  it("reads, writes, and clears sessionStorage cleanly without storing passcodes", () => {
    const storage = createMemoryStorage();
    assert.equal(readAdminLockSession(storage), null);

    writeAdminLockSession({ unlocked: true, lockVersion: "ver-9" }, storage);
    const raw = storage.getItem(ADMIN_LOCK_SESSION_KEY);
    assert.equal(raw, JSON.stringify({ unlocked: true, lockVersion: "ver-9" }));
    assert.deepEqual(readAdminLockSession(storage), {
      unlocked: true,
      lockVersion: "ver-9",
    });

    clearAdminLockSession(storage);
    assert.equal(readAdminLockSession(storage), null);
  });
});
