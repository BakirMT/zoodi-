import { CONFIG } from "../config";
import type {
  CartItem,
  CustomerDetails,
  Product,
  ProductSpec,
  PublishStatus,
  RawSheetRecord,
} from "../types";
import {
  parseColorImages,
  parseColorList,
} from "./colorUtils";

const BASE_META_FIELDS = new Set([
  "category",
  "fashion section",
  "fashionsection",
  "sub-category",
  "subcategory",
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
  "color",
  "colors",
  "color count",
  "color images",
  "out of stock colors",
  "status",
  "publish",
  "tags",
  "tag",
  "description",
  "event id",
  "eventid",
  "event price",
  "eventprice",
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

export function getRawFieldCaseInsensitive(
  raw: RawSheetRecord,
  ...candidates: string[]
): string {
  const lowered = new Set(candidates.map((c) => c.trim().toLowerCase()));
  for (const [key, value] of Object.entries(raw)) {
    if (lowered.has(key.trim().toLowerCase())) {
      return toCleanString(value);
    }
  }
  return "";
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
  const fashionSection = getRawFieldCaseInsensitive(
    raw,
    "Fashion Section",
    "FashionSection"
  );
  const subCategory = getRawFieldCaseInsensitive(
    raw,
    "Sub-Category",
    "SubCategory"
  );
  const sleeveType = getRawFieldCaseInsensitive(
    raw,
    "Sleeve Type",
    "Sleeve"
  );
  const fitType = getRawFieldCaseInsensitive(raw, "Fit Type", "Fit");
  const concentration = getRawFieldCaseInsensitive(
    raw,
    "Concentration (EDP/EDT/Attar)",
    "Concentration"
  );
  const gender = getRawFieldCaseInsensitive(raw, "Gender");
  const fragranceNotes = getRawFieldCaseInsensitive(
    raw,
    "Fragrance Notes / Scent",
    "Fragrance Notes",
    "Scent"
  );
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
  const isOutByStatus = rawStatus.toLowerCase().includes("out of stock");
  const isOutByQty = stockQuantity !== null && stockQuantity <= 0;
  const inStock = isOutByStatus || isOutByQty
    ? false
    : rawStatus
      ? rawStatus.toLowerCase().includes("in stock")
      : true;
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

  const colors = parseColorList(
    getRawFieldCaseInsensitive(raw, "Color", "Colors")
  );
  const colorImages = parseColorImages(
    getRawFieldCaseInsensitive(raw, "Color Images", "ColorImages")
  );
  const outOfStockColors = parseColorList(
    getRawFieldCaseInsensitive(
      raw,
      "Out of Stock Colors",
      "OutOfStockColors"
    )
  );

  const eventId = getRawFieldCaseInsensitive(raw, "Event ID", "EventID");
  const rawEventPrice = toFiniteNumber(
    getRawFieldCaseInsensitive(raw, "Event Price", "EventPrice")
  );
  const eventPrice =
    rawEventPrice !== null && rawEventPrice > 0 ? rawEventPrice : null;

  const description = toCleanString(raw["Description"]);

  return {
    id,
    name,
    rawName,
    category,
    fashionSection,
    subCategory,
    sleeveType,
    fitType,
    concentration,
    gender,
    fragranceNotes,
    brand,
    origin,
    collection,
    price,
    discountPrice,
    effectivePrice,
    discountPercent,
    eventId,
    eventPrice,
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
    colors,
    colorImages,
    outOfStockColors,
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

export type ProductSortOption = "default" | "price_asc" | "price_desc";

export interface CatalogFilterOptions {
  category: string;
  fashionSection?: string;
  subCategories?: string[];
  sleeveTypes?: string[];
  fitTypes?: string[];
  brands?: string[];
  concentrations?: string[];
  genders?: string[];
  perfumeKeywords?: string[];
  tags?: HomepageSectionTag[];
  inStockOnly?: boolean;
  sortBy?: ProductSortOption;
  searchQuery?: string;
}

export interface SubCategoryCount {
  name: string;
  count: number;
}

function toLowerSet(values?: string[]): Set<string> {
  return new Set(
    (values ?? []).map((v) => v.trim().toLowerCase()).filter(Boolean)
  );
}

function matchesSmartSearch(product: Product, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const productStyle = getRawFieldCaseInsensitive(product.raw, "Product Style");
  const haystack = [
    product.id,
    product.name,
    product.rawName,
    product.category,
    product.fashionSection,
    product.subCategory,
    productStyle,
    product.sleeveType,
    product.fitType,
    product.brand,
    product.collection,
    product.concentration,
    product.gender,
    product.fragranceNotes,
    product.tags.join(" "),
    product.description,
  ]
    .join(" ")
    .toLowerCase();
  return haystack.includes(q);
}

export function isProductAvailable(product: Product): boolean {
  return (
    product.inStock &&
    (product.stockQuantity === null || product.stockQuantity > 0)
  );
}

export function applyCatalogFilters(
  products: Product[],
  options: CatalogFilterOptions
): Product[] {
  const normalizedCategory = options.category.trim().toLowerCase();
  const normalizedSection = (options.fashionSection ?? "").trim().toLowerCase();
  const subCatSet = toLowerSet(options.subCategories);
  const sleeveSet = toLowerSet(options.sleeveTypes);
  const fitSet = toLowerSet(options.fitTypes);
  const brandSet = toLowerSet(options.brands);
  const concentrationSet = toLowerSet(options.concentrations);
  const genderSet = toLowerSet(options.genders);
  const keywordList = Array.from(toLowerSet(options.perfumeKeywords));
  const selectedTags = options.tags ?? [];
  const inStockOnly = Boolean(options.inStockOnly);
  const sortBy = options.sortBy ?? "default";
  const searchQuery = options.searchQuery ?? "";

  const filtered = products.filter((product) => {
    const matchesCategory =
      !normalizedCategory ||
      normalizedCategory === "all" ||
      product.category.toLowerCase() === normalizedCategory;
    if (!matchesCategory) return false;

    if (normalizedSection && normalizedSection !== "all") {
      const pSection = product.fashionSection.trim().toLowerCase();
      if (!pSection || pSection !== normalizedSection) return false;
    }

    if (subCatSet.size > 0) {
      const pSub = product.subCategory.trim().toLowerCase();
      if (!pSub || !subCatSet.has(pSub)) return false;
    }

    if (sleeveSet.size > 0) {
      const pSleeve = product.sleeveType.trim().toLowerCase();
      if (!pSleeve || !sleeveSet.has(pSleeve)) return false;
    }

    if (fitSet.size > 0) {
      const pFit = product.fitType.trim().toLowerCase();
      if (!pFit || !fitSet.has(pFit)) return false;
    }

    if (brandSet.size > 0) {
      const pBrand = product.brand.trim().toLowerCase();
      if (!pBrand || !brandSet.has(pBrand)) return false;
    }

    if (concentrationSet.size > 0) {
      const pConc = product.concentration.trim().toLowerCase();
      if (!pConc || !concentrationSet.has(pConc)) return false;
    }

    if (genderSet.size > 0) {
      const pGender = product.gender.trim().toLowerCase();
      if (!pGender || !genderSet.has(pGender)) return false;
    }

    if (keywordList.length > 0) {
      const scentText = [
        product.fragranceNotes,
        product.name,
        product.rawName,
        product.description,
      ]
        .join(" ")
        .toLowerCase();
      const matchesKeyword = keywordList.some((kw) => scentText.includes(kw));
      if (!matchesKeyword) return false;
    }

    if (selectedTags.length > 0) {
      const hasAnyTag = selectedTags.some((tag) => hasProductTag(product, tag));
      if (!hasAnyTag) return false;
    }

    if (inStockOnly && !isProductAvailable(product)) {
      return false;
    }

    return matchesSmartSearch(product, searchQuery);
  });

  if (sortBy === "default") return filtered;

  return [...filtered].sort((a, b) => {
    const aPrice = a.effectivePrice;
    const bPrice = b.effectivePrice;
    if (aPrice === null && bPrice === null) return 0;
    if (aPrice === null) return 1;
    if (bPrice === null) return -1;
    return sortBy === "price_asc" ? aPrice - bPrice : bPrice - aPrice;
  });
}

export function filterProducts(
  products: Product[],
  category: string,
  searchQuery: string
): Product[] {
  return applyCatalogFilters(products, { category, searchQuery });
}

/**
 * Counts Published Fashion products per sub-category (case-insensitive).
 * Uses `allowedSubCategories` from Google Sheets Settings as the canonical list;
 * only falls back to distinct populated product values if Settings is empty.
 */
export function getSubCategoryCounts(
  products: Product[],
  allowedSubCategories: string[]
): SubCategoryCount[] {
  const publishedFashion = products.filter(
    (p) => p.isPublished && p.category.trim().toLowerCase() === "fashion"
  );

  const countMap = new Map<string, number>();
  const casingFromProducts = new Map<string, string>();
  for (const product of publishedFashion) {
    const clean = product.subCategory.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    countMap.set(key, (countMap.get(key) || 0) + 1);
    if (!casingFromProducts.has(key)) {
      casingFromProducts.set(key, clean);
    }
  }

  if (allowedSubCategories.length > 0) {
    return allowedSubCategories.map((name) => ({
      name,
      count: countMap.get(name.trim().toLowerCase()) || 0,
    }));
  }

  return Array.from(casingFromProducts.entries()).map(([key, name]) => ({
    name,
    count: countMap.get(key) || 0,
  }));
}

/**
 * Returns only Fashion sub-categories that currently have at least 1 Published product.
 */
export function getPopulatedSubCategories(
  products: Product[],
  allowedSubCategories: string[]
): SubCategoryCount[] {
  return getSubCategoryCounts(products, allowedSubCategories).filter(
    (entry) => entry.count > 0
  );
}

const KNOWN_PERFUME_KEYWORDS = [
  "Oud",
  "Amber",
  "Musk",
  "Vanilla",
  "Rose",
  "Sandalwood",
  "Citrus",
  "Woody",
  "Fresh",
  "Floral",
  "Spicy",
  "Jasmine",
  "Leather",
  "Aquatic",
] as const;

function filterPublishedByCategory(
  products: Product[],
  category: string
): Product[] {
  const norm = category.trim().toLowerCase();
  return products.filter((p) => {
    if (!p.isPublished) return false;
    if (!norm || norm === "all") return true;
    return p.category.trim().toLowerCase() === norm;
  });
}

/**
 * Counts Published products per Level 2 Fashion Section (case-insensitive).
 */
export function getFashionSectionCounts(
  products: Product[],
  category: string,
  sections: string[]
): SubCategoryCount[] {
  const scoped = filterPublishedByCategory(products, category);
  const countMap = new Map<string, number>();
  for (const product of scoped) {
    const clean = product.fashionSection.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    countMap.set(key, (countMap.get(key) || 0) + 1);
  }
  return sections.map((name) => ({
    name,
    count: countMap.get(name.trim().toLowerCase()) || 0,
  }));
}

/**
 * Counts Published products per Level 3 Sub-Category within a given category
 * and optional Level 2 Fashion Section.
 */
export function getSubCategoryCountsForSection(
  products: Product[],
  category: string,
  fashionSection: string,
  allowedSubCategories: string[]
): SubCategoryCount[] {
  const normSection = fashionSection.trim().toLowerCase();
  const scoped = filterPublishedByCategory(products, category).filter((p) => {
    if (!normSection || normSection === "all") return true;
    return p.fashionSection.trim().toLowerCase() === normSection;
  });

  const countMap = new Map<string, number>();
  const casingFromProducts = new Map<string, string>();
  for (const product of scoped) {
    const clean = product.subCategory.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    countMap.set(key, (countMap.get(key) || 0) + 1);
    if (!casingFromProducts.has(key)) {
      casingFromProducts.set(key, clean);
    }
  }

  if (allowedSubCategories.length > 0) {
    return allowedSubCategories.map((name) => ({
      name,
      count: countMap.get(name.trim().toLowerCase()) || 0,
    }));
  }

  return Array.from(casingFromProducts.entries()).map(([key, name]) => ({
    name,
    count: countMap.get(key) || 0,
  }));
}

/**
 * Builds distinct attribute chips (e.g., Sleeve Type, Fit Type, Brand, Concentration, Gender)
 * with Published product counts for the given category scope.
 */
export function getDistinctAttributeCounts(
  products: Product[],
  category: string,
  getter: (product: Product) => string,
  fashionSection?: string
): SubCategoryCount[] {
  const normSection = (fashionSection ?? "").trim().toLowerCase();
  const scoped = filterPublishedByCategory(products, category).filter((p) => {
    if (!normSection || normSection === "all") return true;
    return p.fashionSection.trim().toLowerCase() === normSection;
  });
  const countMap = new Map<string, number>();
  const labelMap = new Map<string, string>();

  for (const product of scoped) {
    const clean = getter(product).trim();
    if (!clean) continue;
    const lower = clean.toLowerCase();
    if (lower === "n/a" || lower === "none") continue;
    countMap.set(lower, (countMap.get(lower) || 0) + 1);
    if (!labelMap.has(lower)) labelMap.set(lower, clean);
  }

  return Array.from(labelMap.entries())
    .map(([key, name]) => ({ name, count: countMap.get(key) || 0 }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/**
 * Scans Published Perfume products for common fragrance keywords (e.g., Oud, Amber, Musk)
 * across Fragrance Notes / Scent, Product Name, and Description.
 */
export function getPerfumeKeywordChips(products: Product[]): SubCategoryCount[] {
  const perfumes = filterPublishedByCategory(products, "Perfume");
  const results: SubCategoryCount[] = [];

  for (const keyword of KNOWN_PERFUME_KEYWORDS) {
    const kwLower = keyword.toLowerCase();
    let count = 0;
    for (const product of perfumes) {
      const text = [
        product.fragranceNotes,
        product.name,
        product.rawName,
        product.description,
      ]
        .join(" ")
        .toLowerCase();
      if (text.includes(kwLower)) count += 1;
    }
    if (count > 0) {
      results.push({ name: keyword, count });
    }
  }

  return results.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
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
    const unit =
      item.unitPriceOverride !== undefined && item.unitPriceOverride > 0
        ? item.unitPriceOverride
        : item.product.effectivePrice;
    if (unit !== null) {
      subtotal += unit * item.quantity;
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

export function getCartLineKey(item: Pick<CartItem, "product" | "selectedOption" | "selectedSize" | "selectedColor">): string {
  const sizePart = (item.selectedSize ?? item.selectedOption ?? "").trim().toLowerCase();
  const colorPart = (item.selectedColor ?? "").trim().toLowerCase();
  return `${item.product.id}__${sizePart}__${colorPart}`;
}

export function formatCartItemVariant(
  item: Pick<CartItem, "selectedOption" | "selectedSize" | "selectedColor">
): string {
  const size = (item.selectedSize ?? "").trim();
  const color = (item.selectedColor ?? "").trim();
  if (size && color) return `${color} / ${size}`;
  if (color) return color;
  if (size) return size;
  return (item.selectedOption ?? "").trim();
}

export interface WhatsAppOrderExtras {
  deliveryCharge?: number;
  paymentMethod?: string;
  grandTotal?: number;
  supportWhatsApp?: string;
  couponCode?: string;
  couponDiscount?: number;
}

export function buildWhatsAppOrderUrl(
  items: CartItem[],
  customer?: Partial<CustomerDetails>,
  orderId?: string,
  extras?: WhatsAppOrderExtras
): string {
  const totals = calculateCartTotals(items);
  const deliveryCharge = extras?.deliveryCharge ?? 0;
  const couponDiscount = Math.max(0, extras?.couponDiscount ?? 0);
  const grandTotal =
    extras?.grandTotal ??
    Math.max(0, totals.subtotal - couponDiscount) + deliveryCharge;
  const waNumber = (extras?.supportWhatsApp || CONFIG.WHATSAPP_NUMBER).replace(/\D/g, "") || CONFIG.WHATSAPP_NUMBER;

  const lines: string[] = [
    `New Order - ${CONFIG.STORE_NAME}`,
    `Order ID: ${orderId || "N/A"}`,
    "",
  ];

  if (items.length === 1) {
    const item = items[0];
    const unit =
      item.unitPriceOverride !== undefined && item.unitPriceOverride > 0
        ? item.unitPriceOverride
        : item.product.effectivePrice;
    const variant = formatCartItemVariant(item);
    lines.push(
      `Product: ${item.product.name} (${item.product.id})`,
      ...(item.eventTitle ? [`Offer Event: ${item.eventTitle}`] : []),
      ...(item.selectedSize ? [`Size: ${item.selectedSize}`] : []),
      ...(item.selectedColor ? [`Color: ${item.selectedColor}`] : []),
      ...(!item.selectedSize && !item.selectedColor
        ? [`Option/Size: ${variant || "N/A"}`]
        : []),
      `Quantity: ${item.quantity}`,
      `Price: ${unit !== null ? `${formatINR(unit)} x${item.quantity}` : "—"}`
    );
  } else {
    items.forEach((item, index) => {
      const unit =
        item.unitPriceOverride !== undefined && item.unitPriceOverride > 0
          ? item.unitPriceOverride
          : item.product.effectivePrice;
      const variant = formatCartItemVariant(item);
      lines.push(
        `Product ${index + 1}: ${item.product.name} (${item.product.id})`,
        ...(item.eventTitle ? [`Offer Event: ${item.eventTitle}`] : []),
        ...(item.selectedSize ? [`Size: ${item.selectedSize}`] : []),
        ...(item.selectedColor ? [`Color: ${item.selectedColor}`] : []),
        ...(!item.selectedSize && !item.selectedColor
          ? [`Option/Size: ${variant || "N/A"}`]
          : []),
        `Quantity: ${item.quantity}`,
        `Price: ${unit !== null ? `${formatINR(unit)} x${item.quantity}` : "—"}`,
        ""
      );
    });
  }

  lines.push(
    "",
    `Items Subtotal: ${formatINR(totals.subtotal)}`,
    ...(extras?.couponCode && couponDiscount > 0
      ? [`Promo Code (${extras.couponCode}): -${formatINR(couponDiscount)}`]
      : []),
    `Delivery Charge: ${deliveryCharge === 0 ? "FREE" : formatINR(deliveryCharge)}`,
    `Payment Method: ${extras?.paymentMethod || "COD"}`,
    `Grand Total: ${formatINR(grandTotal)}`,
    "",
    "Customer Details:",
    `Name: ${customer?.name?.trim() || "N/A"}`,
    `Phone: ${customer?.phone?.trim() || "N/A"}`,
    ...(customer?.alternatePhone?.trim()
      ? [`Alt Phone: ${customer.alternatePhone.trim()}`]
      : []),
    `Email: ${customer?.email?.trim() || "N/A"}`,
    `Address: ${customer?.address?.trim() || "N/A"}`,
    ...(customer?.pinCode?.trim() ? [`PIN Code: ${customer.pinCode.trim()}`] : []),
    ...(customer?.landmark?.trim() ? [`Landmark: ${customer.landmark.trim()}`] : []),
    ...(customer?.addressType?.trim() ? [`Address Type: ${customer.addressType.trim()}`] : []),
    ...(customer?.deliveryNote?.trim() ? [`Delivery Note: ${customer.deliveryNote.trim()}`] : [])
  );

  const text = encodeURIComponent(lines.join("\n"));
  return `https://wa.me/${waNumber}?text=${text}`;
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
