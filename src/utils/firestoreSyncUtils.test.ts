import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type { CouponCode, Product } from "../types";
import {
  GUEST_STORAGE_KEYS,
  LEGACY_UNSCOPED_STORAGE_KEYS,
  buildFirestoreCartItemKey,
  cleanupLegacyUnscopedStorage,
  fromFirestoreAddressDoc,
  fromFirestoreCartDoc,
  mergeCouponsWithFallback,
  normalizeFirestoreCoupon,
  normalizeFirestoreOrder,
  sortOrdersByCreatedAtDesc,
  toFirestoreAddressPayload,
  toFirestoreUserProfilePayload,
} from "./firestoreSyncUtils";
import { evaluateCoupon } from "./offersUtils";

function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: "PRD-01",
    name: "Oversized Tee",
    rawName: "Oversized Tee",
    category: "Fashion",
    fashionSection: "Men",
    subCategory: "T-Shirt",
    sleeveType: "",
    fitType: "",
    concentration: "",
    gender: "",
    fragranceNotes: "",
    brand: "ZOODI",
    origin: "",
    collection: "",
    price: 1000,
    discountPrice: 799,
    effectivePrice: 799,
    discountPercent: 20,
    eventId: "",
    eventPrice: null,
    stockQuantity: 10,
    status: "In Stock",
    inStock: true,
    publishStatus: "Published",
    isPublished: true,
    tags: [],
    description: "",
    images: ["https://example.com/tee.jpg"],
    rawImageField: "https://example.com/tee.jpg",
    sizes: ["M", "L"],
    colors: ["Black"],
    colorImages: {},
    outOfStockColors: [],
    specs: [],
    raw: {},
    ...overrides,
  };
}

