import test from "node:test";
import assert from "node:assert/strict";
import type { EventOffer, Product } from "../types";
import {
  calculateEventSubtotal,
  evaluateCoupon,
  filterSpecialOfferProducts,
  getEventCountdown,
  getOfferProducts,
  getRelatedProducts,
  isEventActiveNow,
  isLowStock,
  parseCouponsData,
  parseEventEndTimestamp,
  parseEventsData,
  resolveProductPricing,
  serializeCouponsData,
  serializeEventsData,
} from "./offersUtils";

function makeProduct(overrides: Partial<Product>): Product {
  return {
    id: overrides.id ?? "ZC-1",
    name: overrides.name ?? "Classic Shirt",
    rawName: overrides.rawName ?? overrides.name ?? "Classic Shirt",
    category: overrides.category ?? "Fashion",
    fashionSection: overrides.fashionSection ?? "Men",
    subCategory: overrides.subCategory ?? "Shirt",
    brand: overrides.brand ?? "Zoodi",
    concentration: "",
    gender: "Men",
    fragranceNotes: "",
    origin: "",
    collection: "",
    sleeveType: "",
    fitType: "",
    description: "",
    price: overrides.price ?? 1000,
    discountPrice: overrides.discountPrice ?? null,
    effectivePrice:
      overrides.effectivePrice ??
      (overrides.discountPrice && overrides.discountPrice > 0
        ? overrides.discountPrice
        : overrides.price ?? 1000),
    discountPercent: 0,
    stockQuantity: overrides.stockQuantity ?? 10,
    inStock: overrides.inStock ?? true,
    isPublished: overrides.isPublished ?? true,
    publishStatus: overrides.isPublished === false ? "Draft" : "Published",
    status: "In Stock",
    sizes: ["M", "L"],
    colors: ["Black"],
    colorImages: {},
    outOfStockColors: [],
    images: [],
    rawImageField: "",
    tags: overrides.tags ?? [],
    specs: [],
    eventId: overrides.eventId ?? "",
    eventPrice: overrides.eventPrice ?? null,
    raw: overrides.raw ?? {},
  };
}

const FIXED_NOW = Date.parse("2026-08-20T12:00:00Z");

const ACTIVE_EVENT: EventOffer = {
  id: "onam-2026",
  title: "Onam Mega Sale",
  badge: "Onam Special",
  bannerText: "Flat festival savings!",
  endDate: "2026-08-25",
  active: true,
};

const PAUSED_EVENT: EventOffer = {
  id: "xmas-2026",
  title: "Christmas Special",
  badge: "Xmas Deal",
  bannerText: "Coming soon",
  active: false,
};

const EXPIRED_EVENT: EventOffer = {
  id: "old-sale",
  title: "Old Sale",
  badge: "Ended",
  bannerText: "Expired",
  endDate: "2026-08-01",
  active: true,
};

test("parseEventsData and serializeEventsData round-trip and deduplicate", () => {
  const raw = serializeEventsData([ACTIVE_EVENT, ACTIVE_EVENT, PAUSED_EVENT]);
  const parsed = parseEventsData(raw);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].id, "onam-2026");
  assert.equal(parsed[1].active, false);
  assert.deepEqual(parseEventsData("not-json"), []);
});

test("isEventActiveNow checks active flag and endDate expiry", () => {
  assert.equal(isEventActiveNow(ACTIVE_EVENT, FIXED_NOW), true);
  assert.equal(isEventActiveNow(PAUSED_EVENT, FIXED_NOW), false);
  assert.equal(isEventActiveNow(EXPIRED_EVENT, FIXED_NOW), false);
});

test("getEventCountdown formats active and expired timestamps", () => {
  const active = getEventCountdown("2026-08-20T14:30:10Z", FIXED_NOW);
  assert.ok(active);
  assert.equal(active.expired, false);
  assert.equal(active.hours, 2);
  assert.equal(active.minutes, 30);
  assert.equal(active.seconds, 10);

  const ended = getEventCountdown("2026-08-19T12:00:00Z", FIXED_NOW);
  assert.ok(ended);
  assert.equal(ended.expired, true);
  assert.equal(ended.label, "Ended");
});

test("resolveProductPricing prioritizes active event price and falls back when paused/expired", () => {
  const eventProduct = makeProduct({
    id: "ZC-EV",
    price: 1000,
    discountPrice: 800,
    eventId: "onam-2026",
    eventPrice: 600,
  });
  const activePricing = resolveProductPricing(
    eventProduct,
    [ACTIVE_EVENT],
    FIXED_NOW
  );
  assert.equal(activePricing.isEventOffer, true);
  assert.equal(activePricing.sellingPrice, 600);
  assert.equal(activePricing.originalPrice, 1000);
  assert.equal(activePricing.discountPercent, 40);

  const pausedPricing = resolveProductPricing(
    eventProduct,
    [{ ...ACTIVE_EVENT, active: false }],
    FIXED_NOW
  );
  assert.equal(pausedPricing.isEventOffer, false);
  assert.equal(pausedPricing.sellingPrice, 800);
  assert.equal(pausedPricing.originalPrice, 1000);
  assert.equal(pausedPricing.discountPercent, 20);
});

