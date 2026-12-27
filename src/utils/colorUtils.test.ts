import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  formatColorImages,
  formatColorListCsv,
  getColorImageUrl,
  isColorOutOfStock,
  isValidHexColor,
  parseColorImages,
  parseColorList,
  parseColorPaletteOverrides,
  resolveColorSwatch,
  upsertColorPaletteEntry,
} from "./colorUtils.ts";

describe("colorUtils", () => {
  it("validates 3- and 6-digit hex colors", () => {
    assert.equal(isValidHexColor("#009B9E"), true);
    assert.equal(isValidHexColor("#abc"), true);
    assert.equal(isValidHexColor("#12345"), false);
    assert.equal(isValidHexColor("black"), false);
  });

  it("parses and formats color CSV lists with deduplication", () => {
    assert.deepEqual(
      parseColorList("Black, maroon , BLACK, Navy"),
      ["Black", "maroon", "Navy"]
    );
    assert.equal(formatColorListCsv(["Black", "black", "Maroon"]), "Black, Maroon");
    assert.equal(formatColorListCsv([]), "");
  });

  it("parses and formats color image maps safely", () => {
    const raw =
      "Black: https://res.cloudinary.com/demo/black.jpg | Maroon:https://res.cloudinary.com/demo/maroon.jpg | Invalid";
    const parsed = parseColorImages(raw);
    assert.deepEqual(parsed, {
      Black: "https://res.cloudinary.com/demo/black.jpg",
      Maroon: "https://res.cloudinary.com/demo/maroon.jpg",
    });
    assert.equal(
      getColorImageUrl(parsed, "black"),
      "https://res.cloudinary.com/demo/black.jpg"
    );
    assert.equal(getColorImageUrl(parsed, "Green"), "");
    assert.equal(
      formatColorImages(parsed),
      "Black: https://res.cloudinary.com/demo/black.jpg | Maroon: https://res.cloudinary.com/demo/maroon.jpg"
    );
    assert.equal(formatColorImages({}), "");
  });

  it("checks out-of-stock colors case-insensitively", () => {
    assert.equal(isColorOutOfStock(["Maroon", "White"], "maroon"), true);
    assert.equal(isColorOutOfStock(["Maroon", "White"], "Black"), false);
  });

  it("resolves built-in swatches, multicolor gradient, and custom palette overrides", () => {
    const black = resolveColorSwatch("Black");
    assert.ok(black);
    assert.equal(black.cssValue, "#111827");
    assert.equal(black.isLight, false);

    const multi = resolveColorSwatch("Multicolor");
    assert.ok(multi);
    assert.equal(multi.isGradient, true);

    const customCsv = upsertColorPaletteEntry("", "Sage Dust", "#879B8D");
    const overrides = parseColorPaletteOverrides(customCsv);
    assert.equal(overrides["sage dust"], "#879B8D");
    const customSwatch = resolveColorSwatch("Sage Dust", customCsv);
    assert.ok(customSwatch);
    assert.equal(customSwatch.cssValue, "#879B8D");

    const updatedCsv = upsertColorPaletteEntry(customCsv, "sage dust", "#6A8070");
    assert.equal(
      parseColorPaletteOverrides(updatedCsv)["sage dust"],
      "#6A8070"
    );
  });
});
