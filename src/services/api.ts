import { CONFIG } from "../config";
import type {
  ApiListResponse,
  ApiOrderCreateResponse,
  ApiSettingsResponse,
  ApiSingleResponse,
  CartItem,
  CustomerDetails,
  EventOffer,
  OrderRecord,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Product,
  PublishStatus,
  StorefrontSettings,
} from "../types";
import { normalizeOrderRecord } from "../utils/adminUtils";
import { resolveProductPricing } from "../utils/offersUtils";
import {
  formatCartItemVariant,
  formatTagsCsv,
  normalizeProduct,
} from "../utils/productUtils";
import {
  normalizeLockMeta,
  normalizeLockType,
  type AdminLockMeta,
  type AdminLockType,
  type AdminLockUpdateResponse,
  type AdminLockVerifyResponse,
} from "../utils/adminLockUtils";
import { normalizeStorefrontSettings } from "../utils/settingsUtils";

async function postToSheet<T = { status: string; message?: string }>(
  payload: Record<string, unknown>
): Promise<T> {
  const response = await fetch(CONFIG.SCRIPT_URL, {
    method: "POST",
    redirect: "follow",
    headers: {
      "Content-Type": "text/plain;charset=utf-8",
    },
    body: JSON.stringify({ key: CONFIG.API_KEY, ...payload }),
  });

  if (!response.ok) {
    throw new Error(`Sheet request failed (${response.status})`);
  }

  const text = await response.text();
  let parsed: { status?: string; message?: string };
  try {
    parsed = JSON.parse(text) as { status?: string; message?: string };
  } catch {
    return { status: "success" } as T;
  }

  if (parsed.status && parsed.status !== "success") {
    throw new Error(parsed.message || "Google Sheet rejected the request.");
  }
  return parsed as T;
}

async function fetchProductsWithMode(
  mode: "storefront" | "admin",
  signal?: AbortSignal
): Promise<Product[]> {
  const modeSuffix = mode === "admin" ? "&mode=admin" : "";
  const url = `${CONFIG.SCRIPT_URL}?key=${encodeURIComponent(CONFIG.API_KEY)}&action=all${modeSuffix}`;
  const response = await fetch(url, {
    method: "GET",
    redirect: "follow",
    cache: "no-store",
    signal,
  });

  if (!response.ok) {
    throw new Error(`Catalog request failed (${response.status})`);
  }

  const json = (await response.json()) as ApiListResponse;
  if (json.status !== "success" || !Array.isArray(json.data)) {
    throw new Error(json.message || "Unexpected product catalog response");
  }

  return json.data
    .filter((row) => String(row["Product ID"] ?? "").trim() !== "")
    .map((row) => normalizeProduct(row));
}

/** Customer storefront catalog fetch (strictly WITHOUT mode=admin). */
export async function fetchStorefrontProducts(
  signal?: AbortSignal
): Promise<Product[]> {
  return fetchProductsWithMode("storefront", signal);
}

/** Admin panel catalog fetch (MUST include &mode=admin to receive Draft + Published). */
export async function fetchAdminProducts(
  signal?: AbortSignal
): Promise<Product[]> {
  return fetchProductsWithMode("admin", signal);
}

export async function fetchAllProducts(signal?: AbortSignal): Promise<Product[]> {
  return fetchStorefrontProducts(signal);
}

export async function fetchProductById(
  productId: string,
  signal?: AbortSignal
): Promise<Product> {
  const trimmedId = productId.trim();
  if (!trimmedId) {
    throw new Error("Please enter a Product ID.");
  }

  const url = `${CONFIG.SCRIPT_URL}?id=${encodeURIComponent(trimmedId)}&key=${encodeURIComponent(CONFIG.API_KEY)}`;
  const response = await fetch(url, {
    method: "GET",
    redirect: "follow",
    cache: "no-store",
    signal,
  });

  if (!response.ok) {
    throw new Error(`Product lookup failed (${response.status})`);
  }

  const json = (await response.json()) as ApiSingleResponse;
  if (json.status !== "success" || !json.data) {
    throw new Error(json.message || `Product "${trimmedId}" was not found.`);
  }

  return normalizeProduct(json.data, json.category || "");
}

