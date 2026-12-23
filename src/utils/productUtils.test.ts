import test from "node:test";
import assert from "node:assert/strict";
import {
  buildWhatsAppOrderUrl,
  calculateCartTotals,
  calculateDiscountPercent,
  extractSpecs,
  filterProducts,
  filterPublishedProducts,
  formatINR,
  formatTagsCsv,
  getPopulatedHomepageSections,
  getProductsBySectionTag,
  hasProductTag,
  normalizeProduct,
  parseImageUrls,
  parsePublishStatus,
  parseTags,
  toggleProductTag,
  validateIndianPhone,
} from "./productUtils";

test("parseImageUrls filters invalid placeholders like 'n' and splits commas", () => {
  assert.deepEqual(parseImageUrls("n"), []);
  assert.deepEqual(parseImageUrls(""), []);
  assert.deepEqual(
    parseImageUrls(
      "https://res.cloudinary.com/demo/image/upload/a.jpg, not-a-url, https://res.cloudinary.com/demo/image/upload/b.png"
    ),
    [
      "https://res.cloudinary.com/demo/image/upload/a.jpg",
      "https://res.cloudinary.com/demo/image/upload/b.png",
    ]
  );
});

test("parsePublishStatus treats only trimmed case-insensitive 'Published' as Published", () => {
  assert.equal(parsePublishStatus("Published"), "Published");
  assert.equal(parsePublishStatus("  published  "), "Published");
  assert.equal(parsePublishStatus("PUBLISHED"), "Published");
  assert.equal(parsePublishStatus("Draft"), "Draft");
  assert.equal(parsePublishStatus(""), "Draft");
  assert.equal(parsePublishStatus(undefined), "Draft");
});

test("filterPublishedProducts strictly hides Draft, empty, and missing Publish values", () => {
  const products = [
    normalizeProduct({ "Product ID": "A1", "Product Name": "Live Tee", Publish: "Published" }),
    normalizeProduct({ "Product ID": "A2", "Product Name": "Lowercase Live", Publish: " published " }),
    normalizeProduct({ "Product ID": "B1", "Product Name": "Draft Item", Publish: "Draft" }),
    normalizeProduct({ "Product ID": "B2", "Product Name": "Blank Publish", Publish: "" }),
    normalizeProduct({ "Product ID": "B3", "Product Name": "Missing Publish" }),
  ];

  assert.deepEqual(
    filterPublishedProducts(products).map((p) => p.id),
    ["A1", "A2"]
  );
});

test("calculateDiscountPercent computes rounded integer percentage", () => {
  assert.equal(calculateDiscountPercent(500, 400), 20);
  assert.equal(calculateDiscountPercent(1299, 1299), 0);
  assert.equal(calculateDiscountPercent(null, 400), 0);
  assert.equal(calculateDiscountPercent(500, 600), 0);
});

test("normalizeProduct handles live Google Sheet row and excludes Publish from specs", () => {
  const product = normalizeProduct(
    {
      "Product ID": "ZD-FSH-001",
      "Product Name": "mbt bakhir",
      Brand: "mbt",
      "Price (INR)": 500,
      "Discount Price (INR)": 400,
      "Stock Quantity": 20,
      "Image URL(s)": "n",
      Status: "In Stock",
      Publish: "Published",
      Description: "Heavyweight 240 GSM combed cotton oversized t-shirt.",
      Fabric: "100% Combed Cotton",
      GSM: 240,
      Size: "S, M, L, XL",
      Color: "Jet Black",
      "Accessories Included": "None",
    },
    "Fashion"
  );

  assert.equal(product.id, "ZD-FSH-001");
  assert.equal(product.category, "Fashion");
  assert.equal(product.isPublished, true);
  assert.equal(product.publishStatus, "Published");
  assert.equal(product.effectivePrice, 400);
  assert.equal(product.discountPercent, 20);
  assert.equal(product.inStock, true);
  assert.deepEqual(product.images, []);
  assert.deepEqual(product.sizes, ["S", "M", "L", "XL"]);
  assert.ok(product.specs.some((s) => s.label === "Fabric" && s.value === "100% Combed Cotton"));
  assert.ok(!product.specs.some((s) => s.label.toLowerCase() === "publish"));
  assert.ok(!product.specs.some((s) => s.label === "Included"));
});

