import { CONFIG } from "../config";
import type {
  CartItem,
  CustomerDetails,
  Product,
  ProductSpec,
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
  "description",
]);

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

export function deriveDisplayName(
  raw: RawSheetRecord,
  category: string,
  id: string
): string {
  const explicitName = toCleanString(raw["Product Name"]);
  if (explicitName) return explicitName;

  const productStyle = toCleanString(raw["Product Style"]);
  const color = toCleanString(raw["Color"]);
  const brand = toCleanString(raw["Brand"]);
  const footwearType = toCleanString(raw["Footwear Type"]);
  const accessoryType = toCleanString(raw["Accessory Type"]);
  const volume = toCleanString(raw["Volume (ml/g)"]);
  const modelNumber = toCleanString(raw["Model Number"]);

  if (productStyle) {
    return color ? `${productStyle} - ${color}` : productStyle;
  }
  if (footwearType) {
    return brand ? `${brand} ${footwearType}` : footwearType;
  }
  if (accessoryType) {
    return brand ? `${brand} ${accessoryType}` : accessoryType;
  }
  if (category === "Perfume") {
    return [brand || "ZOODI", "Woody Amber Perfume", volume ? `(${volume})` : ""]
      .filter(Boolean)
      .join(" ");
  }
  if (category === "Electronics" && modelNumber) {
    return `${brand || "ZOODI Tech"} Wireless Audio (${modelNumber})`;
  }
  if (category === "Home & Living") {
    const desc = toCleanString(raw["Description"]);
    if (desc.toLowerCase().includes("diffuser")) {
      return `${brand || "ZOODI Home"} Stoneware Reed Diffuser`;
    }
  }
  if (brand && category) return `${brand} ${category}`;
  return id || "ZOODI Product";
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

  const rawImageField = toCleanString(
    raw["Image URL(s)"] ?? raw["Image URLs"] ?? ""
  );
  const images = parseImageUrls(rawImageField);

  const description =
    toCleanString(raw["Description"]) ||
    "Curated item from the ZOODI Collection crafted for everyday style and durability.";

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
    description,
    images,
    rawImageField,
    sizes: extractSizes(raw),
    specs: extractSpecs(raw),
    raw,
  };
}

export function formatINR(amount: number | null): string {
  if (amount === null || !Number.isFinite(amount)) return "Price on request";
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

export function buildWhatsAppOrderUrl(
  items: CartItem[],
  customer?: Partial<CustomerDetails>,
  orderId?: string
): string {
  const totals = calculateCartTotals(items);
  const lines: string[] = [
    `Hello *${CONFIG.STORE_NAME}*! I would like to place an order:`,
    ...(orderId ? [`*Order ID: ${orderId}*`] : []),
    "",
  ];

  items.forEach((item, index) => {
    const unit = item.product.effectivePrice;
    const lineTotal = unit !== null ? formatINR(unit * item.quantity) : "Price on request";
    const optionPart = item.selectedOption ? ` | Option: ${item.selectedOption}` : "";
    lines.push(
      `${index + 1}. *${item.product.name}*`,
      `   ID: ${item.product.id}${optionPart}`,
      `   Qty: ${item.quantity} × ${formatINR(unit)} = ${lineTotal}`
    );
  });

  lines.push("");
  lines.push(`Subtotal: ${formatINR(totals.subtotal)}`);
  lines.push(`Delivery: FREE`);
  lines.push(`*Total Amount: ${formatINR(totals.total)}*`);
  if (totals.hasUnpricedItems) {
    lines.push("_(Some selected items are priced on request — please confirm final total.)_");
  }

  lines.push("");
  lines.push("*Delivery Details:*");
  lines.push(`Name: ${customer?.name?.trim() || "(Please enter)"}`);
  lines.push(`Phone: ${customer?.phone?.trim() || "(Please enter)"}`);
  lines.push(`Address: ${customer?.address?.trim() || "(Please enter)"}`);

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
    `Price: ${formatINR(product.effectivePrice)}`,
    "",
    "Please confirm availability and delivery details.",
  ]
    .filter((line) => line !== null)
    .join("\n");

  return `https://wa.me/${CONFIG.WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}
