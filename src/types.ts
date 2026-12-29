export type RawSheetRecord = Record<string, string | number | boolean | null | undefined>;

export interface ProductSpec {
  label: string;
  value: string;
}

export type PublishStatus = "Published" | "Draft";

export interface EventOffer {
  id: string;
  title: string;
  badge: string;
  bannerText: string;
  endDate?: string;
  active: boolean;
}

export interface CouponCode {
  code: string;
  discountType: "percent" | "flat";
  value: number;
  minOrder: number;
  maxUsesPerUser?: number;
  active: boolean;
  source?: "firestore" | "sheet";
  updatedAt?: string;
}

export interface UsedCouponRecord {
  code: string;
  orderId: string;
  usedAt?: unknown;
}

export interface FirestoreUserProfile {
  displayName: string;
  email: string;
  phone: string;
  alternatePhone: string;
  photoURL: string;
  updatedAt?: unknown;
}

export interface FirestoreCartItemDoc {
  productId: string;
  name: string;
  image: string;
  price: number | null;
  regularPrice: number | null;
  qty: number;
  size: string;
  color: string;
  eventTitle: string;
  updatedAt?: unknown;
}

export interface FirestoreWishlistItemDoc {
  productId: string;
  name: string;
  image: string;
  price: number | null;
  regularPrice: number | null;
  addedAt?: unknown;
}

export interface FirestoreOrderItem {
  productId: string;
  name: string;
  qty: number;
  price: number;
  size: string;
  color: string;
  variant: string;
  eventTitle?: string;
}

export interface FirestoreOrderDoc {
  orderId: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  phone: string;
  address: string;
  items: FirestoreOrderItem[];
  subtotal: number;
  discount: number;
  couponCode: string;
  deliveryCharge: number;
  total: number;
  paymentMethod: string;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  trackingId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Product {
  id: string;
  name: string;
  rawName: string;
  category: string;
  fashionSection: string;
  subCategory: string;
  sleeveType: string;
  fitType: string;
  concentration: string;
  gender: string;
  fragranceNotes: string;
  brand: string;
  origin: string;
  collection: string;
  price: number | null;
  discountPrice: number | null;
  effectivePrice: number | null;
  discountPercent: number;
  eventId: string;
  eventPrice: number | null;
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
  colors: string[];
  colorImages: Record<string, string[]>;
  outOfStockColors: string[];
  specs: ProductSpec[];
  raw: RawSheetRecord;
}

export interface CartItem {
  product: Product;
  quantity: number;
  selectedOption?: string;
  selectedSize?: string;
  selectedColor?: string;
  eventTitle?: string;
  unitPriceOverride?: number;
}

export type AppView = "home" | "categories" | "cart" | "profile" | "admin";

export type AdminTab =
  | "analytics"
  | "products"
  | "events"
  | "storefront"
  | "orders";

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
  three_level_categories: string;
  fashion_sections: string;
  subcategories_men: string;
  subcategories_women: string;
  subcategories_kids: string;
  subcategories_fashion: string;
  delivery_charge_inr: string;
  free_delivery_above_inr: string;
  delivery_eta_text: string;
  cod_enabled: "true" | "false";
  upi_enabled: "true" | "false";
  upi_id: string;
  support_whatsapp: string;
  support_email: string;
  return_policy_days: string;
  store_location: string;
  color_palette: string;
  EVENTS_DATA: string;
  COUPONS_DATA: string;
  HERO_BANNERS_DATA: string;
  HERO_SLIDER_SETTINGS: string;
}

export interface HeroBannerSlide {
  id: string;
  imageUrl: string;
  showText: boolean;
  heading: string;
  subtitle: string;
  showButton: boolean;
  buttonText: string;
  target: string;
  active: boolean;
}

export interface HeroSliderSettings {
  autoPlay: boolean;
  intervalSec: number;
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
  | "Packed"
  | "Shipped"
  | "Out for Delivery"
  | "Delivered"
  | "Return Requested"
  | "Cancelled"
  | "Returned";

export type PaymentMethod = "COD" | "UPI";

export type PaymentStatus = "Pending" | "Paid" | "Failed" | "Refunded";

export interface OrderRecord {
  orderId: string;
  date: string;
  customerName: string;
  customerEmail: string;
  phone: string;
  address: string;
  pinCode: string;
  cityDistrict: string;
  state: string;
  landmark: string;
  addressType: string;
  alternatePhone: string;
  deliveryNote: string;
  deliveryCharge: number;
  paymentMethod: string;
  paymentStatus: PaymentStatus;
  trackingId: string;
  itemsSummary: string;
  total: number;
  status: OrderStatus;
  userId?: string;
  subtotal?: number;
  discount?: number;
  couponCode?: string;
  createdAtMs?: number;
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

export type AddressType = "Home" | "Work" | "Other";

export interface SavedAddress {
  id: string;
  fullName: string;
  mobile: string;
  pinCode: string;
  houseBuilding: string;
  streetArea: string;
  cityDistrict: string;
  state: string;
  landmark?: string;
  alternatePhone?: string;
  addressType: AddressType;
  deliveryNote?: string;
  isDefault?: boolean;
  updatedAt?: string;
}

export interface CustomerDetails {
  name: string;
  phone: string;
  address: string;
  email?: string;
  pinCode?: string;
  cityDistrict?: string;
  state?: string;
  landmark?: string;
  addressType?: AddressType;
  alternatePhone?: string;
  deliveryNote?: string;
}

export interface ToastMessage {
  id: number;
  type: "success" | "error" | "info";
  text: string;
}
