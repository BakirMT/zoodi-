import test from "node:test";
import assert from "node:assert/strict";
import {
  addSubCategory,
  DEFAULT_STOREFRONT_SETTINGS,
  formatSubCategoriesCsv,
  getCategoryImageUrl,
  getFashionSections,
  getSubCategoriesForSection,
  isSafeHttpOrRelativeUrl,
  isSettingTrue,
  isThreeLevelCategory,
  mergeSubCategoriesUnion,
  normalizeStorefrontSettings,
  parseSubCategories,
  removeSubCategory,
  renameSubCategory,
} from "./settingsUtils";

test("isSettingTrue handles string booleans and real booleans", () => {
  assert.equal(isSettingTrue("true"), true);
  assert.equal(isSettingTrue("TRUE"), true);
  assert.equal(isSettingTrue("1"), true);
  assert.equal(isSettingTrue(true), true);
  assert.equal(isSettingTrue("false"), false);
  assert.equal(isSettingTrue("0"), false);
  assert.equal(isSettingTrue(""), false);
  assert.equal(isSettingTrue(false), false);
});

test("normalizeStorefrontSettings keeps exact Sheet keys and preserves intentional empty strings", () => {
  const normalized = normalizeStorefrontSettings({
    hero_image_url: "https://res.cloudinary.com/demo/image/upload/banner.jpg",
    hero_show_text: "false",
    hero_heading: "",
    hero_subtitle: "",
    hero_show_button: false,
    hero_button_label: "Explore",
    hero_target: "Fashion",
    hero_custom_url: "",
    cat_img_home_living: "https://res.cloudinary.com/demo/image/upload/home.jpg",
    subcategories_fashion: " T-Shirt , hoodie , t-shirt , , Track Pant ",
  });

  assert.equal(
    normalized.hero_image_url,
    "https://res.cloudinary.com/demo/image/upload/banner.jpg"
  );
  assert.equal(normalized.hero_show_text, "false");
  assert.equal(normalized.hero_heading, "");
  assert.equal(normalized.hero_subtitle, "");
  assert.equal(normalized.hero_show_button, "false");
  assert.equal(normalized.hero_button_label, "Explore");
  assert.equal(normalized.hero_target, "Fashion");
  assert.equal(
    normalized.cat_img_home_living,
    "https://res.cloudinary.com/demo/image/upload/home.jpg"
  );
  assert.equal(normalized.cat_img_all, "");
  assert.equal(
    normalized.subcategories_fashion,
    "T-Shirt, hoodie, Track Pant"
  );
});

test("getCategoryImageUrl maps Home & Living and rejects unsafe URLs", () => {
  const settings = {
    ...DEFAULT_STOREFRONT_SETTINGS,
    cat_img_fashion: "https://res.cloudinary.com/demo/image/upload/fsh.jpg",
    cat_img_home_living: "javascript:alert(1)",
  };

  assert.equal(
    getCategoryImageUrl(settings, "Fashion"),
    "https://res.cloudinary.com/demo/image/upload/fsh.jpg"
  );
  assert.equal(getCategoryImageUrl(settings, "Home & Living"), "");
  assert.equal(getCategoryImageUrl(settings, "All"), "");
  assert.equal(isSafeHttpOrRelativeUrl("/assets/logo.png"), true);
  assert.equal(isSafeHttpOrRelativeUrl("https://example.com/a.jpg"), true);
  assert.equal(isSafeHttpOrRelativeUrl("javascript:alert(1)"), false);
});

test("Fashion sub-category helpers parse, dedupe, add, rename, and remove cleanly", () => {
  assert.deepEqual(parseSubCategories(""), []);
  assert.deepEqual(parseSubCategories(undefined), []);
  assert.deepEqual(
    parseSubCategories("T-Shirt, Shirt, t-shirt, , Hoodie\nSHIRT"),
    ["T-Shirt", "Shirt", "Hoodie"]
  );
  assert.equal(
    formatSubCategoriesCsv([" T-Shirt ", "Hoodie", "t-shirt"]),
    "T-Shirt, Hoodie"
  );

  const dup = addSubCategory(["T-Shirt", "Hoodie"], "  hoodie  ");
  assert.ok(dup.error);
  assert.deepEqual(dup.next, ["T-Shirt", "Hoodie"]);

  const blank = addSubCategory(["T-Shirt"], "   ");
  assert.ok(blank.error);

  const added = addSubCategory(["T-Shirt"], "Track Pant");
  assert.equal(added.error, undefined);
  assert.deepEqual(added.next, ["T-Shirt", "Track Pant"]);

  const badRename = renameSubCategory(added.next, 1, "t-shirt");
  assert.ok(badRename.error);

  const renamed = renameSubCategory(added.next, 1, "Joggers");
  assert.equal(renamed.error, undefined);
  assert.deepEqual(renamed.next, ["T-Shirt", "Joggers"]);

  const sameCaseRename = renameSubCategory(renamed.next, 0, "t-shirt");
  assert.equal(sameCaseRename.error, undefined);
  assert.deepEqual(sameCaseRename.next, ["t-shirt", "Joggers"]);

  assert.deepEqual(removeSubCategory(sameCaseRename.next, 0), ["Joggers"]);
});

test("3-level category hierarchy settings use defaults when missing, preserve explicit empty strings, and resolve Unisex union", () => {
  const defaults = normalizeStorefrontSettings({});
  assert.equal(defaults.three_level_categories, "Fashion");
  assert.equal(defaults.fashion_sections, "Men, Women, Kids, Unisex");
  assert.equal(defaults.subcategories_men, "");
  assert.equal(defaults.subcategories_women, "");
  assert.equal(defaults.subcategories_kids, "");

  const explicitEmpty = normalizeStorefrontSettings({
    three_level_categories: "",
    fashion_sections: "Men, Women",
  });
  assert.equal(explicitEmpty.three_level_categories, "");
  assert.equal(isThreeLevelCategory(explicitEmpty, "Fashion"), false);
  assert.deepEqual(getFashionSections(explicitEmpty), ["Men", "Women"]);

  const full = normalizeStorefrontSettings({
    three_level_categories: "Fashion, footwear",
    fashion_sections: "Men, Women, Kids, Unisex",
    subcategories_men: "Shirt, T-Shirt, Track Pant",
    subcategories_women: "Maxi, Kurti, T-Shirt",
    subcategories_kids: "Romper, Shorts",
    subcategories_fashion: "Hoodie, shirt",
  });

  assert.equal(isThreeLevelCategory(full, "fashion"), true);
  assert.equal(isThreeLevelCategory(full, "Footwear"), true);
  assert.equal(isThreeLevelCategory(full, "Perfume"), false);
  assert.equal(isThreeLevelCategory(full, "All"), false);

  assert.deepEqual(getSubCategoriesForSection(full, "Men"), [
    "Shirt",
    "T-Shirt",
    "Track Pant",
  ]);
  assert.deepEqual(getSubCategoriesForSection(full, "Women"), [
    "Maxi",
    "Kurti",
    "T-Shirt",
  ]);
  assert.deepEqual(getSubCategoriesForSection(full, "Kids"), [
    "Romper",
    "Shorts",
  ]);
  assert.deepEqual(getSubCategoriesForSection(full, "Unisex"), [
    "Shirt",
    "T-Shirt",
    "Track Pant",
    "Maxi",
    "Kurti",
    "Hoodie",
  ]);
  assert.deepEqual(
    mergeSubCategoriesUnion(["Shirt", "Tee"], ["tee", "Kurta"]),
    ["Shirt", "Tee", "Kurta"]
  );
});