test("normalizeProduct never invents hardcoded sample product names", () => {
  const blankHome = normalizeProduct({
    Category: "Home & Living",
    "Product ID": "ZD-HML-001",
    "Product Name": "",
    Description: "Matte stoneware reed diffuser",
  });
  assert.equal(blankHome.name, "ZD-HML-001");
  assert.equal(blankHome.isPublished, false);
  assert.equal(blankHome.effectivePrice, null);
  assert.equal(formatINR(null), "—");
});

test("extractSpecs excludes empty and N/A fields", () => {
  const specs = extractSpecs({
    Category: "Fashion",
    "Product ID": "X1",
    "Sleeve Type": "N/A",
    Publish: "Draft",
    Fabric: "Cotton",
    GSM: "",
    "Fit Type": "Oversized Fit",
  });
  assert.deepEqual(specs, [
    { label: "Fabric", value: "Cotton" },
    { label: "Fit", value: "Oversized Fit" },
  ]);
});

test("filterProducts matches category and search query across ID, name, and brand", () => {
  const products = [
    normalizeProduct({
      Category: "Fashion",
      "Product ID": "ZD-FSH-001",
      "Product Name": "Oversized Tee",
      "Price (INR)": 500,
      "Discount Price (INR)": 400,
    }),
    normalizeProduct({
      Category: "Perfume",
      "Product ID": "ZD-PRF-001",
      "Product Name": "Amber Eau de Parfum",
      Brand: "ZOODI",
      "Price (INR)": 1299,
    }),
  ];

  assert.equal(filterProducts(products, "All", "").length, 2);
  assert.equal(filterProducts(products, "Perfume", "").length, 1);
  assert.equal(filterProducts(products, "All", "zd-fsh-001").length, 1);
  assert.equal(filterProducts(products, "Fashion", "amber").length, 0);
});

test("calculateCartTotals and buildWhatsAppOrderUrl generate accurate checkout data", () => {
  const tee = normalizeProduct({
    Category: "Fashion",
    "Product ID": "ZD-FSH-001",
    "Product Name": "ZOODI Oversized T-Shirt",
    "Price (INR)": 500,
    "Discount Price (INR)": 400,
  });
  const perfume = normalizeProduct({
    Category: "Perfume",
    "Product ID": "ZD-PRF-001",
    "Product Name": "Amber Eau de Parfum",
    "Price (INR)": 1299,
  });

  const cart = [
    { product: tee, quantity: 2, selectedOption: "L" },
    { product: perfume, quantity: 1, selectedOption: "100 ml" },
  ];

  const totals = calculateCartTotals(cart);
  assert.equal(totals.itemCount, 3);
  assert.equal(totals.subtotal, 2099);
  assert.equal(totals.delivery, 0);
  assert.equal(totals.total, 2099);
  assert.equal(totals.hasUnpricedItems, false);
  assert.equal(formatINR(totals.total), "₹2,099");

  const url = buildWhatsAppOrderUrl(
    cart,
    {
      name: "Arjun",
      phone: "9876543210",
      email: "arjun@example.com",
      address: "12 MG Road, Kochi 682001",
    },
    "ORD-123456"
  );
  const decoded = decodeURIComponent(url);
  assert.ok(url.startsWith("https://wa.me/918943182858?text="));
  assert.ok(decoded.includes("New Order - ZOODI Collection"));
  assert.ok(decoded.includes("Order ID: ORD-123456"));
  assert.ok(decoded.includes("Product 1: ZOODI Oversized T-Shirt (ZD-FSH-001)"));
  assert.ok(decoded.includes("Option/Size: L"));
  assert.ok(decoded.includes("Price: ₹400 x2"));
  assert.ok(decoded.includes("Total Amount: ₹2,099"));
  assert.ok(decoded.includes("Customer Details:"));
  assert.ok(decoded.includes("Name: Arjun"));
  assert.ok(decoded.includes("Phone: 9876543210"));
  assert.ok(decoded.includes("Email: arjun@example.com"));
  assert.ok(decoded.includes("Address: 12 MG Road, Kochi 682001"));

  const singleUrl = buildWhatsAppOrderUrl(
    [{ product: tee, quantity: 2, selectedOption: "L" }],
    {
      name: "Meera",
      phone: "9876543210",
      email: "",
      address: "Flat 4B, Calicut 673001",
    },
    "ORD-654321"
  );
  const singleDecoded = decodeURIComponent(singleUrl);
  assert.equal(
    singleDecoded.split("?text=")[1],
    [
      "New Order - ZOODI Collection",
      "Order ID: ORD-654321",
      "",
      "Product: ZOODI Oversized T-Shirt (ZD-FSH-001)",
      "Option/Size: L",
      "Quantity: 2",
      "Price: ₹400 x2",
      "Total Amount: ₹800",
      "",
      "Customer Details:",
      "Name: Meera",
      "Phone: 9876543210",
      "Email: N/A",
      "Address: Flat 4B, Calicut 673001",
    ].join("\n")
  );
});

