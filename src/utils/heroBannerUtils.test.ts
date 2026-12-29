import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_HERO_SLIDER_SETTINGS,
  getActiveStorefrontSlides,
  isCustomHeroTarget,
  isSafeCustomHeroLink,
  MAX_HERO_SLIDES,
  moveHeroSlide,
  parseHeroBannersData,
  parseHeroSliderSettings,
  resolveHeroSlideTarget,
  serializeHeroBannersData,
  serializeHeroSliderSettings,
} from "./heroBannerUtils";
import { DEFAULT_STOREFRONT_SETTINGS } from "./settingsUtils";

test("seeds Slide 1 from legacy single-banner settings when HERO_BANNERS_DATA is missing or empty", () => {
  const legacySettings = {
    ...DEFAULT_STOREFRONT_SETTINGS,
    hero_image_url: "https://res.cloudinary.com/demo/legacy.jpg",
    hero_show_text: "false" as const,
    hero_heading: "Legacy Drop",
    hero_subtitle: "Limited Edition",
    hero_show_button: "true" as const,
    hero_button_label: "Explore Now",
    hero_target: "Fashion",
    HERO_BANNERS_DATA: "",
  };

  const slides = parseHeroBannersData(legacySettings);
  assert.equal(slides.length, 1);
  assert.equal(slides[0].imageUrl, "https://res.cloudinary.com/demo/legacy.jpg");
  assert.equal(slides[0].showText, false);
  assert.equal(slides[0].heading, "Legacy Drop");
  assert.equal(slides[0].subtitle, "Limited Edition");
  assert.equal(slides[0].showButton, true);
  assert.equal(slides[0].buttonText, "Explore Now");
  assert.equal(slides[0].target, "Fashion");
  assert.equal(slides[0].active, true);

  const storefrontSlides = getActiveStorefrontSlides(legacySettings);
  assert.equal(storefrontSlides.length, 1);
  assert.equal(
    storefrontSlides[0].imageUrl,
    "https://res.cloudinary.com/demo/legacy.jpg"
  );
});

test("round-trips multi-slide HERO_BANNERS_DATA, enforces max slides, and filters inactive/blank/unsafe slides on storefront", () => {
  const input = Array.from({ length: 8 }, (_, idx) => ({
    id: `s${idx + 1}`,
    imageUrl:
      idx === 1
        ? ""
        : idx === 2
          ? "javascript:alert(1)"
          : `https://example.com/banner-${idx + 1}.jpg`,
    showText: idx % 2 === 0,
    heading: `Heading ${idx + 1}`,
    subtitle: `Sub ${idx + 1}`,
    showButton: true,
    buttonText: "Shop",
    target: idx === 0 ? "Special Offers" : "Fashion",
    active: idx !== 3,
  }));

  const serialized = serializeHeroBannersData(input);
  const settings = {
    ...DEFAULT_STOREFRONT_SETTINGS,
    HERO_BANNERS_DATA: serialized,
  };

  const adminSlides = parseHeroBannersData(settings);
  assert.equal(adminSlides.length, MAX_HERO_SLIDES);

  const liveSlides = getActiveStorefrontSlides(settings);
  assert.deepEqual(
    liveSlides.map((s) => s.id),
    ["s1", "s5", "s6"]
  );
});

test("parses and serializes HERO_SLIDER_SETTINGS with safe defaults and bounds", () => {
  assert.deepEqual(
    parseHeroSliderSettings(""),
    DEFAULT_HERO_SLIDER_SETTINGS
  );
  assert.deepEqual(
    parseHeroSliderSettings("{invalid json"),
    DEFAULT_HERO_SLIDER_SETTINGS
  );
  assert.deepEqual(
    parseHeroSliderSettings(
      JSON.stringify({ autoPlay: false, intervalSec: 6 })
    ),
    { autoPlay: false, intervalSec: 6 }
  );
  assert.deepEqual(
    parseHeroSliderSettings(JSON.stringify({ autoPlay: true, intervalSec: 99 })),
    { autoPlay: true, intervalSec: 4 }
  );
  assert.equal(
    serializeHeroSliderSettings({ autoPlay: false, intervalSec: 5 }),
    '{"autoPlay":false,"intervalSec":5}'
  );
});

test("resolves Special Offers fallback, custom URL detection, and slide reordering", () => {
  assert.equal(resolveHeroSlideTarget("Special Offers", true), "Special Offers");
  assert.equal(resolveHeroSlideTarget("Special Offers", false), "All");
  assert.equal(resolveHeroSlideTarget("Perfume", false), "Perfume");

  assert.equal(isCustomHeroTarget("Fashion"), false);
  assert.equal(isCustomHeroTarget("Special Offers"), false);
  assert.equal(isCustomHeroTarget("Custom URL"), true);
  assert.equal(isCustomHeroTarget("https://example.com/promo"), true);
  assert.equal(isCustomHeroTarget("/offers"), true);

  assert.equal(isSafeCustomHeroLink("https://example.com/promo"), true);
  assert.equal(isSafeCustomHeroLink("/offers"), true);
  assert.equal(isSafeCustomHeroLink("Custom URL"), false);
  assert.equal(isSafeCustomHeroLink("javascript:alert(1)"), false);

  const list = [
    { id: "a" },
    { id: "b" },
    { id: "c" },
  ] as Parameters<typeof moveHeroSlide>[0];
  assert.deepEqual(
    moveHeroSlide(list, 1, "left").map((x) => x.id),
    ["b", "a", "c"]
  );
  assert.deepEqual(
    moveHeroSlide(list, 1, "right").map((x) => x.id),
    ["a", "c", "b"]
  );
  assert.deepEqual(
    moveHeroSlide(list, 0, "left").map((x) => x.id),
    ["a", "b", "c"]
  );
});
