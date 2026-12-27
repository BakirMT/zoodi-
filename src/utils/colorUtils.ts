/**
 * Built-in color swatch map + helpers for parsing/formatting
 * Color, Color Images, Out of Stock Colors, and Settings color_palette overrides.
 */

export const DEFAULT_COLOR_HEX_MAP: Readonly<Record<string, string>> = {
  black: "#111827",
  white: "#FFFFFF",
  cream: "#FFFBEB",
  "off white": "#F8FAFC",
  "off-white": "#F8FAFC",
  grey: "#6B7280",
  gray: "#6B7280",
  blue: "#2563EB",
  "dark blue": "#1E3A8A",
  navy: "#1E293B",
  "sky blue": "#38BDF8",
  "light blue": "#7DD3FC",
  maroon: "#800000",
  red: "#DC2626",
  green: "#16A34A",
  olive: "#556B2F",
  mint: "#6EE7B7",
  yellow: "#EAB308",
  mustard: "#CA8A04",
  brown: "#78350F",
  tan: "#D2B48C",
  beige: "#E5D3B3",
  pink: "#EC4899",
  rose: "#F43F5E",
  purple: "#7C3AED",
  lavender: "#C4B5FD",
  orange: "#EA580C",
  peach: "#FDBA74",
  teal: "#0D9488",
  gold: "#D4AF37",
  silver: "#CBD5E1",
  multicolor:
    "conic-gradient(from 0deg, #0D9488, #F59E0B, #F26B4E, #E11D64, #1E2B45, #0D9488)",
};

export const PRESET_COLOR_NAMES = [
  "Black",
  "White",
  "Cream",
  "Off White",
  "Grey",
  "Blue",
  "Dark Blue",
  "Navy",
  "Sky Blue",
  "Light Blue",
  "Maroon",
  "Red",
  "Green",
  "Olive",
  "Mint",
  "Yellow",
  "Mustard",
  "Brown",
  "Tan",
  "Beige",
  "Pink",
  "Rose",
  "Purple",
  "Lavender",
  "Orange",
  "Peach",
  "Teal",
  "Gold",
  "Silver",
  "Multicolor",
] as const;

function cleanString(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

export function isValidHexColor(value: string): boolean {
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value.trim());
}

/**
 * Parses `settings.color_palette` formatted as `Maroon:#800000, Sky Blue:#38BDF8`
 * into a lowercase-keyed map of color name -> hex value.
 */
export function parseColorPaletteOverrides(
  rawPalette: unknown
): Record<string, string> {
  const raw = cleanString(rawPalette);
  if (!raw) return {};
  const map: Record<string, string> = {};
  for (const entry of raw.split(/[\n,]+/)) {
    const colonIdx = entry.indexOf(":");
    if (colonIdx <= 0) continue;
    const name = entry.slice(0, colonIdx).trim().toLowerCase();
    const hex = entry.slice(colonIdx + 1).trim();
    if (name && isValidHexColor(hex)) {
      map[name] = hex;
    }
  }
  return map;
}

export function upsertColorPaletteEntry(
  rawPalette: string,
  colorName: string,
  hex: string
): string {
  const cleanName = colorName.trim();
  const cleanHex = hex.trim();
  if (!cleanName || !isValidHexColor(cleanHex)) return rawPalette;

  const entries: Array<{ name: string; hex: string }> = [];
  const targetLower = cleanName.toLowerCase();
  let updated = false;

  for (const entry of rawPalette.split(/[\n,]+/)) {
    const colonIdx = entry.indexOf(":");
    if (colonIdx <= 0) continue;
    const name = entry.slice(0, colonIdx).trim();
    const existingHex = entry.slice(colonIdx + 1).trim();
    if (!name || !isValidHexColor(existingHex)) continue;
    if (name.toLowerCase() === targetLower) {
      entries.push({ name: cleanName, hex: cleanHex });
      updated = true;
    } else {
      entries.push({ name, hex: existingHex });
    }
  }

  if (!updated) {
    entries.push({ name: cleanName, hex: cleanHex });
  }

  return entries.map((e) => `${e.name}:${e.hex}`).join(", ");
}

