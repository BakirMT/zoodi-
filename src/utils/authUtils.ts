import type { OrderRecord } from "../types";

export function isAdminRoute(pathname: string): boolean {
  const cleaned = pathname.replace(/\/+$/, "").toLowerCase();
  return cleaned === "/admin";
}

export function getUserInitials(
  displayName?: string | null,
  email?: string | null
): string {
  const cleanName = (displayName ?? "").trim();
  if (cleanName) {
    const parts = cleanName.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
    }
    return parts[0].slice(0, 2).toUpperCase();
  }

  const cleanEmail = (email ?? "").trim();
  if (cleanEmail) {
    return cleanEmail[0].toUpperCase();
  }

  return "";
}

export function buildProfileStorageKey(uid: string): string {
  return `zoodi_profile_${uid}`;
}

export function mapFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code?: unknown }).code || "")
      : "";

  switch (code) {
    case "auth/invalid-email":
      return "Please enter a valid email address.";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Incorrect email or password. Please try again.";
    case "auth/email-already-in-use":
      return "An account with this email already exists. Try signing in instead.";
    case "auth/weak-password":
      return "Password should be at least 6 characters long.";
    case "auth/too-many-requests":
      return "Too many attempts. Please wait a moment and try again.";
    case "auth/popup-closed-by-user":
      return "Sign-in window was closed before completing.";
    case "auth/popup-blocked":
      return "Pop-up was blocked by your browser. Please allow pop-ups or use email sign-in.";
    case "auth/unauthorized-domain":
      return "This preview domain is not yet authorized in Firebase Console. Please add it under Authentication → Settings → Authorized domains, or use Email/Password.";
    case "auth/operation-not-allowed":
      return "This sign-in method is not enabled in Firebase Authentication yet.";
    case "auth/network-request-failed":
      return "Network error. Please check your internet connection.";
    default:
      return error instanceof Error && error.message
        ? error.message
        : "Authentication failed. Please try again.";
  }
}

export function filterCustomerOrders(
  orders: OrderRecord[],
  phone: string,
  localOrderIds: string[],
  email?: string | null
): OrderRecord[] {
  const phoneDigits = phone.replace(/\D/g, "").slice(-10);
  const idSet = new Set(localOrderIds.map((id) => id.trim().toLowerCase()));
  const cleanEmail = (email ?? "").trim().toLowerCase();

  return orders.filter((order) => {
    if (idSet.has(order.orderId.trim().toLowerCase())) return true;
    const orderDigits = order.phone.replace(/\D/g, "").slice(-10);
    if (phoneDigits.length === 10 && orderDigits === phoneDigits) return true;
    if (
      cleanEmail &&
      order.customerEmail &&
      order.customerEmail.trim().toLowerCase() === cleanEmail
    ) {
      return true;
    }
    return false;
  });
}
