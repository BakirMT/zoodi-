import { CONFIG } from "../config";
import type {
  CartItem,
  CouponCode,
  EventOffer,
  Product,
  StorefrontSettings,
} from "../types";
import { buildWhatsAppUrl } from "./whatsappUtils";

export const SPECIAL_OFFERS_CATEGORY = "Special Offers";

export type OfferSortOption =
  | "highest_discount"
  | "price_asc"
  | "price_desc"
  | "default";

export interface ResolvedProductPricing {
  sellingPrice: number | null;
  originalPrice: number | null;
  discountPercent: number;
  hasOffer: boolean;
  isEventOffer: boolean;
  activeEvent: EventOffer | null;
}

export interface EventCountdown {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  expired: boolean;
  label: string;
}

export interface CouponEvaluation {
  valid: boolean;
  coupon?: CouponCode;
  discount: number;
  error?: string;
}

export function parseEventsData(raw: unknown): EventOffer[] {
  if (!raw) return [];
  let parsed: unknown = raw;
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(parsed)) return [];
  const seen = new Set<string>();
  const result: EventOffer[] = [];
  for (const item of parsed) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const id = String(obj.id ?? "").trim();
    const title = String(obj.title ?? "").trim();
    if (!id || !title || seen.has(id.toLowerCase())) continue;
    seen.add(id.toLowerCase());
    const endDate = String(obj.endDate ?? "").trim();
    result.push({
      id,
      title,
      badge: String(obj.badge ?? "").trim() || title,
      bannerText: String(obj.bannerText ?? "").trim(),
      ...(endDate ? { endDate } : {}),
      active: Boolean(obj.active),
    });
  }
  return result;
}

export function serializeEventsData(events: EventOffer[]): string {
  const cleaned = events
    .filter((e) => e.id.trim() && e.title.trim())
    .map((e) => ({
      id: e.id.trim(),
      title: e.title.trim(),
      badge: (e.badge || e.title).trim(),
      bannerText: (e.bannerText || "").trim(),
      ...(e.endDate?.trim() ? { endDate: e.endDate.trim() } : {}),
      active: Boolean(e.active),
    }));
  return JSON.stringify(cleaned);
}

export function parseEventEndTimestamp(endDate?: string): number | null {
  const cleaned = (endDate ?? "").trim();
  if (!cleaned) return null;
  // Date-only YYYY-MM-DD expires at 23:59:59+05:30 (IST) to match backend
  if (/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) {
    const ts = Date.parse(`${cleaned}T23:59:59+05:30`);
    return Number.isFinite(ts) ? ts : null;
  }
  const ts = Date.parse(cleaned);
  return Number.isFinite(ts) ? ts : null;
}

export function isEventActiveNow(
  event: EventOffer,
  now: number = Date.now()
): boolean {
  if (!event.active) return false;
  const endTs = parseEventEndTimestamp(event.endDate);
  if (endTs !== null && endTs < now) return false;
  return true;
}

export function getActiveEvents(
  events: EventOffer[],
  now: number = Date.now()
): EventOffer[] {
  return events.filter((event) => isEventActiveNow(event, now));
}

export function getEventCountdown(
  endDate?: string,
  now: number = Date.now()
): EventCountdown | null {
  const endTs = parseEventEndTimestamp(endDate);
  if (endTs === null) return null;
  const diffMs = endTs - now;
  if (diffMs <= 0) {
    return {
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      expired: true,
      label: "Ended",
    };
  }
  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  const label =
    days > 0
      ? `${days}d ${pad(hours)}h ${pad(minutes)}m`
      : `${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`;
  return { days, hours, minutes, seconds, expired: false, label };
}

