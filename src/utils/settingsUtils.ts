import type { StorefrontSettings } from "../types";

export const DEFAULT_HERO_IMAGE_URL =
  "/src/assets/images/hero_streetwear_banner_1797786479772.jpg";

export const HERO_TARGET_OPTIONS = [
  "All",
  "Fashion",
  "Perfume",
  "Footwear",
  "Accessories",
  "Electronics",
  "Home & Living",
  "Trending",
  "Best Selling",
  "Custom URL",
] as const;

export type HeroTargetOption = (typeof HERO_TARGET_OPTIONS)[number];

export type CategoryImageKey =
  | "cat_img_all"
  | "cat_img_fashion"
  | "cat_img_perfume"
  | "cat_img_footwear"
  | "cat_img_accessories"
  | "cat_img_electronics"
  | "cat_img_home_living";

export const CATEGORY_IMAGE_KEY_MAP: Record<string, CategoryImageKey> = {
  All: "cat_img_all",
  Fashion: "cat_img_fashion",
  Perfume: "cat_img_perfume",
  Footwear: "cat_img_footwear",
  Accessories: "cat_img_accessories",
  Electronics: "cat_img_electronics",
  "Home & Living": "cat_img_home_living",
};

export const DEFAULT_STOREFRONT_SETTINGS: StorefrontSettings = {
  hero_image_url: "",
  hero_show_text: "true",
  hero_heading: "ZOODI Streetwear Collection",
  hero_subtitle: "Flat 20% Off | Heavyweight Tees & Joggers",
  hero_show_button: "true",
  hero_button_label: "Shop Now",
  hero_target: "All",
  hero_custom_url: "",
  cat_img_all: "",
  cat_img_fashion: "",
  cat_img_perfume: "",
  cat_img_footwear: "",
  cat_img_accessories: "",
  cat_img_electronics: "",
  cat_img_home_living: "",
  three_level_categories: "Fashion",
  fashion_sections: "Men, Women, Kids, Unisex",
  subcategories_men: "",
  subcategories_women: "",
  subcategories_kids: "",
  subcategories_fashion: "",
  delivery_charge_inr: "60",
  free_delivery_above_inr: "999",
  delivery_eta_text: "3-5 business days",
  cod_enabled: "true",
  upi_enabled: "true",
  upi_id: "",
  support_whatsapp: "",
  support_email: "",
  return_policy_days: "7",
  store_location: "Mannarkkad, Kerala",
  color_palette: "",
  EVENTS_DATA: "[]",
  COUPONS_DATA: "[]",
  HERO_BANNERS_DATA: "",
  HERO_SLIDER_SETTINGS: JSON.stringify({ autoPlay: true, intervalSec: 4 }),
};

function toCsvSetting(raw: unknown, fallbackCsv: string): string {
  if (raw === undefined || raw === null) {
    return formatSubCategoriesCsv(parseSubCategories(fallbackCsv));
  }
  return formatSubCategoriesCsv(parseSubCategories(raw));
}

