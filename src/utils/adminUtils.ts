import type {
  OrderRecord,
  OrderStatus,
  Product,
  RawSheetRecord,
} from "../types";

export const ORDER_STATUSES: OrderStatus[] = [
  "Pending",
  "Confirmed",
  "Shipped",
  "Delivered",
  "Cancelled",
];

export const PRODUCT_STATUS_OPTIONS = [
  "In Stock",
  "Out of Stock",
  "Coming Soon",
] as const;

export const BASIC_INFO_KEYS = [
  "Product Name",
  "Brand",
  "Collection",
  "Origin",
  "Price (INR)",
  "Discount Price (INR)",
  "Stock Quantity",
  "Status",
  "Description",
] as const;

const SYSTEM_EXCLUDED_KEYS = new Set([
  "product id",
  "category",
  "image url(s)",
  "image urls",
  "publish",
  "tags",
  "tag",
  ...BASIC_INFO_KEYS.map((k) => k.toLowerCase()),
]);

export const LOW_STOCK_THRESHOLD = 5;

function cleanStr(val: unknown): string {
  if (val === null || val === undefined) return "";
  return String(val).trim();
}

function parseAmount(val: unknown): number {
  if (typeof val === "number" && Number.isFinite(val)) return val;
  const cleaned = cleanStr(val).replace(/[₹,\s]/g, "");
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : 0;
}

function normalizeStatus(raw: string): OrderStatus {
  const lower = raw.trim().toLowerCase();
  const match = ORDER_STATUSES.find((s) => s.toLowerCase() === lower);
  return match ?? "Pending";
}

function formatItemsField(rawItems: unknown): string {
  if (Array.isArray(rawItems)) {
    return rawItems
      .map((item) => {
        if (typeof item === "string") return item;
        if (item && typeof item === "object") {
          const obj = item as Record<string, unknown>;
          const name = cleanStr(obj.name || obj.productName || obj.id);
          const qty = obj.quantity ?? obj.qty ?? 1;
          const option = cleanStr(obj.option || obj.selectedOption || obj.size);
          return `${name}${option ? ` (${option})` : ""} × ${qty}`;
        }
        return String(item);
      })
      .join(", ");
  }
  const str = cleanStr(rawItems);
  if (str.startsWith("[")) {
    try {
      const parsed = JSON.parse(str);
      if (Array.isArray(parsed)) return formatItemsField(parsed);
    } catch {
      return str;
    }
  }
  return str || "—";
}

export function normalizeOrderRecord(raw: RawSheetRecord): OrderRecord {
  const orderId =
    cleanStr(raw["Order ID"] ?? raw["orderId"] ?? raw["ID"] ?? raw["id"]) ||
    "ZD-ORD";
  const date =
    cleanStr(
      raw["Date"] ??
        raw["Timestamp"] ??
        raw["Created At"] ??
        raw["date"] ??
        raw["timestamp"]
    ) || "—";
  const customerName =
    cleanStr(raw["Customer Name"] ?? raw["customerName"] ?? raw["Name"] ?? raw["name"]) ||
    "Guest Customer";
  const phone = cleanStr(raw["Phone"] ?? raw["phone"] ?? raw["Mobile"] ?? raw["mobile"]);
  const address = cleanStr(raw["Address"] ?? raw["address"] ?? raw["Delivery Address"]);
  const itemsSummary = formatItemsField(
    raw["Items"] ?? raw["items"] ?? raw["Order Items"] ?? raw["Products"]
  );
  const total = parseAmount(
    raw["Total (INR)"] ?? raw["Total Amount"] ?? raw["Total"] ?? raw["total"]
  );
  const status = normalizeStatus(cleanStr(raw["Status"] ?? raw["status"]));

  return {
    orderId,
    date,
    customerName,
    phone,
    address,
    itemsSummary,
    total,
    status,
    raw,
  };
}

export interface CategoryBreakdownItem {
  category: string;
  count: number;
  percentage: number;
}