export function resolveProductPricing(
  product: Pick<
    Product,
    "price" | "discountPrice" | "effectivePrice" | "eventId" | "eventPrice"
  >,
  events: EventOffer[],
  now: number = Date.now()
): ResolvedProductPricing {
  const eventId = (product.eventId || "").trim();
  const eventPrice =
    product.eventPrice !== null &&
    product.eventPrice !== undefined &&
    product.eventPrice > 0
      ? product.eventPrice
      : null;

  const matchedEvent = eventId
    ? getActiveEvents(events, now).find(
        (ev) => ev.id.trim().toLowerCase() === eventId.toLowerCase()
      ) ?? null
    : null;

  const hasValidRegularPrice = product.price !== null && product.price > 0;
  const eventQualifies =
    matchedEvent !== null &&
    eventPrice !== null &&
    eventPrice > 0 &&
    (!hasValidRegularPrice || eventPrice < product.price!);

  if (eventQualifies && matchedEvent && eventPrice !== null) {
    const compareBase =
      hasValidRegularPrice && product.price! > eventPrice
        ? product.price
        : product.discountPrice !== null && product.discountPrice > eventPrice
          ? product.discountPrice
          : null;
    const pct =
      compareBase !== null && compareBase > 0
        ? Math.round(((compareBase - eventPrice) / compareBase) * 100)
        : 0;
    return {
      sellingPrice: eventPrice,
      originalPrice: compareBase,
      discountPercent: Math.max(0, pct),
      hasOffer: true,
      isEventOffer: true,
      activeEvent: matchedEvent,
    };
  }

  const hasStandardDiscount =
    product.price !== null &&
    product.price > 0 &&
    product.discountPrice !== null &&
    product.discountPrice > 0 &&
    product.discountPrice < product.price;

  if (hasStandardDiscount && product.price !== null && product.discountPrice !== null) {
    const pct = Math.round(
      ((product.price - product.discountPrice) / product.price) * 100
    );
    return {
      sellingPrice: product.discountPrice,
      originalPrice: product.price,
      discountPercent: Math.max(0, pct),
      hasOffer: true,
      isEventOffer: false,
      activeEvent: null,
    };
  }

  return {
    sellingPrice: product.effectivePrice,
    originalPrice: null,
    discountPercent: 0,
    hasOffer: false,
    isEventOffer: false,
    activeEvent: null,
  };
}

export function getCartItemResolvedPrice(
  item: CartItem,
  events: EventOffer[],
  now: number = Date.now()
): ResolvedProductPricing {
  return resolveProductPricing(item.product, events, now);
}

export function calculateEventSubtotal(
  items: CartItem[],
  events: EventOffer[],
  now: number = Date.now()
): { itemCount: number; subtotal: number } {
  let itemCount = 0;
  let subtotal = 0;
  for (const item of items) {
    itemCount += item.quantity;
    const pricing = resolveProductPricing(item.product, events, now);
    if (pricing.sellingPrice !== null && pricing.sellingPrice > 0) {
      subtotal += pricing.sellingPrice * item.quantity;
    }
  }
  return { itemCount, subtotal };
}

export interface SpecialOfferFilterOptions {
  eventId?: string;
  category?: string;
  minPrice?: number | null;
  maxPrice?: number | null;
  searchQuery?: string;
  sortBy?: OfferSortOption;
}

/**
 * Shared active offer filter for BOTH the CategoryBar visibility check
 * and the Special Offers storefront view. Strictly published products only.
 */
export function getOfferProducts(
  products: Product[],
  events: EventOffer[],
  now: number = Date.now()
): Product[] {
  return products.filter(
    (product) =>
      product.isPublished && resolveProductPricing(product, events, now).hasOffer
  );
}

export function filterSpecialOfferProducts(
  products: Product[],
  events: EventOffer[],
  options: SpecialOfferFilterOptions = {},
  now: number = Date.now()
): Product[] {
  const {
    eventId = "all",
    category = "All",
    minPrice = null,
    maxPrice = null,
    searchQuery = "",
    sortBy = "highest_discount",
  } = options;

  const normalizedEvent = eventId.trim().toLowerCase();
  const normalizedCat = category.trim().toLowerCase();
  const needle = searchQuery.trim().toLowerCase();

  // Reuse shared getOfferProducts filter (strictly published + active offer only)
  const offerEntries = getOfferProducts(products, events, now).map(
    (product) => ({
      product,
      pricing: resolveProductPricing(product, events, now),
    })
  );

  const filtered = offerEntries.filter(({ product, pricing }) => {
    if (normalizedEvent && normalizedEvent !== "all") {
      if (
        !pricing.activeEvent ||
        pricing.activeEvent.id.trim().toLowerCase() !== normalizedEvent
      ) {
        return false;
      }
    }

    if (normalizedCat && normalizedCat !== "all") {
      if (product.category.trim().toLowerCase() !== normalizedCat) {
        return false;
      }
    }

    if (
      minPrice !== null &&
      (pricing.sellingPrice === null || pricing.sellingPrice < minPrice)
    ) {
      return false;
    }
    if (
      maxPrice !== null &&
      (pricing.sellingPrice === null || pricing.sellingPrice > maxPrice)
    ) {
      return false;
    }

    if (needle) {
      const hay = [
        product.id,
        product.name,
        product.rawName,
        product.category,
        product.subCategory,
        product.brand,
        product.tags.join(" "),
        pricing.activeEvent?.title || "",
        pricing.activeEvent?.badge || "",
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(needle)) return false;
    }

    return true;
  });

  if (sortBy === "highest_discount") {
    filtered.sort(
      (a, b) => b.pricing.discountPercent - a.pricing.discountPercent
    );
  } else if (sortBy === "price_asc") {
    filtered.sort(
      (a, b) =>
        (a.pricing.sellingPrice ?? Number.MAX_SAFE_INTEGER) -
        (b.pricing.sellingPrice ?? Number.MAX_SAFE_INTEGER)
    );
  } else if (sortBy === "price_desc") {
    filtered.sort(
      (a, b) => (b.pricing.sellingPrice ?? 0) - (a.pricing.sellingPrice ?? 0)
    );
  }

  return filtered.map((entry) => entry.product);
}

