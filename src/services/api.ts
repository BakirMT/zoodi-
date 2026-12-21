import { CONFIG } from "../config";
import type {
  ApiListResponse,
  ApiOrderCreateResponse,
  ApiSingleResponse,
  CartItem,
  CustomerDetails,
  OrderRecord,
  OrderStatus,
  Product,
} from "../types";
import { normalizeOrderRecord } from "../utils/adminUtils";
import { normalizeProduct } from "../utils/productUtils";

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
  try {
    const parsed = JSON.parse(text) as { status?: string; message?: string };
    if (parsed.status && parsed.status !== "success") {
      throw new Error(parsed.message || "Google Sheet rejected the request.");
    }
    return parsed as T;
  } catch (err) {
    if (err instanceof Error && err.message.includes("Google Sheet")) {
      throw err;
    }
    return { status: "success" } as T;
  }
}

export async function fetchAllProducts(signal?: AbortSignal): Promise<Product[]> {
  const url = `${CONFIG.SCRIPT_URL}?action=all&key=${encodeURIComponent(CONFIG.API_KEY)}`;
  const response = await fetch(url, {
    method: "GET",
    redirect: "follow",
    signal,
  });

  if (!response.ok) {
    throw new Error(`Storefront request failed (${response.status})`);
  }

  const json = (await response.json()) as ApiListResponse;
  if (json.status !== "success" || !Array.isArray(json.data)) {
    throw new Error(json.message || "Unexpected product catalog response");
  }

  return json.data.map((row) => normalizeProduct(row));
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

export async function createOrder(
  customer: CustomerDetails,
  items: CartItem[],
  total: number
): Promise<string> {
  const serializedItems = items.map((item) => ({
    id: item.product.id,
    name: item.product.name,
    option: item.selectedOption || "",
    quantity: item.quantity,
    unitPrice: item.product.effectivePrice ?? 0,
  }));

  const result = await postToSheet<ApiOrderCreateResponse>({
    action: "createOrder",
    customerName: customer.name.trim(),
    phone: customer.phone.trim(),
    address: customer.address.trim(),
    items: serializedItems,
    total,
  });

  const returnedId =
    result.orderId ||
    result.id ||
    result.data?.orderId ||
    result.data?.id ||
    `ZD-${Date.now().toString().slice(-6)}`;

  return String(returnedId);
}

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus
): Promise<{ status: string; message?: string }> {
  return postToSheet({
    action: "updateOrderStatus",
    orderId: orderId.trim(),
    status,
  });
}
