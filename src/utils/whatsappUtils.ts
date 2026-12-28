export const DEFAULT_WHATSAPP_NUMBER = "8943182858";

export function normalizeWhatsAppNumber(raw?: string | null): string {
  const digits = String(raw || DEFAULT_WHATSAPP_NUMBER).replace(/\D/g, "");
  if (!digits) return `91${DEFAULT_WHATSAPP_NUMBER}`;
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function buildWhatsAppUrl(
  raw?: string | null,
  message?: string
): string {
  const phone = normalizeWhatsAppNumber(raw);
  const base = `https://wa.me/${phone}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

export function validateWhatsAppNumber(raw: string): {
  valid: boolean;
  cleaned: string;
  error?: string;
} {
  const cleaned = String(raw ?? "").replace(/\D/g, "");
  if (!cleaned) {
    return {
      valid: false,
      cleaned: "",
      error: "Please enter a WhatsApp number (10 digits or 11–15 with country code).",
    };
  }
  if (cleaned.length < 10 || cleaned.length > 15) {
    return {
      valid: false,
      cleaned,
      error: "Enter a 10-digit Indian mobile number or 11–15 digits with country code (e.g., 918943182858).",
    };
  }
  return { valid: true, cleaned };
}
