/**
 * ZOODI Collection — Central Configuration
 * Edit these constants to point to a different Google Sheet, Cloudinary account,
 * Admin password, or WhatsApp business number.
 */
export const CONFIG = {
  SCRIPT_URL:
    "https://script.google.com/macros/s/AKfycbxZA9a9v_gygzvHnlBgnUjQ8iqeYt4Rw7mrfMtUpdZp1YUkoAjnsskTzWpP5vsCm0tr/exec",
  API_KEY: "ZOODI_SECRET_2026",
  CLOUDINARY_CLOUD_NAME: "caraun9x",
  CLOUDINARY_UPLOAD_PRESET: "zoodi_uploads",
  ADMIN_PIN: "1234",
  ADMIN_PASSWORD: "1234",
  WHATSAPP_NUMBER: "918943182858",
  LOGO_URL: "/assets/aistudio/lo_ee4f8e2b.png",
  STORE_NAME: "ZOODI Collection",
  CURRENCY_SYMBOL: "₹",
} as const;

export const CATEGORIES = [
  "All",
  "Fashion",
  "Perfume",
  "Footwear",
  "Accessories",
  "Electronics",
  "Home & Living",
] as const;

export type StoreCategory = (typeof CATEGORIES)[number];

export const getAdminEmails = (rawEnv?: string): string[] => {
  const envRaw =
    rawEnv !== undefined
      ? rawEnv
      : typeof import.meta !== "undefined" && import.meta.env
        ? String(import.meta.env.VITE_ADMIN_EMAILS || "")
        : "";
  return Array.from(
    new Set(
      envRaw
        .split(",")
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean)
    )
  );
};

export const isAdminUser = (
  user: { email?: string | null; emailVerified?: boolean } | null,
  rawEnv?: string
): boolean => {
  if (!user?.email || !user.emailVerified) return false;
  return getAdminEmails(rawEnv).includes(user.email.trim().toLowerCase());
};
