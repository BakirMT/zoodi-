import { useState } from "react";
import type { StorefrontSettings } from "../types";
import {
  DEFAULT_HERO_IMAGE_URL,
  isSafeHttpOrRelativeUrl,
  isSettingTrue,
} from "../utils/settingsUtils";

interface HeroBannerProps {
  settings: StorefrontSettings;
  onTargetAction: (target: string, customUrl: string) => void;
  previewMode?: boolean;
}

export function HeroBanner({
  settings,
  onTargetAction,
  previewMode = false,
}: HeroBannerProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const rawImage = settings.hero_image_url.trim();
  const preferredSrc =
    rawImage && isSafeHttpOrRelativeUrl(rawImage)
      ? rawImage
      : DEFAULT_HERO_IMAGE_URL;
  const imageSrc =
    failedSrc === preferredSrc ? DEFAULT_HERO_IMAGE_URL : preferredSrc;

  const showText = isSettingTrue(settings.hero_show_text);
  const showButton = isSettingTrue(settings.hero_show_button);
  const hasCustomUrl =
    settings.hero_target === "Custom URL" &&
    isSafeHttpOrRelativeUrl(settings.hero_custom_url);
  const customUrl = settings.hero_custom_url.trim();
  const fullImageClickable = !showButton && !previewMode;
  const usingCustomImage = preferredSrc !== DEFAULT_HERO_IMAGE_URL;

  const imageAlt =
    settings.hero_heading.trim() || "ZOODI Collection featured banner";

  const bannerInner = (
    <>
      {/* Banner Image */}
      <img
        src={imageSrc}
        alt={imageAlt}
        referrerPolicy="no-referrer"
        onError={() => setFailedSrc(imageSrc)}
        className={`absolute inset-0 w-full h-full object-cover ${
          usingCustomImage
            ? "object-center"
            : "object-[76%_6%] sm:object-[68%_8%]"
        }`}
      />

      {/* Contrast scrim rendered ONLY when banner text overlay is enabled */}
      {showText && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#F8FAFC]/95 via-[#F8FAFC]/88 sm:via-[#F8FAFC]/55 to-transparent"
        />
      )}

      {/* Content overlay (only rendered when text or button is visible) */}
      {(showText || showButton) && (
        <div className="relative z-10 max-w-[60%] sm:max-w-lg p-5 sm:p-9 md:p-12 space-y-2.5 sm:space-y-4">
          {showText && (
            <>
              {settings.hero_heading.trim() && (
                <h1
                  data-testid="hero-heading"
                  className="text-xl sm:text-3xl md:text-4xl font-extrabold tracking-tight text-[#132238] leading-[1.12]"
                  style={{ textWrap: "balance" }}
                >
                  {settings.hero_heading}
                </h1>
              )}
              {settings.hero_subtitle.trim() && (
                <p
                  data-testid="hero-subtitle"
                  className="text-xs sm:text-sm md:text-base text-slate-700 font-medium leading-snug"
                >
                  {settings.hero_subtitle}
                </p>
              )}
            </>
          )}

          {showButton && (
            <div className={showText ? "pt-1" : ""}>
              {hasCustomUrl && !previewMode ? (
                <a
                  href={customUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="hero-cta-button"
                  className="inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-[#132238] hover:bg-[#1C3150] active:scale-[0.98] text-white text-xs sm:text-sm font-semibold shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009B9E] focus-visible:ring-offset-2"
                >
                  {settings.hero_button_label.trim() || "Shop Now"}
                </a>
              ) : (
                <button
                  type="button"
                  data-testid="hero-cta-button"
                  onClick={() =>
                    !previewMode &&
                    onTargetAction(settings.hero_target, customUrl)
                  }
                  className="inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-[#132238] hover:bg-[#1C3150] active:scale-[0.98] text-white text-xs sm:text-sm font-semibold shadow-sm transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009B9E] focus-visible:ring-offset-2"
                >
                  {settings.hero_button_label.trim() || "Shop Now"}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );

  const containerClasses =
    "relative w-full overflow-hidden rounded-2xl border border-[#E2E8F0] shadow-xs bg-[#F1F5F9] min-h-[190px] sm:min-h-[260px] md:min-h-[300px] flex items-center text-left";

  if (fullImageClickable) {
    if (hasCustomUrl) {
      return (
        <section aria-label="Featured collection promotion">
          <a
            href={customUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="hero-clickable-banner"
            aria-label={imageAlt}
            className={`${containerClasses} block cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009B9E]`}
          >
            {bannerInner}
          </a>
        </section>
      );
    }

    return (
      <section aria-label="Featured collection promotion">
        <button
          type="button"
          data-testid="hero-clickable-banner"
          aria-label={imageAlt}
          onClick={() => onTargetAction(settings.hero_target, customUrl)}
          className={`${containerClasses} cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009B9E]`}
        >
          {bannerInner}
        </button>
      </section>
    );
  }

  return (
    <section
      aria-label="Featured collection promotion"
      data-testid="hero-banner"
      className={containerClasses}
    >
      {bannerInner}
    </section>
  );
}
