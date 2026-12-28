import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_WHATSAPP_NUMBER,
  buildWhatsAppUrl,
  normalizeWhatsAppNumber,
  validateWhatsAppNumber,
} from "./whatsappUtils";

test("normalizeWhatsAppNumber handles defaults, 10-digit Indian numbers, and formatted strings without duplicating 91", () => {
  assert.equal(normalizeWhatsAppNumber(""), `91${DEFAULT_WHATSAPP_NUMBER}`);
  assert.equal(normalizeWhatsAppNumber(null), "918943182858");
  assert.equal(normalizeWhatsAppNumber("8943182858"), "918943182858");
  assert.equal(normalizeWhatsAppNumber("918943182858"), "918943182858");
  assert.equal(normalizeWhatsAppNumber("+91 89431-82858"), "918943182858");
  assert.equal(normalizeWhatsAppNumber("(+91) 98765 43210"), "919876543210");
  assert.equal(normalizeWhatsAppNumber("447700900123"), "447700900123");
});

test("buildWhatsAppUrl constructs clean wa.me URLs with optional encoded text", () => {
  assert.equal(buildWhatsAppUrl("8943182858"), "https://wa.me/918943182858");
  assert.equal(
    buildWhatsAppUrl("918943182858", "Hi ZOODI!"),
    "https://wa.me/918943182858?text=Hi%20ZOODI!"
  );
  assert.equal(buildWhatsAppUrl(""), "https://wa.me/918943182858");
});

test("validateWhatsAppNumber accepts 10 to 15 digits after stripping punctuation", () => {
  assert.equal(validateWhatsAppNumber("8943182858").valid, true);
  assert.equal(validateWhatsAppNumber("+91 89431-82858").valid, true);
  assert.equal(validateWhatsAppNumber("+91 89431-82858").cleaned, "918943182858");
  assert.equal(validateWhatsAppNumber("123456789").valid, false);
  assert.equal(validateWhatsAppNumber("1234567890123456").valid, false);
  assert.equal(validateWhatsAppNumber("abc").valid, false);
});