describe("firestoreSyncUtils", () => {
  it("keeps all guest storage keys prefixed with zoodi_guest_", () => {
    Object.values(GUEST_STORAGE_KEYS).forEach((key) => {
      assert.equal(key.startsWith("zoodi_guest_"), true);
    });
  });

  it("removes all legacy unscoped storage keys via cleanupLegacyUnscopedStorage", () => {
    const removed: string[] = [];
    const fakeStorage = {
      removeItem: (key: string) => {
        removed.push(key);
      },
    };
    const result = cleanupLegacyUnscopedStorage(fakeStorage);
    assert.deepEqual(result, [...LEGACY_UNSCOPED_STORAGE_KEYS]);
    assert.deepEqual(removed, [...LEGACY_UNSCOPED_STORAGE_KEYS]);
  });

  it("builds cart item keys strictly as productId_size_color sanitized with underscores", () => {
    assert.equal(
      buildFirestoreCartItemKey("Z-101", "XL", "Black"),
      "Z-101_XL_Black"
    );
    assert.equal(buildFirestoreCartItemKey("Z-101", "", ""), "Z-101_na_na");
    assert.equal(
      buildFirestoreCartItemKey("Z/102", "M", "Navy Blue"),
      "Z_102_M_Navy_Blue"
    );
  });

  it("never includes isAdmin in user profile payloads", () => {
    const payload = toFirestoreUserProfilePayload({
      displayName: "Bakir",
      email: "bakir@example.com",
      phone: "9876543210",
      alternatePhone: "",
      photoURL: "https://example.com/p.png",
      ...({ isAdmin: true } as object),
    });
    assert.equal("isAdmin" in payload, false);
    assert.equal(payload.displayName, "Bakir");
    assert.equal(payload.phone, "9876543210");
  });

  it("maps SavedAddress to and from Firestore address doc schema", () => {
    const payload = toFirestoreAddressPayload({
      id: "addr_1",
      fullName: "Asha",
      mobile: "9876543210",
      pinCode: "678582",
      houseBuilding: "12B",
      streetArea: "Main Road",
      cityDistrict: "Mannarkkad, Palakkad",
      state: "Kerala",
      landmark: "Bus Stand",
      alternatePhone: "9876500000",
      addressType: "Home",
      deliveryNote: "Leave at gate",
      isDefault: true,
      updatedAt: "2026-12-28T00:00:00.000Z",
    });
    assert.equal(payload.name, "Asha");
    assert.equal(payload.phone, "9876543210");
    assert.equal(payload.house, "12B");
    assert.equal(payload.street, "Main Road");
    assert.equal(payload.city, "Mannarkkad");
    assert.equal(payload.district, "Palakkad");
    assert.equal(payload.isDefault, true);

    const parsed = fromFirestoreAddressDoc("addr_1", payload);
    assert.equal(parsed.fullName, "Asha");
    assert.equal(parsed.mobile, "9876543210");
    assert.equal(parsed.houseBuilding, "12B");
    assert.equal(parsed.streetArea, "Main Road");
    assert.equal(parsed.cityDistrict, "Mannarkkad, Palakkad");
    assert.equal(parsed.isDefault, true);
  });

  it("rehydrates cart item docs with live product or safe snapshot fallback", () => {
    const live = makeProduct();
    const matched = fromFirestoreCartDoc(
      {
        productId: "PRD-01",
        name: "Old Name",
        image: "https://old.example/img.jpg",
        price: 750,
        regularPrice: 1000,
        qty: 2,
        size: "L",
        color: "Black",
        eventTitle: "Sale",
      },
      [live]
    );
    assert.equal(matched?.product.name, "Oversized Tee");
    assert.equal(matched?.quantity, 2);
    assert.equal(matched?.selectedSize, "L");
    assert.equal(matched?.selectedColor, "Black");

    const fallback = fromFirestoreCartDoc(
      {
        productId: "PRD-99",
        name: "Archived Perfume",
        image: "https://example.com/perfume.jpg",
        price: 1200,
        regularPrice: 1500,
        qty: 1,
        size: "100ml",
        color: "",
      },
      [live]
    );
    assert.equal(fallback?.product.id, "PRD-99");
    assert.equal(fallback?.product.name, "Archived Perfume");
    assert.equal(fallback?.product.effectivePrice, 1200);
  });

  it("merges Firestore coupons over legacy Sheet coupons and blocks repeat one-time use", () => {
    const fsCoupon = normalizeFirestoreCoupon("ZOODI10", {
      code: "ZOODI10",
      discountType: "percent",
      value: 15,
      minOrder: 500,
      maxUsesPerUser: 1,
      active: true,
    });
    assert.ok(fsCoupon);
    const sheetFallback: CouponCode[] = [
      { code: "ZOODI10", discountType: "percent", value: 10, minOrder: 200, active: true },
      { code: "LEGACY50", discountType: "flat", value: 50, minOrder: 300, active: true },
    ];
    const merged = mergeCouponsWithFallback([fsCoupon], sheetFallback);
    assert.equal(merged.length, 2);
    assert.equal(merged.find((c) => c.code === "ZOODI10")?.value, 15);
    assert.equal(merged.find((c) => c.code === "LEGACY50")?.source, "sheet");

    assert.equal(evaluateCoupon("ZOODI10", merged, 1000, []).valid, true);
    assert.equal(evaluateCoupon("ZOODI10", merged, 1000, ["ZOODI10"]).valid, false);
  });

  it("normalizes Firestore orders and sorts by createdAt descending client-side", () => {
    const older = normalizeFirestoreOrder("ORD-100", {
      orderId: "ORD-100",
      userId: "u1",
      customerName: "Asha",
      status: "Delivered",
      total: 800,
      items: [{ name: "Tee", variant: "M", qty: 1 }],
      createdAt: { seconds: 1000 },
    });
    const newer = normalizeFirestoreOrder("ORD-101", {
      orderId: "ORD-101",
      userId: "u1",
      customerName: "Asha",
      status: "Return Requested",
      total: 1200,
      items: [{ name: "Perfume", variant: "", qty: 2 }],
      createdAt: { seconds: 2000 },
    });
    const sorted = sortOrdersByCreatedAtDesc([older, newer]);
    assert.equal(sorted[0].orderId, "ORD-101");
    assert.equal(sorted[0].status, "Return Requested");
    assert.equal(sorted[1].orderId, "ORD-100");
    assert.equal(sorted[0].itemsSummary, "Perfume x2");
  });
});
