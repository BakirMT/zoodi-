export type ColorImagesMap = Record<string, string[]>;

export function isSafeImageUrl(url: string): boolean {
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
 * Splits a single color's URL string into clean, unique, safe URLs.
 * Splits on commas only when followed by `http(s)://` (or on newlines) so
 * Cloudinary transformation URLs containing commas (e.g. `w_800,q_auto`) stay intact.
 */
export function parseColorImageUrlList(rawValue: unknown): string[] {
  if (Array.isArray(rawValue)) {
    return dedupeSafeUrls(rawValue.map((v) => String(v ?? "")));
  }
  const raw = typeof rawValue === "string" ? rawValue.trim() : "";
  if (!raw) return [];
  const parts = raw.split(/\s*,\s*(?=https?:\/\/)|\s*\n+\s*/i);
  return dedupeSafeUrls(parts);
}

export function dedupeSafeUrls(urls: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of urls) {
    const trimmed = String(raw ?? "").trim();
    if (!trimmed || !isSafeImageUrl(trimmed)) continue;
    if (seen.has(trimmed)) continue;
    seen.add(trimmed);
    result.push(trimmed);
  }
  return result;
}

/**
 * Parses `Color Images` from either:
 * - Legacy single-image string: `Black: https://.../1.jpg | Blue: https://.../2.jpg`
 * - Multi-image string:         `Black: https://.../1.jpg, https://.../2.jpg | Blue: https://.../3.jpg`
 * - Object map:                 `{ Black: ["https://.../1.jpg", "https://.../2.jpg"], Blue: "https://.../3.jpg" }`
 *
 * Uses `indexOf(":")` per group so `https://` is never split, preserves insertion
 * order, and merges duplicate color names case-insensitively.
 */
export function parseColorImages(rawValue: unknown): ColorImagesMap {
  if (!rawValue) return {};

  const map: ColorImagesMap = {};
  const keyLookup = new Map<string, string>();

  const appendUrls = (rawColor: string, urls: string[]) => {
    const colorName = rawColor.trim();
    if (!colorName || urls.length === 0) return;
    const lower = colorName.toLowerCase();
    const existingKey = keyLookup.get(lower) ?? colorName;
    if (!keyLookup.has(lower)) {
      keyLookup.set(lower, existingKey);
      map[existingKey] = [];
    }
    map[existingKey] = dedupeSafeUrls([...map[existingKey], ...urls]);
  };

  if (typeof rawValue === "object" && !Array.isArray(rawValue)) {
    for (const [colorName, val] of Object.entries(
      rawValue as Record<string, unknown>
    )) {
      appendUrls(colorName, parseColorImageUrlList(val));
    }
    return map;
  }

  const raw =
    typeof rawValue === "string"
      ? rawValue.trim()
      : String(rawValue ?? "").trim();
  if (!raw) return {};

  for (const chunk of raw.split("|")) {
    const trimmed = chunk.trim();
    if (!trimmed) continue;
    const colonIdx = trimmed.indexOf(":");
    if (colonIdx <= 0) continue;
    const colorName = trimmed.slice(0, colonIdx).trim();
    const urlPart = trimmed.slice(colonIdx + 1).trim();
    if (!colorName || !urlPart) continue;
    appendUrls(colorName, parseColorImageUrlList(urlPart));
  }

  return map;
}

/**
 * Serializes a color-to-URLs map into the backward-compatible Google Sheet string:
 * `Color: url1, url2 | Color2: url3`
 */
export function serializeColorImages(colorImages: ColorImagesMap): string {
  const groups: string[] = [];
  for (const [rawColor, rawUrls] of Object.entries(colorImages)) {
    const color = rawColor.trim();
    if (!color) continue;
    const urls = dedupeSafeUrls(
      Array.isArray(rawUrls) ? rawUrls : parseColorImageUrlList(rawUrls)
    );
    if (urls.length === 0) continue;
    groups.push(`${color}: ${urls.join(", ")}`);
  }
  return groups.join(" | ");
}

/**
 * Returns all valid image URLs assigned to `colorName` (case-insensitive).
 */
export function getColorImageUrls(
  colorImages: ColorImagesMap | undefined,
  colorName?: string
): string[] {
  const target = (colorName ?? "").trim().toLowerCase();
  if (!target || !colorImages) return [];
  for (const [key, urls] of Object.entries(colorImages)) {
    if (key.trim().toLowerCase() === target) {
      return dedupeSafeUrls(Array.isArray(urls) ? urls : [String(urls ?? "")]);
    }
  }
  return [];
}

/**
 * Returns the first (Main) image URL assigned to `colorName`, or `""` if none.
 */
export function getPrimaryColorImageUrl(
  colorImages: ColorImagesMap | undefined,
  colorName?: string
): string {
  return getColorImageUrls(colorImages, colorName)[0] ?? "";
}

export const getColorImageUrl = getPrimaryColorImageUrl;
