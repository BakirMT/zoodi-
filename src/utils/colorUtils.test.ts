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

  it("parses and formats legacy single-image and multi-image color maps safely", () => {
    const legacyRaw =
      "Black: https://res.cloudinary.com/demo/black.jpg | Maroon:https://res.cloudinary.com/demo/maroon.jpg | Invalid";
    const parsedLegacy = parseColorImages(legacyRaw);
    assert.deepEqual(parsedLegacy, {
      Black: ["https://res.cloudinary.com/demo/black.jpg"],
      Maroon: ["https://res.cloudinary.com/demo/maroon.jpg"],
    });
    assert.equal(
      getColorImageUrl(parsedLegacy, "black"),
      "https://res.cloudinary.com/demo/black.jpg"
    );
    assert.equal(getColorImageUrl(parsedLegacy, "Green"), "");
    assert.equal(
      formatColorImages(parsedLegacy),
      "Black: https://res.cloudinary.com/demo/black.jpg | Maroon: https://res.cloudinary.com/demo/maroon.jpg"
    );
    assert.equal(formatColorImages({}), "");

    const multiRaw =
      "Black: https://res.cloudinary.com/demo/image/upload/w_800,q_auto/b1.jpg, https://res.cloudinary.com/demo/image/upload/w_800,q_auto/b2.jpg, https://res.cloudinary.com/demo/image/upload/w_800,q_auto/b1.jpg | Blue: https://example.com/blue1.jpg\nhttps://example.com/blue2.jpg | black: https://example.com/b3.jpg | Bad: javascript:alert(1)";
    const parsedMulti = parseColorImages(multiRaw);
    assert.deepEqual(parsedMulti, {
      Black: [
        "https://res.cloudinary.com/demo/image/upload/w_800,q_auto/b1.jpg",
        "https://res.cloudinary.com/demo/image/upload/w_800,q_auto/b2.jpg",
        "https://example.com/b3.jpg",
      ],
      Blue: ["https://example.com/blue1.jpg", "https://example.com/blue2.jpg"],
    });
    assert.equal(
      getColorImageUrl(parsedMulti, "BLACK"),
      "https://res.cloudinary.com/demo/image/upload/w_800,q_auto/b1.jpg"
    );
    assert.equal(
      formatColorImages(parsedMulti),
      "Black: https://res.cloudinary.com/demo/image/upload/w_800,q_auto/b1.jpg, https://res.cloudinary.com/demo/image/upload/w_800,q_auto/b2.jpg, https://example.com/b3.jpg | Blue: https://example.com/blue1.jpg, https://example.com/blue2.jpg"
    );

    const parsedObj = parseColorImages({
      Green: ["https://example.com/g1.jpg", "https://example.com/g2.jpg", ""],
      Red: "https://example.com/r1.jpg, https://example.com/r2.jpg",
    });
    assert.deepEqual(parsedObj, {
      Green: ["https://example.com/g1.jpg", "https://example.com/g2.jpg"],
      Red: ["https://example.com/r1.jpg", "https://example.com/r2.jpg"],
    });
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
