import type {
  HeroBannerSlide,
  HeroSliderSettings,
  StorefrontSettings,
} from "../types";
import { isSafeHttpOrRelativeUrl, isSettingTrue } from "./settingsUtils";

export const MAX_HERO_SLIDES = 6;
export const HERO_INTERVAL_OPTIONS = [3, 4, 5, 6, 8] as const;

export const HERO_BANNER_TARGET_OPTIONS = [
  "All",
  "Fashion",
  "Perfume",
  "Footwear",
  "Accessories",
  "Electronics",
  "Home & Living",
  "Special Offers",
  "Trending",
  "Best Selling",
  "Custom URL",
] as const;

export const DEFAULT_HERO_SLIDER_SETTINGS: HeroSliderSettings = {
  autoPlay: true,
  intervalSec: 4,
};

const KNOWN_PRESET_TARGETS = new Set<string>(
  HERO_BANNER_TARGET_OPTIONS.filter((opt) => opt !== "Custom URL").map((opt) =>
    opt.toLowerCase()
  )
);

export function createHeroSlideId(): string {
  return `slide_${Date.now().toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 7)}`;
}

export function createEmptyHeroSlide(
  overrides: Partial<HeroBannerSlide> = {}
): HeroBannerSlide {
  return {
    id: overrides.id?.trim() || createHeroSlideId(),
    imageUrl: (overrides.imageUrl ?? "").trim(),
    showText: overrides.showText ?? true,
    heading: overrides.heading ?? "",
    subtitle: overrides.subtitle ?? "",
    showButton: overrides.showButton ?? true,
    buttonText: overrides.buttonText ?? "Shop Now",
    target: (overrides.target ?? "All").trim() || "All",
    active: overrides.active ?? true,
  };
}

function toBooleanValue(raw: unknown, fallback: boolean): boolean {
  if (typeof raw === "boolean") return raw;
  if (typeof raw === "string") {
    const clean = raw.trim().toLowerCase();
    if (clean === "true" || clean === "1" || clean === "yes") return true;
    if (clean === "false" || clean === "0" || clean === "no") return false;
  }
  return fallback;
}

function normalizeHeroSlide(
  raw: unknown,
  fallbackIndex: number
): HeroBannerSlide | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const id =
    typeof obj.id === "string" && obj.id.trim()
      ? obj.id.trim()
      : `slide_legacy_${fallbackIndex + 1}`;
  const imageUrl =
    typeof obj.imageUrl === "string" ? obj.imageUrl.trim() : "";
  const heading = typeof obj.heading === "string" ? obj.heading : "";
  const subtitle = typeof obj.subtitle === "string" ? obj.subtitle : "";
  const buttonText =
    typeof obj.buttonText === "string"
      ? obj.buttonText
      : typeof obj.buttonLabel === "string"
        ? obj.buttonLabel
        : "Shop Now";
  const target =
    typeof obj.target === "string" && obj.target.trim()
      ? obj.target.trim()
      : "All";

  return {
    id,
    imageUrl,
    showText: toBooleanValue(obj.showText, true),
    heading,
    subtitle,
    showButton: toBooleanValue(obj.showButton, true),
    buttonText,
    target,
    active: toBooleanValue(obj.active, true),
  };
}

/**
 * Seeds Slide 1 from the legacy single-banner Settings keys so the existing
 * live homepage banner is never lost when HERO_BANNERS_DATA is missing/empty.
 */
export function seedSlideFromLegacySettings(
  settings: Pick<
    StorefrontSettings,
    | "hero_image_url"
    | "hero_show_text"
    | "hero_heading"
    | "hero_subtitle"
    | "hero_show_button"
    | "hero_button_label"
    | "hero_target"
    | "hero_custom_url"
  >
): HeroBannerSlide {
  const legacyTarget = settings.hero_target.trim() || "All";
  const legacyCustomUrl = settings.hero_custom_url.trim();
  const target =
    legacyTarget === "Custom URL" && legacyCustomUrl
      ? legacyCustomUrl
      : legacyTarget;

  return {
    id: "slide_legacy_1",
    imageUrl: settings.hero_image_url.trim(),
    showText: isSettingTrue(settings.hero_show_text),
    heading: settings.hero_heading,
    subtitle: settings.hero_subtitle,
    showButton: isSettingTrue(settings.hero_show_button),
    buttonText: settings.hero_button_label || "Shop Now",
    target,
    active: true,
  };
}

function parseRawHeroBannersArray(raw: unknown): HeroBannerSlide[] | null {
  let parsed: unknown = raw;
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return null;
    }
  }
  if (!Array.isArray(parsed)) return null;
  const normalized = parsed
    .map((item, idx) => normalizeHeroSlide(item, idx))
    .filter((item): item is HeroBannerSlide => item !== null)
    .slice(0, MAX_HERO_SLIDES);
  return normalized.length > 0 ? normalized : null;
}

