export type AdminLockType = "pin" | "password";

export const ADMIN_LOCK_SESSION_KEY = "zoodi_admin_lock_session_v1";

export interface AdminLockSession {
  unlocked: boolean;
  lockVersion: string;
}

export interface AdminLockMeta {
  configured: boolean;
  lockType: AdminLockType;
  lockVersion: string;
  message?: string;
}

export interface AdminLockVerifyResponse {
  status: string;
  valid: boolean;
  configured?: boolean;
  lockType?: AdminLockType;
  lockVersion?: string;
  locked?: boolean;
  attemptsLeft?: number;
  message?: string;
}

export interface AdminLockUpdateResponse {
  status: string;
  lockType?: AdminLockType;
  lockVersion?: string;
  locked?: boolean;
  attemptsLeft?: number;
  message?: string;
}

export function normalizeLockType(value: unknown): AdminLockType {
  return String(value ?? "").trim().toLowerCase() === "pin"
    ? "pin"
    : "password";
}

export function normalizeLockMeta(raw: unknown): AdminLockMeta {
  const obj =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    configured: Boolean(obj.configured),
    lockType: normalizeLockType(obj.lockType),
    lockVersion: String(obj.lockVersion ?? "").trim(),
    ...(typeof obj.message === "string" && obj.message.trim()
      ? { message: obj.message.trim() }
      : {}),
  };
}

export function sanitizePinInput(value: string): string {
  return value.replace(/\D/g, "").slice(0, 6);
}

export function getLockScreenCopy(lockType: AdminLockType): {
  label: string;
  subtitle: string;
  placeholder: string;
  inputMode: "numeric" | "text";
  maxLength?: number;
  autoComplete: string;
} {
  if (lockType === "pin") {
    return {
      label: "Admin PIN",
      subtitle: "Enter your secret PIN to open the ZOODI Admin Dashboard.",
      placeholder: "Enter 4–6 digit PIN",
      inputMode: "numeric",
      maxLength: 6,
      autoComplete: "one-time-code",
    };
  }
  return {
    label: "Admin Password",
    subtitle: "Enter your secret password to open the ZOODI Admin Dashboard.",
    placeholder: "Enter admin password",
    inputMode: "text",
    autoComplete: "current-password",
  };
}

export function validatePasscodeForMode(
  value: string,
  mode: AdminLockType
): { valid: boolean; error?: string } {
  if (mode === "pin") {
    if (!/^\d{4,6}$/.test(value)) {
      return { valid: false, error: "PIN must be 4 to 6 digits." };
    }
    return { valid: true };
  }
  if (value.trim().length === 0 || value.length < 6) {
    return {
      valid: false,
      error: "Password must be at least 6 characters.",
    };
  }
  return { valid: true };
}

export function validateAdminLockUpdate(params: {
  currentPasscode: string;
  newPasscode: string;
  confirmPasscode: string;
  newMode: AdminLockType;
}): { valid: boolean; error?: string } {
  if (!params.currentPasscode.trim()) {
    return {
      valid: false,
      error: "Please enter your current PIN or password.",
    };
  }

  const formatCheck = validatePasscodeForMode(
    params.newPasscode,
    params.newMode
  );
  if (!formatCheck.valid) {
    return formatCheck;
  }

  if (params.newPasscode !== params.confirmPasscode) {
    return {
      valid: false,
      error:
        params.newMode === "pin"
          ? "New PIN and confirmation do not match."
          : "New password and confirmation do not match.",
    };
  }

  return { valid: true };
}

export function formatLockErrorMessage(response: {
  message?: string;
  locked?: boolean;
  attemptsLeft?: number;
}): string {
  const base =
    (typeof response.message === "string" && response.message.trim()) ||
    (response.locked
      ? "Too many failed attempts. Admin access is temporarily locked."
      : "Incorrect code. Please try again.");

  if (
    !response.locked &&
    typeof response.attemptsLeft === "number" &&
    Number.isFinite(response.attemptsLeft) &&
    response.attemptsLeft >= 0 &&
    !/attempt/i.test(base)
  ) {
    const noun = response.attemptsLeft === 1 ? "attempt" : "attempts";
    return `${base} (${response.attemptsLeft} ${noun} left)`;
  }

  return base;
}

export function shouldClearLockSession(
  stored: AdminLockSession | null,
  meta: { configured: boolean; lockVersion: string }
): boolean {
  if (!stored || !stored.unlocked) return true;
  if (!meta.configured) return true;
  if (!meta.lockVersion || !stored.lockVersion) return true;
  return stored.lockVersion !== meta.lockVersion;
}

function getDefaultSessionStorage(): Storage | null {
  try {
    return typeof window !== "undefined" ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

export function readAdminLockSession(
  storage: Storage | null = getDefaultSessionStorage()
): AdminLockSession | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(ADMIN_LOCK_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return null;
    const obj = parsed as Record<string, unknown>;
    if (obj.unlocked !== true) return null;
    const lockVersion = String(obj.lockVersion ?? "").trim();
    if (!lockVersion) return null;
    return { unlocked: true, lockVersion };
  } catch {
    return null;
  }
}

export function writeAdminLockSession(
  session: AdminLockSession,
  storage: Storage | null = getDefaultSessionStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(
      ADMIN_LOCK_SESSION_KEY,
      JSON.stringify({
        unlocked: Boolean(session.unlocked),
        lockVersion: String(session.lockVersion ?? "").trim(),
      })
    );
  } catch {
    // Ignore storage quota or private-browsing errors
  }
}

export function clearAdminLockSession(
  storage: Storage | null = getDefaultSessionStorage()
): void {
  if (!storage) return;
  try {
    storage.removeItem(ADMIN_LOCK_SESSION_KEY);
  } catch {
    // Ignore storage errors
  }
}
