import type {
  CartItem,
  CouponCode,
  EventOffer,
  FirestoreCartItemDoc,
  FirestoreOrderDoc,
  FirestoreOrderItem,
  FirestoreUserProfile,
  FirestoreWishlistItemDoc,
  OrderRecord,
  OrderStatus,
  PaymentStatus,
  Product,
  SavedAddress,
} from "../types";
import { ORDER_STATUSES, PAYMENT_STATUSES } from "./adminUtils";
import { getColorImageUrl } from "./colorUtils";
import { resolveProductPricing } from "./offersUtils";
import { formatCartItemVariant } from "./productUtils";

export const GUEST_STORAGE_KEYS = {
  cart: "zoodi_guest_cart_v1",
  wishlist: "zoodi_guest_wishlist_v1",
  addresses: "zoodi_guest_addresses_v1",
  profile: "zoodi_guest_profile_v1",
  orderIds: "zoodi_guest_order_ids_v1",
} as const;

export const LEGACY_UNSCOPED_STORAGE_KEYS = [
  "cart",
  "zoodi_cart",
  "wishlist",
  "zoodi_wishlist",
  "address",
  "zoodi_addresses",
  "profile",
  "orders",
] as const;

export function cleanupLegacyUnscopedStorage(
  storage?: Pick<Storage, "removeItem"> | null
): string[] {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== "undefined"
        ? window.localStorage
        : null;
  if (!target) return [];
  const removed: string[] = [];
  for (const key of LEGACY_UNSCOPED_STORAGE_KEYS) {
    try {
      target.removeItem(key);
      removed.push(key);
    } catch {
      // Ignore storage access errors in restricted environments
    }
  }
  return removed;
}

