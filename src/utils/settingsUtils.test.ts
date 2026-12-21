import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_STOREFRONT_SETTINGS,
  getCategoryImageUrl,
  isSafeHttpOrRelativeUrl,
  isSettingTrue,
  normalizeStorefrontSettings,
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
