import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildUpiPaymentUrl,
  calculateDeliverySummary,
  formatFullAddress,
  matchIndianStateName,
  normalizeIndianPhone10,
  validateAddressForm,
  validateMobile10,
  validatePinCode,
} from "./addressUtils.ts";
import { DEFAULT_STOREFRONT_SETTINGS } from "./settingsUtils.ts";

describe("addressUtils", () => {
  it("validates Indian PIN codes and 10-digit mobile numbers", () => {
    assert.equal(validatePinCode("678582"), true);
    assert.equal(validatePinCode("6785829"), false);
    assert.equal(validatePinCode("6785"), false);

    assert.equal(normalizeIndianPhone10("+91 98765 43210"), "9876543210");
    assert.equal(normalizeIndianPhone10("09876543210"), "9876543210");
    assert.equal(validateMobile10("+91 98765 43210"), true);
    assert.equal(validateMobile10("5123456789"), false);
  });

  it("validates address form fields and reports missing errors", () => {
    const errors = validateAddressForm({
      fullName: "   ",
      mobile: "123",
      pinCode: "123",
      houseBuilding: "",
      streetArea: "",
      cityDistrict: "",
      state: "Kerala",
      landmark: "",
      alternatePhone: "555",
      addressType: "Home",
      deliveryNote: "",
    });
    assert.ok(errors.fullName);
    assert.ok(errors.mobile);
    assert.ok(errors.pinCode);
    assert.ok(errors.houseBuilding);
    assert.ok(errors.streetArea);
    assert.ok(errors.cityDistrict);
    assert.ok(errors.alternatePhone);

    const validErrors = validateAddressForm({
      fullName: "Amina Rahman",
      mobile: "9876543210",
      pinCode: "678582",
      houseBuilding: "Rose Villa",
      streetArea: "Hospital Road",
      cityDistrict: "Mannarkkad, Palakkad",
      state: "Kerala",
      landmark: "Near Bus Stand",
      alternatePhone: "",
      addressType: "Home",
      deliveryNote: "Call before arriving",
    });
    assert.deepEqual(validErrors, {});
  });

  it("formats full address and matches Indian state names", () => {
    const formatted = formatFullAddress({
      houseBuilding: "Rose Villa",
      streetArea: "Hospital Road",
      landmark: "Near Bus Stand",
      cityDistrict: "Mannarkkad",
      state: "Kerala",
      pinCode: "678582",
    });
    assert.equal(
      formatted,
      "Rose Villa, Hospital Road, Landmark: Near Bus Stand, Mannarkkad, Kerala - 678582"
    );
    assert.equal(matchIndianStateName("kerala"), "Kerala");
    assert.equal(matchIndianStateName("tamil nadu"), "Tamil Nadu");
  });

  it("calculates live delivery charge and free delivery threshold", () => {
    const below = calculateDeliverySummary(600, DEFAULT_STOREFRONT_SETTINGS);
    assert.equal(below.isFreeDelivery, false);
    assert.equal(below.deliveryCharge, 60);
    assert.equal(below.amountLeftForFreeDelivery, 399);
    assert.equal(below.grandTotal, 660);

    const free = calculateDeliverySummary(999, DEFAULT_STOREFRONT_SETTINGS);
    assert.equal(free.isFreeDelivery, true);
    assert.equal(free.deliveryCharge, 0);
    assert.equal(free.amountLeftForFreeDelivery, 0);
    assert.equal(free.grandTotal, 999);
  });

  it("builds valid UPI payment deep links", () => {
    const url = buildUpiPaymentUrl({
      upiId: "zoodi@okaxis",
      payeeName: "ZOODI Collection",
      amount: 660,
      note: "Order ZD-1001",
    });
    assert.ok(url.startsWith("upi://pay?"));
    assert.ok(url.includes("pa=zoodi%40okaxis"));
    assert.ok(url.includes("am=660.00"));
    assert.equal(
      buildUpiPaymentUrl({ upiId: "  ", payeeName: "ZOODI", amount: 500 }),
      ""
    );
  });
});