function cleanString(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

function toNumericString(value: unknown, fallback: string): string {
  if (value === null || value === undefined) return fallback;
  const cleaned = String(value).replace(/[₹,\s]/g, "").trim();
  if (!cleaned) return fallback;
  const num = Number(cleaned);
  return Number.isFinite(num) && num >= 0 ? String(Math.round(num)) : fallback;
}

function toBooleanString(value: unknown, fallback: "true" | "false"): "true" | "false" {
  if (typeof value === "boolean") return value ? "true" : "false";
  const str = cleanString(value).toLowerCase();
  if (str === "true" || str === "1" || str === "yes") return "true";
  if (str === "false" || str === "0" || str === "no") return "false";
  return fallback;
}

export function isSettingTrue(value: string | boolean | undefined): boolean {
  if (typeof value === "boolean") return value;
  const str = cleanString(value).toLowerCase();
  return str === "true" || str === "1" || str === "yes";
}

export function isSafeHttpOrRelativeUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/")) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function normalizeStorefrontSettings(
  raw?: Record<string, unknown> | null
): StorefrontSettings {
  const source = raw ?? {};
  return {
    hero_image_url: cleanString(source.hero_image_url),
    hero_show_text: toBooleanString(
      source.hero_show_text,
      DEFAULT_STOREFRONT_SETTINGS.hero_show_text
    ),
    hero_heading:
      source.hero_heading !== undefined
        ? cleanString(source.hero_heading)
        : DEFAULT_STOREFRONT_SETTINGS.hero_heading,
    hero_subtitle:
      source.hero_subtitle !== undefined
        ? cleanString(source.hero_subtitle)
        : DEFAULT_STOREFRONT_SETTINGS.hero_subtitle,
    hero_show_button: toBooleanString(
      source.hero_show_button,
      DEFAULT_STOREFRONT_SETTINGS.hero_show_button
    ),
    hero_button_label:
      source.hero_button_label !== undefined
        ? cleanString(source.hero_button_label)
        : DEFAULT_STOREFRONT_SETTINGS.hero_button_label,
    hero_target:
      cleanString(source.hero_target) || DEFAULT_STOREFRONT_SETTINGS.hero_target,
    hero_custom_url: cleanString(source.hero_custom_url),
    cat_img_all: cleanString(source.cat_img_all),
    cat_img_fashion: cleanString(source.cat_img_fashion),
    cat_img_perfume: cleanString(source.cat_img_perfume),
    cat_img_footwear: cleanString(source.cat_img_footwear),
    cat_img_accessories: cleanString(source.cat_img_accessories),
    cat_img_electronics: cleanString(source.cat_img_electronics),
    cat_img_home_living: cleanString(source.cat_img_home_living),
    three_level_categories: toCsvSetting(
      source.three_level_categories,
      DEFAULT_STOREFRONT_SETTINGS.three_level_categories
    ),
    fashion_sections: toCsvSetting(
      source.fashion_sections,
      DEFAULT_STOREFRONT_SETTINGS.fashion_sections
    ),
    subcategories_men: toCsvSetting(
      source.subcategories_men,
      DEFAULT_STOREFRONT_SETTINGS.subcategories_men
    ),
    subcategories_women: toCsvSetting(
      source.subcategories_women,
      DEFAULT_STOREFRONT_SETTINGS.subcategories_women
    ),
    subcategories_kids: toCsvSetting(
      source.subcategories_kids,
      DEFAULT_STOREFRONT_SETTINGS.subcategories_kids
    ),
    subcategories_fashion: toCsvSetting(
      source.subcategories_fashion,
      DEFAULT_STOREFRONT_SETTINGS.subcategories_fashion
    ),
    delivery_charge_inr: toNumericString(
      source.delivery_charge_inr,
      DEFAULT_STOREFRONT_SETTINGS.delivery_charge_inr
    ),
    free_delivery_above_inr: toNumericString(
      source.free_delivery_above_inr,
      DEFAULT_STOREFRONT_SETTINGS.free_delivery_above_inr
    ),
    delivery_eta_text:
      cleanString(source.delivery_eta_text) ||
      DEFAULT_STOREFRONT_SETTINGS.delivery_eta_text,
    cod_enabled: toBooleanString(
      source.cod_enabled,
      DEFAULT_STOREFRONT_SETTINGS.cod_enabled
    ),
    upi_enabled: toBooleanString(
      source.upi_enabled,
      DEFAULT_STOREFRONT_SETTINGS.upi_enabled
    ),
    upi_id: cleanString(source.upi_id),
    support_whatsapp: cleanString(source.support_whatsapp).replace(/\D/g, ""),
    support_email: cleanString(source.support_email),
    return_policy_days: toNumericString(
      source.return_policy_days,
      DEFAULT_STOREFRONT_SETTINGS.return_policy_days
    ),
    store_location:
      cleanString(source.store_location) ||
      DEFAULT_STOREFRONT_SETTINGS.store_location,
    color_palette: cleanString(source.color_palette),
    EVENTS_DATA:
      source.EVENTS_DATA !== undefined && source.EVENTS_DATA !== null
        ? typeof source.EVENTS_DATA === "string"
          ? source.EVENTS_DATA.trim() || "[]"
          : JSON.stringify(source.EVENTS_DATA)
        : DEFAULT_STOREFRONT_SETTINGS.EVENTS_DATA,
    COUPONS_DATA:
      source.COUPONS_DATA !== undefined && source.COUPONS_DATA !== null
        ? typeof source.COUPONS_DATA === "string"
          ? source.COUPONS_DATA.trim() || "[]"
          : JSON.stringify(source.COUPONS_DATA)
        : DEFAULT_STOREFRONT_SETTINGS.COUPONS_DATA,
    HERO_BANNERS_DATA:
      source.HERO_BANNERS_DATA !== undefined && source.HERO_BANNERS_DATA !== null
        ? typeof source.HERO_BANNERS_DATA === "string"
          ? source.HERO_BANNERS_DATA.trim()
          : JSON.stringify(source.HERO_BANNERS_DATA)
        : DEFAULT_STOREFRONT_SETTINGS.HERO_BANNERS_DATA,
    HERO_SLIDER_SETTINGS:
      source.HERO_SLIDER_SETTINGS !== undefined &&
      source.HERO_SLIDER_SETTINGS !== null
        ? typeof source.HERO_SLIDER_SETTINGS === "string"
          ? source.HERO_SLIDER_SETTINGS.trim() ||
            DEFAULT_STOREFRONT_SETTINGS.HERO_SLIDER_SETTINGS
          : JSON.stringify(source.HERO_SLIDER_SETTINGS)
        : DEFAULT_STOREFRONT_SETTINGS.HERO_SLIDER_SETTINGS,
  };
}

