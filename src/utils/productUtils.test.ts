import test from "node:test";
import assert from "node:assert/strict";
import {
  buildWhatsAppOrderUrl,
  calculateCartTotals,
  calculateDiscountPercent,
  extractSpecs,
  filterProducts,
  formatINR,
  normalizeProduct,
  parseImageUrls,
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

test("calculateDiscountPercent computes rounded integer percentage", () => {
  assert.equal(calculateDiscountPercent(500, 400), 20);
  assert.equal(calculateDiscountPercent(1299, 1299), 0);
  assert.equal(calculateDiscountPercent(null, 400), 0);
  assert.equal(calculateDiscountPercent(500, 600), 0);
});

test("normalizeProduct handles live Google Sheet row with fallback category and 'n' image", () => {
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
  assert.equal(product.effectivePrice, 400);
  assert.equal(product.discountPercent, 20);
  assert.equal(product.inStock, true);
  assert.deepEqual(product.images, []);
  assert.deepEqual(product.sizes, ["S", "M", "L", "XL"]);
  assert.ok(product.specs.some((s) => s.label === "Fabric" && s.value === "100% Combed Cotton"));
  assert.ok(!product.specs.some((s) => s.label === "Included"));
});

test("normalizeProduct derives readable display name when Product Name is empty", () => {
  const joggers = normalizeProduct({
    Category: "Fashion",
    "Product ID": "ZD-FSH-002",
    "Product Name": "",
    "Product Style": "Relaxed Chino Joggers",
    Color: "Olive Khaki",
    "Price (INR)": "",
    "Discount Price (INR)": "",
  });
  assert.equal(joggers.name, "Relaxed Chino Joggers - Olive Khaki");
  assert.equal(joggers.effectivePrice, null);

  const perfume = normalizeProduct({
    Category: "Perfume",
    "Product ID": "ZD-PRF-001",
    "Product Name": "",
    Brand: "ZOODI Luxe",
    "Volume (ml/g)": "100 ml",
  });
  assert.equal(perfume.name, "ZOODI Luxe Woody Amber Perfume (100 ml)");
});

test("extractSpecs excludes empty and N/A fields", () => {
  const specs = extractSpecs({
    Category: "Fashion",
    "Product ID": "X1",
    "Sleeve Type": "N/A",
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
      "Product Name": "Woody Amber",
      Brand: "ZOODI Luxe",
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
    "Product Name": "ZOODI Luxe Woody Amber Perfume",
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

  const url = buildWhatsAppOrderUrl(cart, { name: "Arjun" });
  const decoded = decodeURIComponent(url);
  assert.ok(url.startsWith("https://wa.me/918943182858?text="));
  assert.ok(decoded.includes("ZD-FSH-001"));
  assert.ok(decoded.includes("Option: L"));
  assert.ok(decoded.includes("Total Amount: ₹2,099"));
  assert.ok(decoded.includes("Name: Arjun"));
});