export function uploadImageToCloudinary(
  file: File,
  onProgress?: (percent: number) => void
): Promise<string> {
  return new Promise((resolve, reject) => {
    const endpoint = `https://api.cloudinary.com/v1_1/${CONFIG.CLOUDINARY_CLOUD_NAME}/image/upload`;
    const formData = new FormData();
    formData.append("file", file);
    formData.append("upload_preset", CONFIG.CLOUDINARY_UPLOAD_PRESET);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", endpoint);

    xhr.upload.addEventListener("progress", (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    });

    xhr.addEventListener("load", () => {
      try {
        const result = JSON.parse(xhr.responseText) as {
          secure_url?: string;
          error?: { message?: string };
        };
        if (xhr.status >= 200 && xhr.status < 300 && result.secure_url) {
          resolve(result.secure_url);
        } else {
          reject(
            new Error(
              result.error?.message || `Cloudinary upload failed (${xhr.status})`
            )
          );
        }
      } catch {
        reject(new Error("Could not parse Cloudinary upload response."));
      }
    });

    xhr.addEventListener("error", () => {
      reject(new Error("Network error while uploading image to Cloudinary."));
    });

    xhr.send(formData);
  });
}

export async function updateProductDetails(
  productId: string,
  imageUrls: string[],
  updates: Record<string, string | number>
): Promise<{ status: string; message?: string }> {
  return postToSheet({
    action: "updateProduct",
    id: productId.trim(),
    imageUrls,
    updates,
  });
}

export async function toggleProductPublish(
  productId: string,
  publishStatus: PublishStatus
): Promise<{ status: string; message?: string }> {
  return postToSheet({
    action: "updateProduct",
    id: productId.trim(),
    updates: {
      Publish: publishStatus,
    },
  });
}

/**
 * Updates a product's Tags cell in Google Sheets.
 * IMPORTANT: Always includes `Tags` in `updates`, sending `""` when all tags
 * are cleared so Google Sheets empties the cell cleanly.
 */
export async function updateProductTags(
  productId: string,
  tags: string[]
): Promise<{ status: string; message?: string }> {
  return postToSheet({
    action: "updateProduct",
    id: productId.trim(),
    updates: {
      Tags: formatTagsCsv(tags),
    },
  });
}

/**
 * Updates a Fashion product's Sub-Category cell in Google Sheets.
 * Always sends `"Sub-Category": ""` when cleared so Sheets empties the cell cleanly.
 */
export async function updateProductSubCategory(
  productId: string,
  subCategory: string
): Promise<{ status: string; message?: string }> {
  return postToSheet({
    action: "updateProduct",
    id: productId.trim(),
    updates: {
      "Sub-Category": subCategory.trim(),
    },
  });
}

/**
 * Updates a Fashion product's Fashion Section and Sub-Category cells together.
 * Always explicitly sends "" when cleared so Google Sheets empties the cells cleanly.
 */
export async function updateProductFashionTaxonomy(
  productId: string,
  taxonomy: { fashionSection: string; subCategory: string }
): Promise<{ status: string; message?: string }> {
  return postToSheet({
    action: "updateProduct",
    id: productId.trim(),
    updates: {
      "Fashion Section": taxonomy.fashionSection.trim(),
      "Sub-Category": taxonomy.subCategory.trim(),
    },
  });
}

/**
 * Updates a product's Event ID and Event Price cells in Google Sheets.
 * Explicitly sends empty strings "" when cleared so Google Sheets empties the cells cleanly.
 */
export async function updateProductEvent(
  productId: string,
  eventId: string,
  eventPrice: number | string
): Promise<{ status: string; message?: string }> {
  const cleanedId = eventId.trim();
  const cleanedPrice =
    cleanedId && eventPrice !== "" && Number(eventPrice) > 0
      ? Number(eventPrice)
      : "";
  return postToSheet({
    action: "updateProduct",
    id: productId.trim(),
    updates: {
      "Event ID": cleanedId,
      "Event Price": cleanedPrice,
    },
  });
}

