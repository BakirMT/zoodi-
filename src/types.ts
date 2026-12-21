export type RawSheetRecord = Record<string, string | number | boolean | null | undefined>;

export interface ProductSpec {
  label: string;
  value: string;
}

export interface Product {
  id: string;
  name: string;
  rawName: string;
  category: string;
  brand: string;
  origin: string;
  collection: string;
  price: number | null;
  discountPrice: number | null;
  effectivePrice: number | null;
  discountPercent: number;
  stockQuantity: number | null;
  status: string;
  inStock: boolean;
  description: string;
  images: string[];
  rawImageField: string;
  sizes: string[];
  specs: ProductSpec[];
  raw: RawSheetRecord;
}

export interface CartItem {
  product: Product;
  quantity: number;
  selectedOption?: string;
}

export type AppView = "home" | "categories" | "cart" | "profile" | "admin";

export type AdminTab = "analytics" | "products" | "orders";

export type OrderStatus =
  | "Pending"
  | "Confirmed"
  | "Shipped"
  | "Delivered"
  | "Cancelled";

export interface OrderRecord {
  orderId: string;
  date: string;
  customerName: string;
  phone: string;
  address: string;
  itemsSummary: string;
  total: number;
  status: OrderStatus;
  raw: RawSheetRecord;
}

export interface ApiListResponse {
  status: string;
  data?: RawSheetRecord[];
  message?: string;
}

export interface ApiSingleResponse {
  status: string;
  category?: string;
  data?: RawSheetRecord;
  message?: string;
}

export interface ApiOrderCreateResponse {
  status: string;
  orderId?: string;
  id?: string;
  data?: { orderId?: string; id?: string };
  message?: string;
}

export interface CustomerDetails {
  name: string;
  phone: string;
  address: string;
}

export interface ToastMessage {
  id: number;
  type: "success" | "error" | "info";
  text: string;
}