export function isLowStock(
  product: Pick<Product, "stockQuantity" | "inStock">
): boolean {
  return (
    product.inStock &&
    product.stockQuantity !== null &&
    product.stockQuantity > 0 &&
    product.stockQuantity <= 5
  );
}

export function getNormalizedProductId(product: Product): string {
  const raw = (product.raw ?? {}) as Record<string, unknown>;
  const candidate =
    product.id ||
    raw["Product ID"] ||
    raw["product id"] ||
    raw.productId ||
    raw.ID ||
    raw.id ||
    "";
  return String(candidate).trim();
}

function normalizeToken(raw: unknown): string {
  return String(raw ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

function readRawFieldByAliases(
  product: Product,
  aliases: string[]
): string {
  const raw = (product.raw ?? {}) as Record<string, unknown>;
  const entries = Object.entries(raw);
  if (entries.length === 0) return "";
  const wanted = new Set(aliases.map((a) => a.toLowerCase()));
  for (const [key, value] of entries) {
    const normalizedKey = key.trim().toLowerCase().replace(/[\s_-]+/g, "");
    if (wanted.has(normalizedKey)) {
      const text = String(value ?? "").trim();
      if (text) return text;
    }
  }
  return "";
}

function getProductCategoryToken(product: Product): string {
  return normalizeToken(
    product.category || readRawFieldByAliases(product, ["category", "cat"])
  );
}

function getProductFashionSectionToken(product: Product): string {
  return normalizeToken(
    product.fashionSection ||
      readRawFieldByAliases(product, [
        "fashionsection",
        "section",
        "gendersection",
      ])
  );
}

function getProductSubCategoryToken(product: Product): string {
  return normalizeToken(
    product.subCategory ||
      readRawFieldByAliases(product, ["subcategory", "subcat", "itemtype"])
  );
}

function getProductTagSet(product: Product): Set<string> {
  const set = new Set<string>();
  const rawTags =
    Array.isArray(product.tags) && product.tags.length > 0
      ? product.tags.join(",")
      : readRawFieldByAliases(product, ["tags", "tag"]);
  rawTags
    .split(",")
    .map((t) => normalizeToken(t))
    .filter(Boolean)
    .forEach((t) => set.add(t));
  return set;
}

function hasOverlappingTag(a: Set<string>, b: Set<string>): boolean {
  if (a.size === 0 || b.size === 0) return false;
  for (const tag of a) {
    if (b.has(tag)) return true;
  }
  return false;
}

/**
 * Ranks published related products by strict similarity priority with no duplicates:
 * 1. Same Category + same Fashion Section (when present) + same Sub-Category
 * 2. Same Category + same Sub-Category (even if Fashion Section differs/empty/Unisex)
 * 3. Same Category + (same Fashion Section OR overlapping comma-separated Tags)
 * 4. Same Category (fallback to fill up to `limit`)
 */
export function getRelatedProducts(
  product: Product,
  allProducts: Product[],
  limit = 8
): Product[] {
  const activeId = getNormalizedProductId(product).toLowerCase();
  const activeCat = getProductCategoryToken(product);
  const activeSection = getProductFashionSectionToken(product);
  const activeSub = getProductSubCategoryToken(product);
  const activeTags = getProductTagSet(product);

  if (!activeCat) return [];

  const tier1: Product[] = [];
  const tier2: Product[] = [];
  const tier3: Product[] = [];
  const tier4: Product[] = [];
  const seenIds = new Set<string>();
  if (activeId) seenIds.add(activeId);

  for (const candidate of allProducts) {
    if (!candidate.isPublished) continue;
    const candidateId = getNormalizedProductId(candidate).toLowerCase();
    if (candidateId && seenIds.has(candidateId)) continue;

    const candCat = getProductCategoryToken(candidate);
    if (candCat !== activeCat) continue;

    const candSection = getProductFashionSectionToken(candidate);
    const candSub = getProductSubCategoryToken(candidate);
    const candTags = getProductTagSet(candidate);

    const sameSub = Boolean(activeSub) && candSub === activeSub;
    const sameSection = Boolean(activeSection) && candSection === activeSection;
    const sharesTags = hasOverlappingTag(activeTags, candTags);

    if (candidateId) seenIds.add(candidateId);

    if (sameSub && sameSection) {
      tier1.push(candidate);
    } else if (sameSub) {
      tier2.push(candidate);
    } else if (sameSection || sharesTags) {
      tier3.push(candidate);
    } else {
      tier4.push(candidate);
    }
  }

  return [...tier1, ...tier2, ...tier3, ...tier4].slice(0, limit);
}

export function parseCouponsData(raw: unknown): CouponCode[] {
  if (!raw) return [];
  let parsed: unknown = raw;
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(parsed)) return [];
  const seen = new Set<string>();
  const result: CouponCode[] = [];
  for (const item of parsed) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const code = String(obj.code ?? "").trim().toUpperCase();
    if (!code || seen.has(code)) continue;
    seen.add(code);
    const value = Number(obj.value);
    const minOrder = Number(obj.minOrder);
    if (!Number.isFinite(value) || value <= 0) continue;
    const maxUsesRaw = Number(obj.maxUsesPerUser);
    const maxUsesPerUser =
      obj.maxUsesPerUser !== undefined &&
      obj.maxUsesPerUser !== null &&
      Number.isFinite(maxUsesRaw) &&
      maxUsesRaw >= 0
        ? Math.floor(maxUsesRaw)
        : undefined;
    result.push({
      code,
      discountType: obj.discountType === "percent" ? "percent" : "flat",
      value,
      minOrder: Number.isFinite(minOrder) && minOrder >= 0 ? minOrder : 0,
      ...(maxUsesPerUser !== undefined ? { maxUsesPerUser } : {}),
      active: Boolean(obj.active),
    });
  }
  return result;
}

