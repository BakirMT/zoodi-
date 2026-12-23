import { CONFIG } from "../config";
import type {
  CartItem,
  CustomerDetails,
  Product,
  ProductSpec,
  PublishStatus,
  RawSheetRecord,
} from "../types";

const BASE_META_FIELDS = new Set([
  "category",
  "product id",
  "product name",
  "brand",
  "origin",
  "collection",
  "price (inr)",
  "discount price (inr)",
  "stock quantity",
  "image url(s)",
  "image urls",
  "status",
  "publish",
  "tags",
  "tag",
  "description",
]);

export const HOMEPAGE_SECTION_TAGS = [
  "Trending",
  "Best Selling",
  "New Arrivals",
  "Featured",
] as const;

export type HomepageSectionTag = (typeof HOMEPAGE_SECTION_TAGS)[number];

export interface HomepageSectionDefinition {
  tag: HomepageSectionTag;
  title: string;
  slug: string;
}

export const HOMEPAGE_SECTIONS: readonly HomepageSectionDefinition[] = [
  { tag: "Trending", title: "Trending Now", slug: "trending" },
  { tag: "Best Selling", title: "Best Selling", slug: "best-selling" },
  { tag: "New Arrivals", title: "New Arrivals", slug: "new-arrivals" },
  { tag: "Featured", title: "Featured", slug: "featured" },
] as const;

const SPEC_LABEL_MAP: Record<string, string> = {
  "style number": "Style No",
  "product style": "Product Style",
  "fit type": "Fit",
  "sleeve type": "Sleeve",
  "pattern / print": "Pattern",
  "color count": "Color Options",
  "package details": "Packaging",
  "accessories included": "Included",
  "volume (ml/g)": "Volume",
  "fragrance notes / scent": "Fragrance Notes",
  "concentration (edp/edt/attar)": "Concentration",
  "footwear type": "Type",
  "size (uk/eu)": "Size",
  "sole type": "Sole",
  "closure type": "Closure",
  "accessory type": "Type",
  "size / dimensions": "Dimensions",
  "dimensions / size": "Dimensions",
  "model number": "Model No",
  "power specs": "Power",
  "battery / capacity": "Battery",
  "box contents": "Box Contents",
  "usage / care instructions": "Care",
};

function toCleanString(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

function toFiniteNumber(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const raw = String(value).replace(/[₹,\s]/g, "").trim();
  if (!raw) return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

export function isValidImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/")) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * Splits a comma- or newline-separated Image URL(s) cell and drops invalid
 * placeholders such as "n", "N/A", or empty strings.
 */
export function parseImageUrls(rawValue: unknown): string[] {
  const raw = toCleanString(rawValue);
  if (!raw) return [];
  return raw
    .split(/[\n,]+/)
    .map((part) => part.trim())
    .filter(isValidImageUrl);
}

export function calculateDiscountPercent(
  price: number | null,
  discountPrice: number | null
): number {
  if (price === null || discountPrice === null || price <= 0) return 0;
  if (discountPrice >= price) return 0;
  return Math.round(((price - discountPrice) / price) * 100);
}

export function parsePublishStatus(rawValue: unknown): PublishStatus {
  return toCleanString(rawValue).toLowerCase() === "published"
    ? "Published"
    : "Draft";
}

function canonicalizeTag(rawTag: string): string {
  const lower = rawTag.trim().toLowerCase();
  const match = HOMEPAGE_SECTION_TAGS.find((t) => t.toLowerCase() === lower);
  return match ?? rawTag.trim();
}

/**
 * Splits a comma- or newline-separated Tags cell, trims items, drops blanks,
 * and deduplicates case-insensitively while preserving canonical homepage tag casing.
 */
export function parseTags(rawValue: unknown): string[] {
  const raw = toCleanString(rawValue);
  if (!raw) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(/[\n,]+/)) {
    const cleaned = part.trim();
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(canonicalizeTag(cleaned));
  }
  return result;
}

export function formatTagsCsv(tags: string[]): string {
  const cleaned = parseTags(tags.join(","));
  return cleaned.join(", ");
}

export function hasProductTag(product: Pick<Product, "tags">, tag: string): boolean {
  const needle = tag.trim().toLowerCase();
  if (!needle) return false;
  return product.tags.some((t) => t.trim().toLowerCase() === needle);
}

/**
 * Toggles a single tag ON or OFF while preserving deterministic order
 * (homepage tags in canonical order first, then any custom tags).
 */
export function toggleProductTag(currentTags: string[], tag: string): string[] {
  const target = canonicalizeTag(tag);
  const targetLower = target.toLowerCase();
  const normalized = parseTags(currentTags.join(","));
  const exists = normalized.some((t) => t.toLowerCase() === targetLower);
  const next = exists
    ? normalized.filter((t) => t.toLowerCase() !== targetLower)
    : [...normalized, target];

  const sectionOrder = new Map<string, number>(
    HOMEPAGE_SECTION_TAGS.map((t, idx) => [t.toLowerCase(), idx])
  );
  return [...next].sort((a, b) => {
    const aIdx = sectionOrder.get(a.toLowerCase());
    const bIdx = sectionOrder.get(b.toLowerCase());
    if (aIdx !== undefined && bIdx !== undefined) return aIdx - bIdx;
    if (aIdx !== undefined) return -1;
    if (bIdx !== undefined) return 1;
    return 0;
  });
}

/**
 * Returns only Published products carrying the exact homepage tag (case-insensitive, trimmed).
 */
export function getProductsBySectionTag(
  products: Product[],
  tag: HomepageSectionTag
): Product[] {
  return products.filter((p) => p.isPublished && hasProductTag(p, tag));
}

export function getPopulatedHomepageSections(
  products: Product[]
): Array<HomepageSectionDefinition & { products: Product[] }> {
  return HOMEPAGE_SECTIONS.map((section) => ({
    ...section,
    products: getProductsBySectionTag(products, section.tag),
  })).filter((section) => section.products.length > 0);
}

export function deriveDisplayName(
  raw: RawSheetRecord,
  _category: string,
  id: string
): string {
  const explicitName = toCleanString(raw["Product Name"]);
  if (explicitName) return explicitName;

  // Use only real sheet fields (never hardcoded sample product names)
  const productStyle = toCleanString(raw["Product Style"]);
  const color = toCleanString(raw["Color"]);
  if (productStyle) {
    return color ? `${productStyle} - ${color}` : productStyle;
  }
  return id || "Untitled Product";
}

export function extractSizes(raw: RawSheetRecord): string[] {
  const rawSize = toCleanString(raw["Size"]);
  if (rawSize && !rawSize.toLowerCase().includes("n/a")) {
    const parts = rawSize
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length > 0 && parts.length <= 8) return parts;
  }

  const volume = toCleanString(raw["Volume (ml/g)"]);
  if (volume) return [volume];

  return [];
}