test("filterSpecialOfferProducts scopes search strictly to active offer items", () => {
  const pEvent = makeProduct({
    id: "ZC-1",
    name: "Onam Linen Shirt",
    category: "Fashion",
    price: 1000,
    eventId: "onam-2026",
    eventPrice: 500, // 50% off
  });
  const pDiscount = makeProduct({
    id: "ZC-2",
    name: "Everyday Linen Kurti",
    category: "Fashion",
    price: 1000,
    discountPrice: 800, // 20% off
  });
  const pRegular = makeProduct({
    id: "ZC-3",
    name: "Regular Linen Shirt",
    category: "Fashion",
    price: 1000,
    discountPrice: null,
  });
  const pDraft = makeProduct({
    id: "ZC-4",
    name: "Draft Linen Deal",
    category: "Fashion",
    price: 1000,
    eventId: "onam-2026",
    eventPrice: 400,
    isPublished: false,
  });

  const allOffers = filterSpecialOfferProducts(
    [pDiscount, pEvent, pRegular, pDraft],
    [ACTIVE_EVENT],
    { sortBy: "highest_discount" },
    FIXED_NOW
  );
  assert.deepEqual(
    allOffers.map((p) => p.id),
    ["ZC-1", "ZC-2"]
  );

  const scopedSearch = filterSpecialOfferProducts(
    [pDiscount, pEvent, pRegular, pDraft],
    [ACTIVE_EVENT],
    { searchQuery: "linen" },
    FIXED_NOW
  );
  assert.equal(scopedSearch.some((p) => p.id === "ZC-3"), false);
  assert.equal(scopedSearch.some((p) => p.id === "ZC-4"), false);

  const byEvent = filterSpecialOfferProducts(
    [pDiscount, pEvent, pRegular],
    [ACTIVE_EVENT],
    { eventId: "onam-2026" },
    FIXED_NOW
  );
  assert.deepEqual(
    byEvent.map((p) => p.id),
    ["ZC-1"]
  );
});

test("calculateEventSubtotal uses resolved active event offer price", () => {
  const pEvent = makeProduct({
    id: "ZC-1",
    price: 1000,
    eventId: "onam-2026",
    eventPrice: 650,
  });
  const res = calculateEventSubtotal(
    [{ product: pEvent, quantity: 2 }],
    [ACTIVE_EVENT],
    FIXED_NOW
  );
  assert.equal(res.itemCount, 2);
  assert.equal(res.subtotal, 1300);
});

test("isLowStock and getRelatedProducts behave as expected", () => {
  assert.equal(isLowStock({ inStock: true, stockQuantity: 3 }), true);
  assert.equal(isLowStock({ inStock: true, stockQuantity: 5 }), true);
  assert.equal(isLowStock({ inStock: true, stockQuantity: 6 }), false);
  assert.equal(isLowStock({ inStock: false, stockQuantity: 2 }), false);

  const base = makeProduct({
    id: "ZD-TRK-01",
    category: "Fashion",
    fashionSection: "Men",
    subCategory: "Track Pant",
    tags: ["Trending", "Athleisure"],
  });
  const pool = [
    // Exact same ID in different casing — must be excluded
    makeProduct({ id: "zd-trk-01", category: "Fashion", fashionSection: "Men", subCategory: "Track Pant" }),
    // Tier 4: same category only
    makeProduct({ id: "T4-SAREE", category: "Fashion", fashionSection: "Women", subCategory: "Saree", tags: [] }),
    // Tier 3 (section match)
    makeProduct({ id: "T3-SHIRT", category: "Fashion", fashionSection: "Men", subCategory: "Shirt", tags: [] }),
    // Tier 3 (tag match)
    makeProduct({ id: "T3-TAG", category: "Fashion", fashionSection: "Women", subCategory: "Kurta", tags: ["athleisure"] }),
    // Tier 2: same category + sub-category (different/empty section)
    makeProduct({ id: "T2-UNISEX", category: "Fashion", fashionSection: "Unisex", subCategory: "track pant" }),
    makeProduct({
      id: "T2-ALIAS",
      category: "Fashion",
      fashionSection: "",
      subCategory: "",
      raw: { "Sub_Category": "Track Pant" },
    }),
    // Tier 1: same category + section + sub-category (including raw alias)
    makeProduct({ id: "T1-MEN-TRK", category: "fashion", fashionSection: "men", subCategory: "Track Pant" }),
    makeProduct({
      id: "T1-ALIAS",
      category: "Fashion",
      fashionSection: "",
      subCategory: "",
      raw: { section: "Men", subcategory: "track pant" },
    }),
    // Excluded: different category or Draft
    makeProduct({ id: "PERF-1", category: "Perfume", tags: ["Trending"] }),
    makeProduct({ id: "DRAFT-1", category: "Fashion", fashionSection: "Men", subCategory: "Track Pant", isPublished: false }),
  ];

  assert.deepEqual(
    getRelatedProducts(base, pool, 8).map((p) => p.id),
    ["T1-MEN-TRK", "T1-ALIAS", "T2-UNISEX", "T2-ALIAS", "T3-SHIRT", "T3-TAG", "T4-SAREE"]
  );
  // Respects limit
  assert.deepEqual(
    getRelatedProducts(base, pool, 3).map((p) => p.id),
    ["T1-MEN-TRK", "T1-ALIAS", "T2-UNISEX"]
  );
});

