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
};

function cleanString(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value).trim();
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
  };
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