export function extractSpecs(raw: RawSheetRecord): ProductSpec[] {
  const specs: ProductSpec[] = [];
  for (const [key, rawValue] of Object.entries(raw)) {
    const normalizedKey = key.trim().toLowerCase();
    if (BASE_META_FIELDS.has(normalizedKey)) continue;

    const value = toCleanString(rawValue);
    if (!value) continue;
    if (value.toLowerCase() === "n/a" || value.toLowerCase() === "none") continue;

    const label = SPEC_LABEL_MAP[normalizedKey] ?? key.trim();
    specs.push({ label, value });
  }
  return specs;
}

export function normalizeProduct(
  raw: RawSheetRecord,
  fallbackCategory = ""
): Product {
  const id = toCleanString(raw["Product ID"]) || "ZD-ITEM";
  const category = toCleanString(raw["Category"]) || fallbackCategory || "General";
  const rawName = toCleanString(raw["Product Name"]);
  const name = deriveDisplayName(raw, category, id);
  const brand = toCleanString(raw["Brand"]);
  const origin = toCleanString(raw["Origin"]);
  const collection = toCleanString(raw["Collection"]);

  const price = toFiniteNumber(raw["Price (INR)"]);
  const discountPrice = toFiniteNumber(raw["Discount Price (INR)"]);
  const effectivePrice =
    discountPrice !== null && discountPrice > 0
      ? discountPrice
      : price !== null && price > 0
        ? price
        : null;
  const discountPercent = calculateDiscountPercent(price, discountPrice);

  const stockQuantity = toFiniteNumber(raw["Stock Quantity"]);
  const rawStatus = toCleanString(raw["Status"]);
  const inStock = rawStatus
    ? rawStatus.toLowerCase().includes("in stock")
    : stockQuantity === null
      ? true
      : stockQuantity > 0;
  const status = rawStatus || (inStock ? "In Stock" : "Out of Stock");

  const publishStatus = parsePublishStatus(raw["Publish"] ?? raw["publish"]);
  const isPublished = publishStatus === "Published";
  const tags = parseTags(
    raw["Tags"] ?? raw["tags"] ?? raw["Tag"] ?? raw["tag"] ?? ""
  );

  const rawImageField = toCleanString(
    raw["Image URL(s)"] ?? raw["Image URLs"] ?? ""
  );
  const images = parseImageUrls(rawImageField);

  const description = toCleanString(raw["Description"]);

  return {
    id,
    name,
    rawName,
    category,
    brand,
    origin,
    collection,
    price,
    discountPrice,
    effectivePrice,
    discountPercent,
    stockQuantity,
    status,
    inStock,
    publishStatus,
    isPublished,
    tags,
    description,
    images,
    rawImageField,
    sizes: extractSizes(raw),
    specs: extractSpecs(raw),
    raw,
  };
}