test("parseCouponsData, serializeCouponsData, and evaluateCoupon validate rules", () => {
  const raw = serializeCouponsData([
    { code: "zoodi10", discountType: "percent", value: 10, minOrder: 500, active: true },
    { code: "FLAT100", discountType: "flat", value: 100, minOrder: 0, active: true },
    { code: "OLD", discountType: "flat", value: 200, minOrder: 0, active: false },
  ]);
  const coupons = parseCouponsData(raw);
  assert.equal(coupons.length, 3);
  assert.equal(coupons[0].code, "ZOODI10");

  const okPercent = evaluateCoupon("zoodi10", coupons, 1000);
  assert.equal(okPercent.valid, true);
  assert.equal(okPercent.discount, 100);

  const tooLow = evaluateCoupon("ZOODI10", coupons, 300);
  assert.equal(tooLow.valid, false);
  assert.match(tooLow.error || "", /Minimum order/);

  const okFlat = evaluateCoupon("FLAT100", coupons, 80);
  assert.equal(okFlat.valid, true);
  assert.equal(okFlat.discount, 80); // capped at subtotal

  const inactive = evaluateCoupon("OLD", coupons, 1000);
  assert.equal(inactive.valid, false);
});

test("parseEventEndTimestamp treats YYYY-MM-DD as 23:59:59+05:30 IST", () => {
  const expectedIstEnd = Date.parse("2026-08-25T23:59:59+05:30");
  assert.equal(parseEventEndTimestamp("2026-08-25"), expectedIstEnd);
  assert.equal(
    isEventActiveNow(ACTIVE_EVENT, expectedIstEnd - 1000),
    true
  );
  assert.equal(
    isEventActiveNow(ACTIVE_EVENT, expectedIstEnd + 1000),
    false
  );
});

test("getOfferProducts excludes drafts, expired/paused events, and eventPrice >= regular price", () => {
  const regularOnly = makeProduct({ id: "REG", price: 1000, discountPrice: null });
  const sameEventPrice = makeProduct({
    id: "SAME",
    price: 1000,
    eventId: "onam-2026",
    eventPrice: 1000,
  });
  const higherEventPrice = makeProduct({
    id: "HIGH",
    price: 1000,
    eventId: "onam-2026",
    eventPrice: 1200,
  });
  const draftOffer = makeProduct({
    id: "DRAFT",
    price: 1000,
    discountPrice: 500,
    isPublished: false,
  });
  const pausedEventOffer = makeProduct({
    id: "PAUSED",
    price: 1000,
    eventId: "xmas-2026",
    eventPrice: 600,
  });
  const noRegularPriceEvent = makeProduct({
    id: "NO-REG",
    price: null,
    eventId: "onam-2026",
    eventPrice: 550,
  });
  const validDiscount = makeProduct({
    id: "DISC",
    price: 1000,
    discountPrice: 800,
  });

  // When no qualifying products exist, returns empty array
  assert.deepEqual(
    getOfferProducts(
      [regularOnly, sameEventPrice, higherEventPrice, draftOffer, pausedEventOffer],
      [ACTIVE_EVENT, PAUSED_EVENT],
      FIXED_NOW
    ),
    []
  );

  // Includes only valid active event offer (no reg price) and valid standard discount
  const valid = getOfferProducts(
    [regularOnly, sameEventPrice, higherEventPrice, draftOffer, pausedEventOffer, noRegularPriceEvent, validDiscount],
    [ACTIVE_EVENT, PAUSED_EVENT],
    FIXED_NOW
  );
  assert.deepEqual(
    valid.map((p) => p.id),
    ["NO-REG", "DISC"]
  );
});