/**
 * Resolves a color name to a CSS background value (hex or multicolor gradient),
 * checking `settings.color_palette` overrides first and falling back to built-in map.
 * Returns null if unknown (UI renders a clean text pill chip).
 */
export function resolveColorSwatch(
  colorName: string,
  paletteRaw?: string
): { cssValue: string; isLight: boolean; isGradient: boolean } | null {
  const key = colorName.trim().toLowerCase();
  if (!key) return null;

  const overrides = paletteRaw ? parseColorPaletteOverrides(paletteRaw) : {};
  const value = overrides[key] ?? DEFAULT_COLOR_HEX_MAP[key];
  if (!value) return null;

  const isGradient = value.startsWith("conic-gradient") || value.startsWith("linear-gradient");
  const isLight =
    !isGradient &&
    ["white", "cream", "off white", "off-white", "beige", "silver"].includes(key)
      ? true
      : !isGradient && isLightHex(value);

  return { cssValue: value, isLight, isGradient };
}

function isLightHex(hex: string): boolean {
  const cleaned = hex.replace("#", "").trim();
  if (cleaned.length !== 3 && cleaned.length !== 6) return false;
  const full =
    cleaned.length === 3
      ? cleaned
          .split("")
          .map((ch) => ch + ch)
          .join("")
      : cleaned;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if ([r, g, b].some(Number.isNaN)) return false;
  // Relative luminance heuristic
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.82;
}

/**
 * Splits a comma- or newline-separated Color / Out of Stock Colors cell,
 * ignoring placeholders like "N/A", "none", or blanks, and deduplicating case-insensitively.
 */
export function parseColorList(rawValue: unknown): string[] {
  const raw = cleanString(rawValue);
  if (!raw) return [];
  const lower = raw.toLowerCase();
  if (lower === "n/a" || lower === "none" || lower === "-") return [];

  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(/[\n,]+/)) {
    const cleaned = part.trim();
    if (!cleaned) continue;
    const clower = cleaned.toLowerCase();
    if (clower === "n/a" || clower === "none") continue;
    if (seen.has(clower)) continue;
    seen.add(clower);
    result.push(cleaned);
  }
  return result;
}

export function formatColorListCsv(colors: string[]): string {
  return parseColorList(colors.join(",")).join(", ");
}

/**
 * Parses `Color Images` cell formatted as `ColorName: URL | ColorName: URL`
 * (also supports newline-separated pairs).
 */
export function parseColorImages(rawValue: unknown): Record<string, string> {
  const raw = cleanString(rawValue);
  if (!raw) return {};
  const map: Record<string, string> = {};

  for (const chunk of raw.split(/[|\n]+/)) {
    const trimmed = chunk.trim();
    if (!trimmed) continue;
    const colonIdx = trimmed.indexOf(":");
    if (colonIdx <= 0) continue;
    const colorName = trimmed.slice(0, colonIdx).trim();
    const url = trimmed.slice(colonIdx + 1).trim();
    if (!colorName || !isSafeUrl(url)) continue;
    map[colorName] = url;
  }
  return map;
}

function isSafeUrl(url: string): boolean {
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

export function formatColorImages(
  colorImages: Record<string, string>
): string {
  return Object.entries(colorImages)
    .map(([color, url]) => [color.trim(), url.trim()] as const)
    .filter(([color, url]) => Boolean(color && url && isSafeUrl(url)))
    .map(([color, url]) => `${color}: ${url}`)
    .join(" | ");
}

export function getColorImageUrl(
  colorImages: Record<string, string>,
  colorName?: string
): string {
  const target = (colorName ?? "").trim().toLowerCase();
  if (!target) return "";
  for (const [key, url] of Object.entries(colorImages)) {
    if (key.trim().toLowerCase() === target && url.trim()) {
      return url.trim();
    }
  }
  return "";
}

export function isColorOutOfStock(
  outOfStockColors: string[],
  colorName?: string
): boolean {
  const target = (colorName ?? "").trim().toLowerCase();
  if (!target) return false;
  return outOfStockColors.some((c) => c.trim().toLowerCase() === target);
}