/**
 * Customer storefront filter: returns ONLY rows explicitly marked "Published"
 * (case-insensitive, trimmed). Any "Draft", empty, or missing Publish value is hidden.
 */
export function filterPublishedProducts(products: Product[]): Product[] {
  return products.filter((product) => product.isPublished);
}

export function formatINR(amount: number | null): string {
  if (amount === null || !Number.isFinite(amount)) return "—";
  return `${CONFIG.CURRENCY_SYMBOL}${Math.round(amount).toLocaleString("en-IN")}`;
}

export function filterProducts(
  products: Product[],
  category: string,
  searchQuery: string
): Product[] {
  const q = searchQuery.trim().toLowerCase();
  const normalizedCategory = category.trim().toLowerCase();

  return products.filter((product) => {
    const matchesCategory =
      !normalizedCategory ||
      normalizedCategory === "all" ||
      product.category.toLowerCase() === normalizedCategory;
    if (!matchesCategory) return false;

    if (!q) return true;
    const haystack = [
      product.id,
      product.name,
      product.rawName,
      product.category,
      product.brand,
      product.collection,
      product.description,
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });
}

export function calculateCartTotals(items: CartItem[]): {
  itemCount: number;
  subtotal: number;
  delivery: number;
  total: number;
  hasUnpricedItems: boolean;
} {
  let itemCount = 0;
  let subtotal = 0;
  let hasUnpricedItems = false;

  for (const item of items) {
    itemCount += item.quantity;
    if (item.product.effectivePrice !== null) {
      subtotal += item.product.effectivePrice * item.quantity;
    } else {
      hasUnpricedItems = true;
    }
  }

  const delivery = 0;
  return {
    itemCount,
    subtotal,
    delivery,
    total: subtotal + delivery,
    hasUnpricedItems,
  };
}

/**
 * Validates a 10-digit Indian mobile number.
 * Strips spaces/dashes/punctuation and allows an optional leading 91/+91 country code.
 */
export function validateIndianPhone(phone: string): boolean {
  const digits = phone.replace(/\D/g, "");
  const local =
    digits.length === 12 && digits.startsWith("91") ? digits.slice(2) : digits;
  return /^[6-9]\d{9}$/.test(local);
}

export function buildWhatsAppOrderUrl(
  items: CartItem[],
  customer?: Partial<CustomerDetails>,
  orderId?: string
): string {
  const totals = calculateCartTotals(items);
  const lines: string[] = [
    `New Order - ${CONFIG.STORE_NAME}`,
    `Order ID: ${orderId || "N/A"}`,
    "",
  ];

  if (items.length === 1) {
    const item = items[0];
    const unit = item.product.effectivePrice;
    lines.push(
      `Product: ${item.product.name} (${item.product.id})`,
      `Option/Size: ${item.selectedOption?.trim() || "N/A"}`,
      `Quantity: ${item.quantity}`,
      `Price: ${unit !== null ? `${formatINR(unit)} x${item.quantity}` : "—"}`,
      `Total Amount: ${formatINR(totals.total)}`
    );
  } else {
    items.forEach((item, index) => {
      const unit = item.product.effectivePrice;
      lines.push(
        `Product ${index + 1}: ${item.product.name} (${item.product.id})`,
        `Option/Size: ${item.selectedOption?.trim() || "N/A"}`,
        `Quantity: ${item.quantity}`,
        `Price: ${unit !== null ? `${formatINR(unit)} x${item.quantity}` : "—"}`,
        ""
      );
    });
    lines.push(`Total Amount: ${formatINR(totals.total)}`);
  }

  lines.push(
    "",
    "Customer Details:",
    `Name: ${customer?.name?.trim() || "N/A"}`,
    `Phone: ${customer?.phone?.trim() || "N/A"}`,
    `Email: ${customer?.email?.trim() || "N/A"}`,
    `Address: ${customer?.address?.trim() || "N/A"}`
  );

  const text = encodeURIComponent(lines.join("\n"));
  return `https://wa.me/${CONFIG.WHATSAPP_NUMBER}?text=${text}`;
}

export function buildWhatsAppProductUrl(
  product: Product,
  selectedOption?: string
): string {
  const optionLine = selectedOption ? `Selected Option: ${selectedOption}\n` : "";
  const message = [
    `Hello *${CONFIG.STORE_NAME}*! I want to buy:`,
    `*${product.name}*`,
    `Product ID: ${product.id}`,
    optionLine ? optionLine.trim() : null,
    product.effectivePrice !== null ? `Price: ${formatINR(product.effectivePrice)}` : null,
    "",
    "Please confirm availability and delivery details.",
  ]
    .filter((line) => line !== null)
    .join("\n");

  return `https://wa.me/${CONFIG.WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}