export function serializeCouponsData(coupons: CouponCode[]): string {
  const cleaned = coupons
    .filter((c) => c.code.trim() && Number.isFinite(c.value) && c.value > 0)
    .map((c) => ({
      code: c.code.trim().toUpperCase(),
      discountType: c.discountType === "percent" ? "percent" : "flat",
      value: Number(c.value),
      minOrder: Math.max(0, Number(c.minOrder) || 0),
      ...(c.maxUsesPerUser !== undefined
        ? { maxUsesPerUser: Math.max(0, Math.floor(c.maxUsesPerUser)) }
        : {}),
      active: Boolean(c.active),
    }));
  return JSON.stringify(cleaned);
}

export function evaluateCoupon(
  rawCode: string,
  coupons: CouponCode[],
  subtotal: number,
  usedCouponCodes: string[] = []
): CouponEvaluation {
  const code = rawCode.trim().toUpperCase();
  if (!code) {
    return { valid: false, discount: 0, error: "Enter a promo code." };
  }
  const match = coupons.find((c) => c.code.trim().toUpperCase() === code);
  if (!match || !match.active) {
    return {
      valid: false,
      discount: 0,
      error: "Invalid or expired promo code.",
    };
  }
  const isOneTimeOrLimited =
    match.maxUsesPerUser === undefined || match.maxUsesPerUser === 1;
  const alreadyUsed = usedCouponCodes.some(
    (used) => used.trim().toUpperCase() === code
  );
  if (isOneTimeOrLimited && alreadyUsed) {
    return {
      valid: false,
      discount: 0,
      error: `Promo code ${match.code} has already been used on this account.`,
    };
  }
  if (match.minOrder > 0 && subtotal < match.minOrder) {
    return {
      valid: false,
      discount: 0,
      error: `Minimum order of ₹${Math.round(match.minOrder).toLocaleString("en-IN")} required for ${match.code}.`,
    };
  }
  const rawDiscount =
    match.discountType === "percent"
      ? Math.round((subtotal * match.value) / 100)
      : Math.round(match.value);
  const discount = Math.min(Math.max(0, rawDiscount), Math.max(0, subtotal));
  return { valid: true, coupon: match, discount };
}

export function buildWhatsAppSupportUrl(
  settings: Pick<StorefrontSettings, "support_whatsapp">,
  message?: string
): string {
  const text =
    message?.trim() ||
    `Hello ${CONFIG.STORE_NAME}! I have a quick question about your products / my order.`;
  return buildWhatsAppUrl(settings.support_whatsapp || undefined, text);
}

export function createEventSlugId(title: string): string {
  const base = title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 24);
  return `${base || "event"}-${Date.now().toString(36).slice(-4)}`;
}