export interface AdminAnalytics {
  totalProducts: number;
  publishedCount: number;
  draftCount: number;
  inStockCount: number;
  lowStockCount: number;
  outOfStockCount: number;
  totalOrders: number;
  totalRevenue: number;
  missingPhotoProducts: Product[];
  missingPriceProducts: Product[];
  needsAttentionProducts: Array<{
    product: Product;
    missingPhoto: boolean;
    missingPrice: boolean;
  }>;
  categoryBreakdown: CategoryBreakdownItem[];
}

export function computeAdminAnalytics(
  products: Product[],
  orders: OrderRecord[]
): AdminAnalytics {
  const totalProducts = products.length;
  let publishedCount = 0;
  let draftCount = 0;
  let inStockCount = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;

  const missingPhotoProducts: Product[] = [];
  const missingPriceProducts: Product[] = [];
  const needsAttentionProducts: AdminAnalytics["needsAttentionProducts"] = [];
  const categoryMap = new Map<string, number>();

  for (const product of products) {
    if (product.isPublished) publishedCount += 1;
    else draftCount += 1;
    categoryMap.set(product.category, (categoryMap.get(product.category) || 0) + 1);

    const isOut =
      !product.inStock ||
      (product.stockQuantity !== null && product.stockQuantity <= 0);
    const isLow =
      !isOut &&
      product.stockQuantity !== null &&
      product.stockQuantity > 0 &&
      product.stockQuantity <= LOW_STOCK_THRESHOLD;

    if (isOut) {
      outOfStockCount += 1;
    } else {
      inStockCount += 1;
      if (isLow) lowStockCount += 1;
    }

    const missingPhoto = product.images.length === 0;
    const missingPrice = product.effectivePrice === null || product.effectivePrice <= 0;

    if (missingPhoto) missingPhotoProducts.push(product);
    if (missingPrice) missingPriceProducts.push(product);
    if (missingPhoto || missingPrice) {
      needsAttentionProducts.push({ product, missingPhoto, missingPrice });
    }
  }

  const totalOrders = orders.length;
  const totalRevenue = orders
    .filter((o) => o.status !== "Cancelled")
    .reduce((sum, o) => sum + (Number.isFinite(o.total) ? o.total : 0), 0);

  const categoryBreakdown: CategoryBreakdownItem[] = Array.from(
    categoryMap.entries()
  )
    .map(([category, count]) => ({
      category,
      count,
      percentage:
        totalProducts > 0 ? Math.round((count / totalProducts) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count || a.category.localeCompare(b.category));

  return {
    totalProducts,
    publishedCount,
    draftCount,
    inStockCount,
    lowStockCount,
    outOfStockCount,
    totalOrders,
    totalRevenue,
    missingPhotoProducts,
    missingPriceProducts,
    needsAttentionProducts,
    categoryBreakdown,
  };
}

export function splitEditableFields(raw: RawSheetRecord): {
  basic: Record<string, string>;
  specs: Array<{ key: string; value: string }>;
} {
  const basic: Record<string, string> = {};
  for (const key of BASIC_INFO_KEYS) {
    basic[key] = cleanStr(raw[key]);
  }
  if (!basic["Status"]) {
    basic["Status"] = "In Stock";
  }

  const specs: Array<{ key: string; value: string }> = [];
  for (const [key, value] of Object.entries(raw)) {
    if (SYSTEM_EXCLUDED_KEYS.has(key.trim().toLowerCase())) continue;
    specs.push({ key, value: cleanStr(value) });
  }

  return { basic, specs };
}

export function moveImageToCover(urls: string[], index: number): string[] {
  if (index <= 0 || index >= urls.length) return urls;
  const target = urls[index];
  return [target, ...urls.slice(0, index), ...urls.slice(index + 1)];
}

export function buildCustomerWhatsAppHref(phone: string, orderId: string): string {
  const digits = phone.replace(/\D/g, "");
  const international = digits.length === 10 ? `91${digits}` : digits;
  const text = encodeURIComponent(
    `Hello! Regarding your ZOODI Collection order *${orderId}*:`
  );
  return `https://wa.me/${international}?text=${text}`;
}
