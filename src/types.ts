export type RawSheetRecord = Record<string, string | number | boolean | null | undefined>;

export interface ProductSpec {
  label: string;
  value: string;
}

export type PublishStatus = "Published" | "Draft";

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
  publishStatus: PublishStatus;
  isPublished: boolean;
  tags: string[];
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

export type AdminTab = "analytics" | "products" | "storefront" | "orders";

export interface StorefrontSettings {
  hero_image_url: string;
  hero_show_text: "true" | "false";
  hero_heading: string;
  hero_subtitle: string;
  hero_show_button: "true" | "false";
  hero_button_label: string;
  hero_target: string;
  hero_custom_url: string;
  cat_img_all: string;
  cat_img_fashion: string;
  cat_img_perfume: string;
  cat_img_footwear: string;
  cat_img_accessories: string;
  cat_img_electronics: string;
  cat_img_home_living: string;
}

export interface ApiSettingsResponse {
  status: string;
  settings?: Record<string, unknown>;
  data?: Record<string, unknown>;
  message?: string;
}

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
  email?: string;
}

export interface ToastMessage {
  id: number;
  type: "success" | "error" | "info";
  text: string;
}
