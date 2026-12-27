import test from "node:test";
import assert from "node:assert/strict";
import {
  computeAdminAnalytics,
  moveImageToCover,
  normalizeOrderRecord,
  splitEditableFields,
} from "./adminUtils";
import { normalizeProduct } from "./productUtils";

test("normalizeOrderRecord handles sheet headers and JSON array items", () => {
  const order = normalizeOrderRecord({
    "Order ID": "ZD-ORD-101",
    Date: "2026-12-20",
    "Customer Name": "Arjun Nair",
    Phone: "9876543210",
    Address: "MG Road, Kochi",
    Items: JSON.stringify([
      { id: "ZD-FSH-001", name: "Oversized Tee", option: "L", quantity: 2 },
    ]),
    "Total (INR)": "₹800",
    Status: "confirmed",
  });

  assert.equal(order.orderId, "ZD-ORD-101");
  assert.equal(order.customerName, "Arjun Nair");
  assert.equal(order.phone, "9876543210");
  assert.equal(order.total, 800);
  assert.equal(order.status, "Confirmed");
  assert.equal(order.itemsSummary, "Oversized Tee (L) × 2");
});

test("computeAdminAnalytics calculates KPIs, revenue excluding cancelled, and missing items", () => {
  const p1 = normalizeProduct({
    Category: "Fashion",
    "Product ID": "ZD-FSH-001",
    "Product Name": "Tee",
    "Price (INR)": 500,
    "Discount Price (INR)": 400,
    "Stock Quantity": 20,
    "Image URL(s)": "https://res.cloudinary.com/demo/image/upload/a.jpg",
    Status: "In Stock",
    Publish: "Published",
  });
  const p2 = normalizeProduct({
    Category: "Fashion",
    "Product ID": "ZD-FSH-002",
    "Product Name": "",
    "Price (INR)": "",
    "Stock Quantity": 3,
    "Image URL(s)": "",
    Status: "In Stock",
    Publish: "Draft",
  });
  const p3 = normalizeProduct({
    Category: "Perfume",
    "Product ID": "ZD-PRF-001",
    "Product Name": "Amber",
    "Price (INR)": 1200,
    "Stock Quantity": 0,
    "Image URL(s)": "n",
    Status: "Out of Stock",
  });

  const orders = [
    normalizeOrderRecord({
      orderId: "O1",
      total: 800,
      status: "Confirmed",
    }),
    normalizeOrderRecord({
      orderId: "O2",
      total: 1200,
      status: "Cancelled",
    }),
    normalizeOrderRecord({
      orderId: "O3",
      total: 400,
      status: "Delivered",
    }),
  ];

  const stats = computeAdminAnalytics([p1, p2, p3], orders);
  assert.equal(stats.totalProducts, 3);
  assert.equal(stats.publishedCount, 1);
  assert.equal(stats.draftCount, 2);
  assert.equal(stats.inStockCount, 2);
  assert.equal(stats.lowStockCount, 1);
  assert.equal(stats.outOfStockCount, 1);
  assert.equal(stats.totalOrders, 3);
  assert.equal(stats.totalRevenue, 1200);
  assert.equal(stats.missingPhotoProducts.length, 2);
  assert.equal(stats.missingPriceProducts.length, 1);
  assert.equal(stats.categoryBreakdown[0].category, "Fashion");
  assert.equal(stats.categoryBreakdown[0].count, 2);
});

test("splitEditableFields separates Basic Info from dynamic category specs", () => {
  const result = splitEditableFields({
    Category: "Fashion",
    "Product ID": "ZD-FSH-001",
    "Product Name": "Jet Black Tee",
    Brand: "ZOODI",
    "Price (INR)": 500,
    "Image URL(s)": "https://example.com/a.jpg",
    Publish: "Published",
    Tags: "Trending, Featured",
    "Fashion Section": "Men",
    "Sub-Category": "T-Shirt",
    Fabric: "100% Cotton",
    GSM: 240,
  });

  assert.equal(result.basic["Product Name"], "Jet Black Tee");
  assert.equal(result.basic["Price (INR)"], "500");
  assert.equal(result.basic["Status"], "In Stock");
  assert.deepEqual(result.specs, [
    { key: "Fabric", value: "100% Cotton" },
    { key: "GSM", value: "240" },
  ]);
});

test("moveImageToCover moves selected URL to index 0 without mutating original", () => {
  const urls = ["a.jpg", "b.jpg", "c.jpg"];
  const updated = moveImageToCover(urls, 2);
  assert.deepEqual(updated, ["c.jpg", "a.jpg", "b.jpg"]);
  assert.deepEqual(urls, ["a.jpg", "b.jpg", "c.jpg"]);
});
