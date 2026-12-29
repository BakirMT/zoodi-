/**
 * Safe OneSignal Web Push SDK v16 wrapper.
 * Reads ONLY the public App ID from `import.meta.env.VITE_ONESIGNAL_APP_ID`.
 * Never hardcodes REST API keys or secrets.
 */

export type NotificationStatus =
  | "enabled"
  | "blocked"
  | "default"
  | "unconfigured"
  | "unsupported";

interface OneSignalInstance {
  init: (options: Record<string, unknown>) => Promise<void>;
  login: (externalId: string) => Promise<void>;
  logout: () => Promise<void>;
  Notifications?: {
    permission?: boolean;
    permissionNative?: NotificationPermission;
    requestPermission: () => Promise<void>;
  };
  User?: {
    PushSubscription?: {
      optedIn?: boolean;
      optIn?: () => Promise<void>;
    };
  };
}

declare global {
  interface Window {
    OneSignalDeferred?: Array<(oneSignal: OneSignalInstance) => void | Promise<void>>;
    OneSignal?: OneSignalInstance;
  }
}

let initCalled = false;

export function getOneSignalAppId(): string {
  try {
    return String(import.meta.env.VITE_ONESIGNAL_APP_ID ?? "").trim();
  } catch {
    return "";
  }
}

export function isOneSignalConfigured(): boolean {
  return getOneSignalAppId().length > 0;
}

export function isIosSafariNotStandalone(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return false;
  }
  const ua = navigator.userAgent || "";
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|OPiOS|EdgiOS/.test(ua);
  const isStandalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return isIos && isSafari && !isStandalone;
}

function enqueue(fn: (oneSignal: OneSignalInstance) => void | Promise<void>): void {
  if (typeof window === "undefined") return;
  window.OneSignalDeferred = window.OneSignalDeferred || [];
  window.OneSignalDeferred.push(fn);
}

export function initOneSignalOnce(): void {
  if (initCalled || typeof window === "undefined") return;
  const appId = getOneSignalAppId();
  if (!appId) return;

  initCalled = true;
  enqueue(async (OneSignal) => {
    try {
      await OneSignal.init({
        appId,
        serviceWorkerPath: "OneSignalSDKWorker.js",
        serviceWorkerParam: { scope: "/" },
        ...(import.meta.env.DEV ? { allowLocalhostAsSecureOrigin: true } : {}),
        notifyButton: { enable: false },
        promptOptions: {
          slidedown: {
            prompts: [],
          },
        },
      });
    } catch {
      // Ignore init errors in unsupported preview environments
    }
  });
}

export function syncOneSignalEmail(email?: string | null): void {
  const cleaned = (email ?? "").trim().toLowerCase();
  if (!cleaned || !isOneSignalConfigured()) return;
  initOneSignalOnce();
  enqueue(async (OneSignal) => {
    try {
      await OneSignal.login(cleaned);
    } catch {
      // Non-fatal
    }
  });
}

export function logoutOneSignal(): void {
  if (!isOneSignalConfigured() || !initCalled) return;
  enqueue(async (OneSignal) => {
    try {
      await OneSignal.logout();
    } catch {
      // Non-fatal
    }
  });
}

export function getNotificationStatus(): NotificationStatus {
  if (typeof window === "undefined") return "unsupported";
  if (!("Notification" in window)) return "unsupported";
  if (Notification.permission === "denied") return "blocked";
  if (!isOneSignalConfigured()) {
    return Notification.permission === "granted" ? "enabled" : "unconfigured";
  }
  if (Notification.permission === "granted") return "enabled";
  return "default";
}

export async function promptForNotifications(
  userEmail?: string | null
): Promise<NotificationStatus> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  if (Notification.permission === "denied") {
    return "blocked";
  }
  if (!isOneSignalConfigured()) {
    return "unconfigured";
  }

  initOneSignalOnce();

  return new Promise<NotificationStatus>((resolve) => {
    let settled = false;
    const finish = (status: NotificationStatus) => {
      if (settled) return;
      settled = true;
      resolve(status);
    };

    const timer = window.setTimeout(() => {
      finish(getNotificationStatus());
    }, 6000);

    enqueue(async (OneSignal) => {
      try {
        if (OneSignal.Notifications?.requestPermission) {
          await OneSignal.Notifications.requestPermission();
        }
        if (OneSignal.User?.PushSubscription?.optIn) {
          await OneSignal.User.PushSubscription.optIn();
        }
        const cleanedEmail = (userEmail ?? "").trim().toLowerCase();
        if (cleanedEmail) {
          await OneSignal.login(cleanedEmail);
        }
      } catch {
        // Check native permission below
      } finally {
        window.clearTimeout(timer);
        finish(getNotificationStatus());
      }
    });
  });
}