export async function fetchOrders(signal?: AbortSignal): Promise<OrderRecord[]> {
  const url = `${CONFIG.SCRIPT_URL}?action=orders&key=${encodeURIComponent(CONFIG.API_KEY)}`;
  const response = await fetch(url, {
    method: "GET",
    redirect: "follow",
    signal,
  });

  if (!response.ok) {
    throw new Error(`Orders request failed (${response.status})`);
  }

  const json = (await response.json()) as ApiListResponse;
  if (json.status !== "success" || !Array.isArray(json.data)) {
    throw new Error(json.message || "Unexpected orders response");
  }

  return json.data.map((row) => normalizeOrderRecord(row));
}

export interface CreateOrderOptions {
  deliveryCharge?: number;
  paymentMethod?: PaymentMethod;
  paymentStatus?: PaymentStatus;
  events?: EventOffer[];
  couponCode?: string;
  couponDiscount?: number;
}

export async function createOrder(
  customer: CustomerDetails,
  items: CartItem[],
  total: number,
  options?: CreateOrderOptions
): Promise<string> {
  const events = options?.events ?? [];
  const serializedItems = items.map((item) => {
    const size = (item.selectedSize ?? "").trim();
    const color = (item.selectedColor ?? "").trim();
    const variant = formatCartItemVariant(item);
    const pricing = resolveProductPricing(item.product, events);
    const unitPrice =
      item.unitPriceOverride !== undefined && item.unitPriceOverride > 0
        ? item.unitPriceOverride
        : pricing.sellingPrice ?? item.product.effectivePrice ?? 0;
    const eventTitle =
      item.eventTitle?.trim() || pricing.activeEvent?.title || "";
    return {
      id: item.product.id,
      name: variant
        ? `${item.product.name} - ${variant}`
        : item.product.name,
      qty: item.quantity,
      price: unitPrice,
      size,
      color,
      variant,
      ...(eventTitle ? { eventTitle } : {}),
    };
  });

  const result = await postToSheet<ApiOrderCreateResponse>({
    action: "createOrder",
    customerName: customer.name.trim(),
    customerEmail: (customer.email ?? "").trim(),
    phone: customer.phone.trim(),
    address: customer.address.trim(),
    pinCode: (customer.pinCode ?? "").trim(),
    cityDistrict: (customer.cityDistrict ?? "").trim(),
    state: (customer.state ?? "").trim(),
    landmark: (customer.landmark ?? "").trim(),
    addressType: customer.addressType ?? "Home",
    alternatePhone: (customer.alternatePhone ?? "").trim(),
    deliveryNote: (customer.deliveryNote ?? "").trim(),
    deliveryCharge: options?.deliveryCharge ?? 0,
    paymentMethod: options?.paymentMethod ?? "COD",
    paymentStatus: options?.paymentStatus ?? "Pending",
    ...(options?.couponCode?.trim()
      ? {
          couponCode: options.couponCode.trim().toUpperCase(),
          couponDiscount: Math.max(0, options.couponDiscount ?? 0),
        }
      : {}),
    items: serializedItems,
    total,
  });

  const returnedId =
    result.orderId || result.id || result.data?.orderId || result.data?.id;

  if (!returnedId) {
    throw new Error(
      result.message || "Order could not be saved — no Order ID returned."
    );
  }

  return String(returnedId);
}

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus,
  extras?: { paymentStatus?: PaymentStatus; trackingId?: string }
): Promise<{ status: string; message?: string }> {
  const payload: Record<string, unknown> = {
    action: "updateOrderStatus",
    orderId: orderId.trim(),
    status,
  };
  if (extras?.paymentStatus !== undefined) {
    payload.paymentStatus = extras.paymentStatus;
  }
  if (extras?.trackingId !== undefined) {
    payload.trackingId = extras.trackingId.trim();
  }
  return postToSheet(payload);
}