export function sanitizeCouponDocId(code: string): string {
  return code
    .trim()
    .toUpperCase()
    .replace(/[/\\#?[\]\s]+/g, "");
}

/**
 * Exact Firestore cart item key:
 * `${productId}_${size || "na"}_${color || "na"}`.replace(/[^a-zA-Z0-9_-]/g, "_")
 */
export function buildFirestoreCartItemKey(
  productId: string,
  size?: string,
  color?: string
): string {
  const pid = productId.trim();
  const sizePart = (size ?? "").trim() || "na";
  const colorPart = (color ?? "").trim() || "na";
  return `${pid}_${sizePart}_${colorPart}`.replace(/[^a-zA-Z0-9_-]/g, "_");
}

export function getCartDocKeyFromItem(
  item: Pick<CartItem, "product" | "selectedOption" | "selectedSize" | "selectedColor">
): string {
  return buildFirestoreCartItemKey(
    item.product.id,
    item.selectedSize ?? item.selectedOption,
    item.selectedColor
  );
}

export function toFirestoreAddressPayload(address: SavedAddress): Record<string, unknown> {
  const cityDistrict = (address.cityDistrict ?? "").trim();
  const [cityPart, ...restDistrict] = cityDistrict.split(",").map((p) => p.trim());
  return {
    name: address.fullName.trim(),
    phone: address.mobile.trim(),
    house: address.houseBuilding.trim(),
    street: address.streetArea.trim(),
    landmark: (address.landmark ?? "").trim(),
    city: cityPart || cityDistrict,
    district: restDistrict.join(", ") || cityDistrict,
    state: address.state.trim() || "Kerala",
    pinCode: address.pinCode.trim(),
    addressType: address.addressType,
    alternatePhone: (address.alternatePhone ?? "").trim(),
    deliveryNote: (address.deliveryNote ?? "").trim(),
    isDefault: Boolean(address.isDefault),
    updatedAt: address.updatedAt || new Date().toISOString(),
  };
}

export function fromFirestoreAddressDoc(
  id: string,
  raw: Record<string, unknown>
): SavedAddress {
  const city = String(raw.city ?? "").trim();
  const district = String(raw.district ?? "").trim();
  const legacyCityDistrict = String(raw.cityDistrict ?? "").trim();
  const cityDistrict =
    legacyCityDistrict ||
    (city && district && city.toLowerCase() !== district.toLowerCase()
      ? `${city}, ${district}`
      : city || district);

  const rawType = String(raw.addressType ?? "Home");
  const addressType =
    rawType === "Work" || rawType === "Other" ? rawType : "Home";

  const updatedAtRaw = raw.updatedAt;
  const updatedAt =
    typeof updatedAtRaw === "string"
      ? updatedAtRaw
      : updatedAtRaw &&
          typeof updatedAtRaw === "object" &&
          "toDate" in updatedAtRaw &&
          typeof (updatedAtRaw as { toDate: () => Date }).toDate === "function"
        ? (updatedAtRaw as { toDate: () => Date }).toDate().toISOString()
        : "";

  return {
    id,
    fullName: String(raw.name ?? raw.fullName ?? "").trim(),
    mobile: String(raw.phone ?? raw.mobile ?? "").trim(),
    pinCode: String(raw.pinCode ?? "").trim(),
    houseBuilding: String(raw.house ?? raw.houseBuilding ?? "").trim(),
    streetArea: String(raw.street ?? raw.streetArea ?? "").trim(),
    cityDistrict,
    state: String(raw.state ?? "Kerala").trim() || "Kerala",
    landmark: String(raw.landmark ?? "").trim(),
    alternatePhone: String(raw.alternatePhone ?? "").trim(),
    addressType,
    deliveryNote: String(raw.deliveryNote ?? "").trim(),
    isDefault: Boolean(raw.isDefault),
    updatedAt,
  };
}

export function toFirestoreUserProfilePayload(
  profile: Partial<FirestoreUserProfile>
): FirestoreUserProfile {
  return {
    displayName: String(profile.displayName ?? "").trim(),
    email: String(profile.email ?? "").trim(),
    phone: String(profile.phone ?? "").trim(),
    alternatePhone: String(profile.alternatePhone ?? "").trim(),
    photoURL: String(profile.photoURL ?? "").trim(),
  };
}

export function toFirestoreCartDoc(
  item: CartItem,
  events: EventOffer[] = []
): FirestoreCartItemDoc {
  const pricing = resolveProductPricing(item.product, events);
  const price =
    pricing.sellingPrice ??
    item.unitPriceOverride ??
    item.product.effectivePrice ??
    item.product.price ??
    null;
  const regularPrice = item.product.price ?? pricing.originalPrice ?? price;

  return {
    productId: item.product.id.trim(),
    name: item.product.name.trim(),
    image:
      getColorImageUrl(item.product.colorImages, item.selectedColor) ||
      item.product.images[0] ||
      "",
    price,
    regularPrice,
    qty: Math.max(1, Math.floor(item.quantity || 1)),
    size: (item.selectedSize ?? item.selectedOption ?? "").trim(),
    color: (item.selectedColor ?? "").trim(),
    eventTitle: (item.eventTitle ?? pricing.activeEvent?.title ?? "").trim(),
  };
}

export function createFallbackProductFromSnapshot(
  data: Pick<
    FirestoreCartItemDoc,
    "productId" | "name" | "image" | "price" | "regularPrice"
  >
): Product {
  const price =
    data.regularPrice !== null && data.regularPrice !== undefined
      ? data.regularPrice
      : data.price;
  const selling = data.price ?? price;
  return {
    id: data.productId,
    name: data.name || data.productId,
    rawName: data.name || data.productId,
    category: "",
    fashionSection: "",
    subCategory: "",
    sleeveType: "",
    fitType: "",
    concentration: "",
    gender: "",
    fragranceNotes: "",
    brand: "",
    origin: "",
    collection: "",
    price: price ?? null,
    discountPrice:
      price !== null && selling !== null && selling < price ? selling : null,
    effectivePrice: selling ?? null,
    discountPercent:
      price !== null && selling !== null && price > 0 && selling < price
        ? Math.round(((price - selling) / price) * 100)
        : 0,
    eventId: "",
    eventPrice: null,
    stockQuantity: null,
    status: "In Stock",
    inStock: true,
    publishStatus: "Published",
    isPublished: true,
    tags: [],
    description: "",
    images: data.image ? [data.image] : [],
    rawImageField: data.image || "",
    sizes: [],
    colors: [],
    colorImages: {},
    outOfStockColors: [],
    specs: [],
    raw: {},
  };
}

export function fromFirestoreCartDoc(
  raw: Record<string, unknown>,
  catalogProducts: Product[]
): CartItem | null {
  const productId = String(raw.productId ?? "").trim();
  if (!productId) return null;

  const qtyRaw = Number(raw.qty);
  const qty = Number.isFinite(qtyRaw) && qtyRaw > 0 ? Math.floor(qtyRaw) : 1;
  const price =
    raw.price !== null && raw.price !== undefined && Number.isFinite(Number(raw.price))
      ? Number(raw.price)
      : null;
  const regularPrice =
    raw.regularPrice !== null &&
    raw.regularPrice !== undefined &&
    Number.isFinite(Number(raw.regularPrice))
      ? Number(raw.regularPrice)
      : price;
  const size = String(raw.size ?? "").trim();
  const color = String(raw.color ?? "").trim();
  const eventTitle = String(raw.eventTitle ?? "").trim();

  const liveProduct = catalogProducts.find((p) => p.id === productId);
  const product =
    liveProduct ??
    createFallbackProductFromSnapshot({
      productId,
      name: String(raw.name ?? productId),
      image: String(raw.image ?? ""),
      price,
      regularPrice,
    });

  return {
    product,
    quantity: qty,
    ...(size ? { selectedSize: size, selectedOption: size } : {}),
    ...(color ? { selectedColor: color } : {}),
    ...(eventTitle ? { eventTitle } : {}),
    ...(price !== null && price > 0 ? { unitPriceOverride: price } : {}),
  };
}

export function toFirestoreWishlistDoc(
  product: Product,
  events: EventOffer[] = []
): FirestoreWishlistItemDoc {
  const pricing = resolveProductPricing(product, events);
  return {
    productId: product.id.trim(),
    name: product.name.trim(),
    image: product.images[0] ?? "",
    price: pricing.sellingPrice ?? product.effectivePrice ?? product.price ?? null,
    regularPrice: product.price ?? pricing.originalPrice ?? null,
  };
}

export function normalizeFirestoreCoupon(
  docId: string,
  raw: Record<string, unknown>
): CouponCode | null {
  const code = sanitizeCouponDocId(String(raw.code ?? docId));
  if (!code) return null;
  const value = Number(raw.value);
  if (!Number.isFinite(value) || value <= 0) return null;
  const minOrder = Number(raw.minOrder);
  const maxUsesRaw = Number(raw.maxUsesPerUser);
  const maxUsesPerUser =
    raw.maxUsesPerUser !== undefined &&
    raw.maxUsesPerUser !== null &&
    Number.isFinite(maxUsesRaw) &&
    maxUsesRaw >= 0
      ? Math.floor(maxUsesRaw)
      : undefined;

  return {
    code,
    discountType: raw.discountType === "percent" ? "percent" : "flat",
    value,
    minOrder: Number.isFinite(minOrder) && minOrder >= 0 ? minOrder : 0,
    ...(maxUsesPerUser !== undefined ? { maxUsesPerUser } : {}),
    active: Boolean(raw.active),
    source: "firestore",
  };
}

/**
 * Combines Firestore coupons (canonical source of truth) with legacy Google Sheet
 * COUPONS_DATA entries that have not yet been migrated to Firestore.
 */
export function mergeCouponsWithFallback(
  firestoreCoupons: CouponCode[],
  sheetFallbackCoupons: CouponCode[]
): CouponCode[] {
  const seen = new Set<string>();
  const merged: CouponCode[] = [];

  for (const c of firestoreCoupons) {
    const code = sanitizeCouponDocId(c.code);
    if (!code || seen.has(code)) continue;
    seen.add(code);
    merged.push({ ...c, code, source: "firestore" });
  }

  for (const c of sheetFallbackCoupons) {
    const code = sanitizeCouponDocId(c.code);
    if (!code || seen.has(code)) continue;
    seen.add(code);
    merged.push({ ...c, code, source: "sheet" });
  }

  return merged.sort((a, b) => a.code.localeCompare(b.code));
}

export function buildFirestoreOrderItems(
  items: CartItem[],
  events: EventOffer[] = []
): FirestoreOrderItem[] {
  return items.map((item) => {
    const pricing = resolveProductPricing(item.product, events);
    const unitPrice =
      item.unitPriceOverride !== undefined && item.unitPriceOverride > 0
        ? item.unitPriceOverride
        : pricing.sellingPrice ?? item.product.effectivePrice ?? 0;
    const size = (item.selectedSize ?? "").trim();
    const color = (item.selectedColor ?? "").trim();
    const variant = formatCartItemVariant(item);
    const eventTitle = (
      item.eventTitle ??
      pricing.activeEvent?.title ??
      ""
    ).trim();

    return {
      productId: item.product.id,
      name: item.product.name,
      qty: Math.max(1, Math.floor(item.quantity || 1)),
      price: Math.max(0, unitPrice),
      size,
      color,
      variant,
      ...(eventTitle ? { eventTitle } : {}),
    };
  });
}

function parseTimestampMs(raw: unknown): number {
  if (!raw) return 0;
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  if (typeof raw === "string") {
    const ts = Date.parse(raw);
    return Number.isFinite(ts) ? ts : 0;
  }
  if (typeof raw === "object") {
    const obj = raw as { toMillis?: () => number; seconds?: number };
    if (typeof obj.toMillis === "function") {
      return obj.toMillis();
    }
    if (typeof obj.seconds === "number" && Number.isFinite(obj.seconds)) {
      return obj.seconds * 1000;
    }
  }
  return 0;
}

function normalizeOrderStatusSafe(raw: unknown): OrderStatus {
  const lower = String(raw ?? "").trim().toLowerCase();
  const match = ORDER_STATUSES.find((s) => s.toLowerCase() === lower);
  return match ?? "Pending";
}

function normalizePaymentStatusSafe(raw: unknown): PaymentStatus {
  const lower = String(raw ?? "").trim().toLowerCase();
  const match = PAYMENT_STATUSES.find((s) => s.toLowerCase() === lower);
  return match ?? "Pending";
}

export function normalizeFirestoreOrder(
  docId: string,
  raw: Record<string, unknown>
): OrderRecord {
  const createdAtMs =
    parseTimestampMs(raw.createdAt) || parseTimestampMs(raw.updatedAt);
  const dateLabel =
    createdAtMs > 0
      ? new Date(createdAtMs).toLocaleDateString("en-IN", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        })
      : String(raw.date ?? "");

  const itemsArr = Array.isArray(raw.items) ? raw.items : [];
  const itemsSummary = itemsArr
    .map((item) => {
      if (!item || typeof item !== "object") return "";
      const obj = item as Record<string, unknown>;
      const name = String(obj.name ?? obj.productId ?? "").trim();
      const variant = String(obj.variant ?? "").trim();
      const qty = Number(obj.qty ?? 1) || 1;
      const label = variant ? `${name} (${variant})` : name;
      return label ? `${label} x${qty}` : "";
    })
    .filter(Boolean)
    .join(", ");

  return {
    orderId: String(raw.orderId ?? docId).trim(),
    userId: String(raw.userId ?? "").trim(),
    date: dateLabel,
    customerName: String(raw.customerName ?? "").trim(),
    customerEmail: String(raw.customerEmail ?? "").trim(),
    phone: String(raw.phone ?? "").trim(),
    address: String(raw.address ?? "").trim(),
    pinCode: String(raw.pinCode ?? "").trim(),
    cityDistrict: String(raw.cityDistrict ?? "").trim(),
    state: String(raw.state ?? "").trim(),
    landmark: String(raw.landmark ?? "").trim(),
    addressType: String(raw.addressType ?? "Home").trim(),
    alternatePhone: String(raw.alternatePhone ?? "").trim(),
    deliveryNote: String(raw.deliveryNote ?? "").trim(),
    subtotal: Number(raw.subtotal ?? 0) || 0,
    discount: Number(raw.discount ?? 0) || 0,
    couponCode: String(raw.couponCode ?? "").trim(),
    deliveryCharge: Number(raw.deliveryCharge ?? 0) || 0,
    paymentMethod: String(raw.paymentMethod ?? "COD").trim(),
    paymentStatus: normalizePaymentStatusSafe(raw.paymentStatus),
    trackingId: String(raw.trackingId ?? "").trim(),
    itemsSummary: itemsSummary || String(raw.itemsSummary ?? ""),
    total: Number(raw.total ?? 0) || 0,
    status: normalizeOrderStatusSafe(raw.status),
    createdAtMs,
    raw: raw as OrderRecord["raw"],
  };
}

export function sortOrdersByCreatedAtDesc(orders: OrderRecord[]): OrderRecord[] {
  return [...orders].sort((a, b) => {
    const diff = (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0);
    if (diff !== 0) return diff;
    return b.orderId.localeCompare(a.orderId);
  });
}

export type FirestoreOrderCreatePayload = Omit<
  FirestoreOrderDoc,
  "createdAt" | "updatedAt"
>;