export function hasExplicitHeroBannersData(raw: unknown): boolean {
  return parseRawHeroBannersArray(raw) !== null;
}

/**
 * Returns the editable slide list for /admin, automatically seeding Slide 1
 * from legacy single-banner settings when HERO_BANNERS_DATA is missing or empty.
 */
export function parseHeroBannersData(
  settings: StorefrontSettings
): HeroBannerSlide[] {
  const parsed = parseRawHeroBannersArray(settings.HERO_BANNERS_DATA);
  if (parsed && parsed.length > 0) {
    return parsed;
  }
  return [seedSlideFromLegacySettings(settings)];
}

export function serializeHeroBannersData(slides: HeroBannerSlide[]): string {
  const clean = slides.slice(0, MAX_HERO_SLIDES).map((s, idx) => ({
    id: s.id.trim() || `slide_${idx + 1}`,
    imageUrl: s.imageUrl.trim(),
    showText: Boolean(s.showText),
    heading: s.heading,
    subtitle: s.subtitle,
    showButton: Boolean(s.showButton),
    buttonText: s.buttonText,
    target: s.target.trim() || "All",
    active: Boolean(s.active),
  }));
  return JSON.stringify(clean);
}

export function parseHeroSliderSettings(raw: unknown): HeroSliderSettings {
  let parsed: unknown = raw;
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return { ...DEFAULT_HERO_SLIDER_SETTINGS };
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return { ...DEFAULT_HERO_SLIDER_SETTINGS };
    }
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ...DEFAULT_HERO_SLIDER_SETTINGS };
  }
  const obj = parsed as Record<string, unknown>;
  const autoPlay = toBooleanValue(
    obj.autoPlay,
    DEFAULT_HERO_SLIDER_SETTINGS.autoPlay
  );
  const rawInterval = Number(obj.intervalSec);
  const intervalSec =
    Number.isFinite(rawInterval) && rawInterval >= 2 && rawInterval <= 15
      ? Math.round(rawInterval)
      : DEFAULT_HERO_SLIDER_SETTINGS.intervalSec;

  return { autoPlay, intervalSec };
}

export function serializeHeroSliderSettings(
  slider: HeroSliderSettings
): string {
  const rawInterval = Number(slider.intervalSec);
  const intervalSec =
    Number.isFinite(rawInterval) && rawInterval >= 2 && rawInterval <= 15
      ? Math.round(rawInterval)
      : DEFAULT_HERO_SLIDER_SETTINGS.intervalSec;
  return JSON.stringify({
    autoPlay: Boolean(slider.autoPlay),
    intervalSec,
  });
}

/**
 * Returns slides to render on the Storefront Homepage:
 * - When HERO_BANNERS_DATA is configured, returns only active slides with a safe non-empty imageUrl.
 * - When HERO_BANNERS_DATA is absent/empty, falls back to Slide 1 seeded from legacy single-banner settings.
 */
export function getActiveStorefrontSlides(
  settings: StorefrontSettings
): HeroBannerSlide[] {
  const explicit = parseRawHeroBannersArray(settings.HERO_BANNERS_DATA);
  if (explicit) {
    return explicit.filter(
      (slide) =>
        slide.active &&
        Boolean(slide.imageUrl.trim()) &&
        isSafeHttpOrRelativeUrl(slide.imageUrl)
    );
  }
  return [seedSlideFromLegacySettings(settings)];
}

export function isCustomHeroTarget(target: string): boolean {
  const clean = target.trim();
  if (!clean) return false;
  if (clean === "Custom URL") return true;
  return !KNOWN_PRESET_TARGETS.has(clean.toLowerCase());
}

export function isSafeCustomHeroLink(target: string): boolean {
  const clean = target.trim();
  if (!clean || clean === "Custom URL") return false;
  return isSafeHttpOrRelativeUrl(clean);
}

/**
 * Resolves a slide target safely for storefront navigation.
 * If targeting "Special Offers" while no active offers exist, gracefully falls back to "All".
 */
export function resolveHeroSlideTarget(
  target: string,
  hasActiveOffers: boolean
): string {
  const clean = target.trim();
  if (!clean) return "All";
  if (clean.toLowerCase() === "special offers" && !hasActiveOffers) {
    return "All";
  }
  return clean;
}

export function moveHeroSlide(
  slides: HeroBannerSlide[],
  fromIndex: number,
  direction: "left" | "right"
): HeroBannerSlide[] {
  const targetIndex = direction === "left" ? fromIndex - 1 : fromIndex + 1;
  if (
    fromIndex < 0 ||
    fromIndex >= slides.length ||
    targetIndex < 0 ||
    targetIndex >= slides.length
  ) {
    return slides;
  }
  const next = [...slides];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(targetIndex, 0, moved);
  return next;
}