export async function fetchSettings(
  signal?: AbortSignal
): Promise<StorefrontSettings> {
  const url = `${CONFIG.SCRIPT_URL}?key=${encodeURIComponent(CONFIG.API_KEY)}&action=getSettings`;
  const response = await fetch(url, {
    method: "GET",
    redirect: "follow",
    cache: "no-store",
    signal,
  });

  if (!response.ok) {
    throw new Error(`Settings request failed (${response.status})`);
  }

  const json = (await response.json()) as ApiSettingsResponse;
  if (json.status !== "success") {
    throw new Error(json.message || "Unexpected settings response");
  }

  return normalizeStorefrontSettings(json.settings ?? json.data ?? {});
}

export async function saveSettings(
  settings: Partial<StorefrontSettings>
): Promise<{ status: string; message?: string }> {
  return postToSheet({
    action: "saveSettings",
    settings,
  });
}

async function postRawLockEndpoint(
  payload: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const response = await fetch(CONFIG.SCRIPT_URL, {
    method: "POST",
    redirect: "follow",
    headers: {
      "Content-Type": "text/plain;charset=utf-8",
    },
    body: JSON.stringify({ key: CONFIG.API_KEY, ...payload }),
  });

  if (!response.ok) {
    throw new Error(`Admin lock request failed (${response.status})`);
  }

  const text = await response.text();
  try {
    const parsed = JSON.parse(text) as unknown;
    if (parsed && typeof parsed === "object") {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // Fall through to explicit error
  }
  throw new Error("Unexpected response from admin lock server.");
}

export async function fetchAdminLockMeta(
  signal?: AbortSignal
): Promise<AdminLockMeta> {
  const url = `${CONFIG.SCRIPT_URL}?key=${encodeURIComponent(CONFIG.API_KEY)}&action=getadminlockmeta`;
  const response = await fetch(url, {
    method: "GET",
    redirect: "follow",
    cache: "no-store",
    signal,
  });

  if (!response.ok) {
    throw new Error(`Could not check admin lock status (${response.status})`);
  }

  const json = (await response.json()) as Record<string, unknown>;
  if (json.status && json.status !== "success") {
    throw new Error(
      typeof json.message === "string"
        ? json.message
        : "Unexpected admin lock metadata response."
    );
  }

  return normalizeLockMeta(json);
}

export async function verifyAdminLock(
  passcode: string
): Promise<AdminLockVerifyResponse> {
  const json = await postRawLockEndpoint({
    action: "verifyadminlock",
    passcode,
  });

  return {
    status: String(json.status ?? "error"),
    valid: Boolean(json.valid) && json.status === "success",
    ...(typeof json.configured === "boolean"
      ? { configured: json.configured }
      : {}),
    ...(json.lockType !== undefined
      ? { lockType: normalizeLockType(json.lockType) }
      : {}),
    ...(json.lockVersion !== undefined
      ? { lockVersion: String(json.lockVersion ?? "").trim() }
      : {}),
    ...(typeof json.locked === "boolean" ? { locked: json.locked } : {}),
    ...(typeof json.attemptsLeft === "number"
      ? { attemptsLeft: json.attemptsLeft }
      : {}),
    ...(typeof json.message === "string" ? { message: json.message } : {}),
  };
}

export async function updateAdminLock(params: {
  currentPasscode: string;
  newPasscode: string;
  lockType: AdminLockType;
}): Promise<AdminLockUpdateResponse> {
  const json = await postRawLockEndpoint({
    action: "updateadminlock",
    currentPasscode: params.currentPasscode,
    newPasscode: params.newPasscode,
    lockType: params.lockType,
  });

  return {
    status: String(json.status ?? "error"),
    ...(json.lockType !== undefined
      ? { lockType: normalizeLockType(json.lockType) }
      : {}),
    ...(json.lockVersion !== undefined
      ? { lockVersion: String(json.lockVersion ?? "").trim() }
      : {}),
    ...(typeof json.locked === "boolean" ? { locked: json.locked } : {}),
    ...(typeof json.attemptsLeft === "number"
      ? { attemptsLeft: json.attemptsLeft }
      : {}),
    ...(typeof json.message === "string" ? { message: json.message } : {}),
  };
}
