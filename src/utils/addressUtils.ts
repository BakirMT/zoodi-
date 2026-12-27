import type { AddressType, SavedAddress, StorefrontSettings } from "../types";

export const INDIAN_STATES_AND_UTS = [
  "Kerala",
  "Tamil Nadu",
  "Karnataka",
  "Andhra Pradesh",
  "Telangana",
  "Maharashtra",
  "Delhi",
  "Gujarat",
  "Rajasthan",
  "Uttar Pradesh",
  "West Bengal",
  "Madhya Pradesh",
  "Bihar",
  "Punjab",
  "Haryana",
  "Odisha",
  "Assam",
  "Jharkhand",
  "Chhattisgarh",
  "Uttarakhand",
  "Himachal Pradesh",
  "Goa",
  "Tripura",
  "Meghalaya",
  "Manipur",
  "Nagaland",
  "Arunachal Pradesh",
  "Mizoram",
  "Sikkim",
  "Jammu and Kashmir",
  "Ladakh",
  "Puducherry",
  "Chandigarh",
  "Andaman and Nicobar Islands",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Lakshadweep",
] as const;

export const ADDRESS_TYPES: readonly AddressType[] = ["Home", "Work", "Other"];

export function validatePinCode(pin: string): boolean {
  return /^\d{6}$/.test(pin.replace(/\s+/g, ""));
}

export function validateMobile10(phone: string): boolean {
  const digits = phone.replace(/\D/g, "");
  const local =
    digits.length === 12 && digits.startsWith("91") ? digits.slice(2) : digits;
  return /^[6-9]\d{9}$/.test(local);
}

export function normalizeIndianPhone10(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  return digits.slice(-10);
}

export interface AddressFormValues {
  fullName: string;
  mobile: string;
  pinCode: string;
  houseBuilding: string;
  streetArea: string;
  cityDistrict: string;
  state: string;
  landmark: string;
  alternatePhone: string;
  addressType: AddressType;
  deliveryNote: string;
}

export interface AddressValidationErrors {
  fullName?: string;
  mobile?: string;
  pinCode?: string;
  houseBuilding?: string;
  streetArea?: string;
  cityDistrict?: string;
  state?: string;
  alternatePhone?: string;
}

export function validateAddressForm(
  form: AddressFormValues
): AddressValidationErrors {
  const errors: AddressValidationErrors = {};
  if (!form.fullName.trim()) {
    errors.fullName = "Full name is required.";
  }
  if (!form.mobile.trim()) {
    errors.mobile = "Mobile number is required.";
  } else if (!validateMobile10(form.mobile)) {
    errors.mobile = "Enter a valid 10-digit Indian mobile number.";
  }
  if (!form.pinCode.trim()) {
    errors.pinCode = "PIN code is required.";
  } else if (!validatePinCode(form.pinCode)) {
    errors.pinCode = "Enter a valid 6-digit PIN code.";
  }
  if (!form.houseBuilding.trim()) {
    errors.houseBuilding = "House / Building name & no. is required.";
  }
  if (!form.streetArea.trim()) {
    errors.streetArea = "Street / Area / Locality is required.";
  }
  if (!form.cityDistrict.trim()) {
    errors.cityDistrict = "City / Town / District is required.";
  }
  if (!form.state.trim()) {
    errors.state = "State is required.";
  }
  if (form.alternatePhone.trim() && !validateMobile10(form.alternatePhone)) {
    errors.alternatePhone = "Enter a valid 10-digit alternate number.";
  }
  return errors;
}

export function formatFullAddress(
  input: Pick<
    AddressFormValues,
    "houseBuilding" | "streetArea" | "cityDistrict" | "state" | "pinCode"
  > & { landmark?: string }
): string {
  const landmark = (input.landmark ?? "").trim();
  const parts = [
    input.houseBuilding.trim(),
    input.streetArea.trim(),
    landmark ? `Landmark: ${landmark}` : "",
    input.cityDistrict.trim(),
    input.state.trim(),
  ].filter(Boolean);
  const base = parts.join(", ");
  const pin = input.pinCode.replace(/\s+/g, "").trim();
  return pin ? `${base} - ${pin}` : base;
}

export function savedAddressToFormValues(addr?: SavedAddress | null): AddressFormValues {
  return {
    fullName: addr?.fullName ?? "",
    mobile: addr?.mobile ?? "",
    pinCode: addr?.pinCode ?? "",
    houseBuilding: addr?.houseBuilding ?? "",
    streetArea: addr?.streetArea ?? "",
    cityDistrict: addr?.cityDistrict ?? "",
    state: addr?.state || "Kerala",
    landmark: addr?.landmark ?? "",
    alternatePhone: addr?.alternatePhone ?? "",
    addressType: addr?.addressType ?? "Home",
    deliveryNote: addr?.deliveryNote ?? "",
  };
}