test("validateIndianPhone accepts valid 10-digit Indian mobiles and rejects invalid values", () => {
  assert.equal(validateIndianPhone("9876543210"), true);
  assert.equal(validateIndianPhone("+91 98765 43210"), true);
  assert.equal(validateIndianPhone("918943182858"), true);
  assert.equal(validateIndianPhone("12345"), false);
  assert.equal(validateIndianPhone("5876543210"), false);
  assert.equal(validateIndianPhone("98765432101"), false);
  assert.equal(validateIndianPhone(""), false);
});

test("parseTags trims, deduplicates case-insensitively, and canonicalizes homepage tags", () => {
  assert.deepEqual(parseTags(""), []);
  assert.deepEqual(parseTags(undefined), []);
  assert.deepEqual(
    parseTags(" trending , BEST SELLING, trending, CustomDrop , new arrivals "),
    ["Trending", "Best Selling", "CustomDrop", "New Arrivals"]
  );
});

test("toggleProductTag adds/removes tags in canonical order and formats empty string when cleared", () => {
  const step1 = toggleProductTag([], "Featured");
  assert.deepEqual(step1, ["Featured"]);
  assert.equal(formatTagsCsv(step1), "Featured");

  const step2 = toggleProductTag(step1, "Trending");
  assert.deepEqual(step2, ["Trending", "Featured"]);
  assert.equal(formatTagsCsv(step2), "Trending, Featured");

  const step3 = toggleProductTag(step2, "  TRENDING  ");
  assert.deepEqual(step3, ["Featured"]);

  const step4 = toggleProductTag(step3, "Featured");
  assert.deepEqual(step4, []);
  assert.equal(formatTagsCsv(step4), "");
});

test("getPopulatedHomepageSections includes ONLY Published products matching each tag and hides empty sections", () => {
  const products = [
    normalizeProduct({
      "Product ID": "P1",
      "Product Name": "Live Tee",
      Publish: "Published",
      Tags: "trending, featured",
    }),
    normalizeProduct({
      "Product ID": "P2",
      "Product Name": "Draft Best Seller",
      Publish: "Draft",
      Tags: "Best Selling, Trending",
    }),
    normalizeProduct({
      "Product ID": "P3",
      "Product Name": "Live Untagged",
      Publish: "Published",
      Tags: "",
    }),
    normalizeProduct({
      "Product ID": "P4",
      "Product Name": "Live Arrival",
      Publish: "published",
      Tags: "  new arrivals ",
    }),
  ];

  assert.equal(hasProductTag(products[0], "TRENDING"), true);
  assert.equal(hasProductTag(products[2], "Featured"), false);
  assert.deepEqual(
    getProductsBySectionTag(products, "Trending").map((p) => p.id),
    ["P1"]
  );
  assert.deepEqual(
    getProductsBySectionTag(products, "Best Selling").map((p) => p.id),
    []
  );
  assert.ok(!products[0].specs.some((s) => s.label.toLowerCase() === "tags"));

  const sections = getPopulatedHomepageSections(products);
  assert.deepEqual(
    sections.map((s) => ({ title: s.title, ids: s.products.map((p) => p.id) })),
    [
      { title: "Trending Now", ids: ["P1"] },
      { title: "New Arrivals", ids: ["P4"] },
      { title: "Featured", ids: ["P1"] },
    ]
  );
});