/**
 * Parses a comma- or newline-separated subcategories_fashion value into a trimmed,
 * deduplicated (case-insensitive, preserving first casing) array with blanks removed.
 */
export function parseSubCategories(rawValue: unknown): string[] {
  const raw = cleanString(rawValue);
  if (!raw) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(/[\n,]+/)) {
    const cleaned = part.trim();
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(cleaned);
  }
  return result;
}

export function formatSubCategoriesCsv(items: string[]): string {
  return parseSubCategories(items.join(",")).join(", ");
}

/**
 * Merges multiple string arrays into a single case-insensitively deduplicated list,
 * preserving first-seen casing and skipping blanks.
 */
export function mergeSubCategoriesUnion(...lists: string[][]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const list of lists) {
    for (const raw of list) {
      const cleaned = raw.trim();
      if (!cleaned) continue;
      const key = cleaned.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      result.push(cleaned);
    }
  }
  return result;
}

export function isThreeLevelCategory(
  settings: Pick<StorefrontSettings, "three_level_categories">,
  category: string
): boolean {
  const needle = category.trim().toLowerCase();
  if (!needle || needle === "all") return false;
  return parseSubCategories(settings.three_level_categories).some(
    (entry) => entry.toLowerCase() === needle
  );
}

export function getFashionSections(
  settings: Pick<StorefrontSettings, "fashion_sections">
): string[] {
  return parseSubCategories(settings.fashion_sections);
}

/**
 * Resolves the Level 3 Sub-Categories for a selected Level 2 Fashion Section.
 * - Men → subcategories_men
 * - Women → subcategories_women
 * - Kids → subcategories_kids
 * - Unisex → deduped union of subcategories_men + subcategories_women + subcategories_fashion
 * - Empty / All / Other → deduped union of men + women + kids + subcategories_fashion
 */
export function getSubCategoriesForSection(
  settings: Pick<
    StorefrontSettings,
    | "subcategories_men"
    | "subcategories_women"
    | "subcategories_kids"
    | "subcategories_fashion"
  >,
  section: string
): string[] {
  const men = parseSubCategories(settings.subcategories_men);
  const women = parseSubCategories(settings.subcategories_women);
  const kids = parseSubCategories(settings.subcategories_kids);
  const fallback = parseSubCategories(settings.subcategories_fashion);
  const normalized = section.trim().toLowerCase();

  if (normalized === "men") return men;
  if (normalized === "women") return women;
  if (normalized === "kids") return kids;
  if (normalized === "unisex") {
    return mergeSubCategoriesUnion(men, women, fallback);
  }
  return mergeSubCategoriesUnion(men, women, kids, fallback);
}

export function addSubCategory(
  list: string[],
  candidate: string
): { next: string[]; error?: string } {
  const cleaned = candidate.trim();
  if (!cleaned) {
    return { next: list, error: "Enter a sub-category name." };
  }
  const normalized = cleaned.toLowerCase();
  if (list.some((item) => item.trim().toLowerCase() === normalized)) {
    return { next: list, error: `"${cleaned}" already exists.` };
  }
  return { next: [...list, cleaned] };
}

export function renameSubCategory(
  list: string[],
  index: number,
  nextName: string
): { next: string[]; error?: string } {
  if (index < 0 || index >= list.length) {
    return { next: list, error: "Invalid sub-category selected." };
  }
  const cleaned = nextName.trim();
  if (!cleaned) {
    return { next: list, error: "Sub-category name cannot be empty." };
  }
  const normalized = cleaned.toLowerCase();
  const isDuplicate = list.some(
    (item, idx) => idx !== index && item.trim().toLowerCase() === normalized
  );
  if (isDuplicate) {
    return { next: list, error: `"${cleaned}" already exists.` };
  }
  const next = list.map((item, idx) => (idx === index ? cleaned : item));
  return { next };
}

export function removeSubCategory(list: string[], index: number): string[] {
  return list.filter((_, idx) => idx !== index);
}

export function getCategoryImageUrl(
  settings: StorefrontSettings,
  category: string
): string {
  const key = CATEGORY_IMAGE_KEY_MAP[category];
  if (!key) return "";
  const url = settings[key]?.trim() ?? "";
  return isSafeHttpOrRelativeUrl(url) ? url : "";
}