export interface DeliveryCalculation {
  deliveryCharge: number;
  isFreeDelivery: boolean;
  amountLeftForFreeDelivery: number;
  freeDeliveryAbove: number;
  standardCharge: number;
  grandTotal: number;
}

function parseNonNegNumber(value: unknown, fallback: number): number {
  const cleaned = String(value ?? "").replace(/[₹,\s]/g, "").trim();
  if (!cleaned) return fallback;
  const num = Number(cleaned);
  return Number.isFinite(num) && num >= 0 ? num : fallback;
}

export function calculateDeliverySummary(
  itemsSubtotal: number,
  settings: Pick<
    StorefrontSettings,
    "delivery_charge_inr" | "free_delivery_above_inr"
  >
): DeliveryCalculation {
  const standardCharge = parseNonNegNumber(settings.delivery_charge_inr, 60);
  const freeDeliveryAbove = parseNonNegNumber(
    settings.free_delivery_above_inr,
    999
  );
  const subtotal = Math.max(0, Number.isFinite(itemsSubtotal) ? itemsSubtotal : 0);

  const qualifiesFree =
    freeDeliveryAbove > 0 && subtotal >= freeDeliveryAbove;
  const deliveryCharge = qualifiesFree ? 0 : standardCharge;
  const amountLeftForFreeDelivery =
    freeDeliveryAbove > 0 && subtotal < freeDeliveryAbove
      ? Math.max(0, Math.ceil(freeDeliveryAbove - subtotal))
      : 0;

  return {
    deliveryCharge,
    isFreeDelivery: deliveryCharge === 0,
    amountLeftForFreeDelivery,
    freeDeliveryAbove,
    standardCharge,
    grandTotal: subtotal + deliveryCharge,
  };
}

export function buildUpiPaymentUrl(params: {
  upiId: string;
  amount: number;
  payeeName?: string;
  note?: string;
}): string {
  const pa = params.upiId.trim();
  if (!pa) return "";
  const pn = params.payeeName?.trim() || "ZOODI Collection";
  const am = Number.isFinite(params.amount)
    ? Math.max(0, params.amount).toFixed(2)
    : "0.00";
  const tn = params.note?.trim() || "ZOODI Order Payment";
  return `upi://pay?pa=${encodeURIComponent(pa)}&pn=${encodeURIComponent(pn)}&am=${encodeURIComponent(am)}&cu=INR&tn=${encodeURIComponent(tn)}`;
}

export function matchIndianStateName(rawState: string): string {
  const needle = rawState.trim().toLowerCase();
  if (!needle) return "";
  const exact = INDIAN_STATES_AND_UTS.find((s) => s.toLowerCase() === needle);
  if (exact) return exact;
  if (needle.includes("delhi")) return "Delhi";
  if (needle.includes("jammu")) return "Jammu and Kashmir";
  if (needle.includes("andaman")) return "Andaman and Nicobar Islands";
  if (needle.includes("daman") || needle.includes("dadra")) {
    return "Dadra and Nagar Haveli and Daman and Diu";
  }
  return "";
}

export interface PinLookupResult {
  cityDistrict: string;
  state: string;
}

/**
 * Non-blocking Indian Postal PIN lookup (returns null gracefully on failure/offline).
 */
export async function lookupIndianPinCode(
  pin: string,
  signal?: AbortSignal
): Promise<PinLookupResult | null> {
  const cleaned = pin.replace(/\s+/g, "").trim();
  if (!validatePinCode(cleaned)) return null;

  try {
    const res = await fetch(`https://api.postalpincode.in/pincode/${cleaned}`, {
      method: "GET",
      signal,
    });
    if (!res.ok) return null;
    const json = (await res.json()) as Array<{
      Status?: string;
      PostOffice?: Array<{ District?: string; Block?: string; State?: string }>;
    }>;
    const first = Array.isArray(json) ? json[0] : null;
    const office =
      first?.Status === "Success" && Array.isArray(first.PostOffice)
        ? first.PostOffice[0]
        : null;
    if (!office) return null;

    const cityDistrict = (office.District || office.Block || "").trim();
    const state = matchIndianStateName(office.State || "");
    if (!cityDistrict && !state) return null;
    return { cityDistrict, state };
  } catch {
    return null;
  }
}
