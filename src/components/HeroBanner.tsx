import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type {
  HeroBannerSlide,
  HeroSliderSettings,
  StorefrontSettings,
} from "../types";
import {
  getActiveStorefrontSlides,
  isCustomHeroTarget,
  isSafeCustomHeroLink,
  parseHeroSliderSettings,
  resolveHeroSlideTarget,
} from "../utils/heroBannerUtils";
import {
  DEFAULT_HERO_IMAGE_URL,
  isSafeHttpOrRelativeUrl,
} from "../utils/settingsUtils";

interface HeroBannerProps {
  settings: StorefrontSettings;
  onTargetAction: (target: string, customUrl: string) => void;
  hasActiveOffers?: boolean;
  previewMode?: boolean;
  slidesOverride?: HeroBannerSlide[];
  sliderOverride?: HeroSliderSettings;
  activeSlideIndex?: number;
  onSlideChange?: (nextIndex: number) => void;
}

export function HeroBanner({
  settings,
  onTargetAction,
  hasActiveOffers = false,
  previewMode = false,
  slidesOverride,
  sliderOverride,
  activeSlideIndex,
  onSlideChange,
}: HeroBannerProps) {
  const slides = useMemo(
    () => slidesOverride ?? getActiveStorefrontSlides(settings),
    [slidesOverride, settings]
  );

  const slider = useMemo(
    () =>
      sliderOverride ?? parseHeroSliderSettings(settings.HERO_SLIDER_SETTINGS),
    [sliderOverride, settings.HERO_SLIDER_SETTINGS]
  );

  const [internalIndex, setInternalIndex] = useState(0);
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});
  const [isHovered, setIsHovered] = useState(false);
  const [isTouching, setIsTouching] = useState(false);
  const [isPageHidden, setIsPageHidden] = useState<boolean>(() =>
    typeof document !== "undefined"
      ? document.visibilityState === "hidden"
      : false
  );

  const touchStartX = useRef<number | null>(null);
  const didSwipeRef = useRef(false);

  const isControlled = activeSlideIndex !== undefined && onSlideChange !== undefined;
  const rawIndex = isControlled ? activeSlideIndex : internalIndex;
  const safeIndex =
    slides.length > 0 ? Math.min(Math.max(0, rawIndex), slides.length - 1) : 0;

  const setActiveIndex = useCallback(
    (next: number) => {
      if (slides.length === 0) return;
      const wrapped = ((next % slides.length) + slides.length) % slides.length;
      if (isControlled) {
        onSlideChange(wrapped);
      } else {
        setInternalIndex(wrapped);
      }
    },
    [isControlled, onSlideChange, slides.length]
  );

  useEffect(() => {
    if (slides.length === 0) return;
    if (rawIndex >= slides.length) {
      setActiveIndex(0);
    }
  }, [rawIndex, slides.length, setActiveIndex]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const handleVisibility = () => {
      setIsPageHidden(document.visibilityState === "hidden");
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibility);
  }, []);

  const hasMultipleSlides = slides.length > 1;
  const autoPlayActive =
    hasMultipleSlides &&
    slider.autoPlay &&
    !isHovered &&
    !isTouching &&
    !isPageHidden;

  useEffect(() => {
    if (!autoPlayActive) return;
    const delayMs = Math.max(2, slider.intervalSec) * 1000;
    const timer = window.setInterval(() => {
      setActiveIndex(safeIndex + 1);
    }, delayMs);
    return () => window.clearInterval(timer);
  }, [autoPlayActive, slider.intervalSec, safeIndex, setActiveIndex]);

  if (slides.length === 0) {
    return null;
  }

  const goPrev = () => setActiveIndex(safeIndex - 1);
  const goNext = () => setActiveIndex(safeIndex + 1);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (!hasMultipleSlides) return;
    setIsTouching(true);
    didSwipeRef.current = false;
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!hasMultipleSlides) return;
    if (touchStartX.current !== null) {
      const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
      const delta = endX - touchStartX.current;
      if (delta > 40) {
        didSwipeRef.current = true;
        goPrev();
      } else if (delta < -40) {
        didSwipeRef.current = true;
        goNext();
      }
    }
    touchStartX.current = null;
    setIsTouching(false);
  };

  const handleTouchCancel = () => {
    touchStartX.current = null;
    setIsTouching(false);
  };

  const renderSlide = (slide: HeroBannerSlide, idx: number) => {
    const rawImage = slide.imageUrl.trim();
    const preferredSrc =
      rawImage && isSafeHttpOrRelativeUrl(rawImage)
        ? rawImage
        : DEFAULT_HERO_IMAGE_URL;
    const imageSrc = failedUrls[preferredSrc]
      ? DEFAULT_HERO_IMAGE_URL
      : preferredSrc;
    const usingCustomImage = preferredSrc !== DEFAULT_HERO_IMAGE_URL;

    const showText = Boolean(slide.showText);
    const showButton = Boolean(slide.showButton);
    const resolvedTarget = resolveHeroSlideTarget(slide.target, hasActiveOffers);
    const isCustomLink =
      isCustomHeroTarget(resolvedTarget) && isSafeCustomHeroLink(resolvedTarget);
    const isExternalLink =
      isCustomLink && /^https?:\/\//i.test(resolvedTarget.trim());
    const fullImageClickable = !showButton && !previewMode;
    const imageAlt =
      slide.heading.trim() || `ZOODI Collection banner ${idx + 1}`;
    const HeadingTag = idx === 0 && !previewMode ? "h1" : "h2";

    const slideInner = (
      <>
        <img
          src={imageSrc}
          alt={imageAlt}
          loading={idx === 0 ? "eager" : "lazy"}
          referrerPolicy="no-referrer"
          draggable={false}
          onError={() =>
            setFailedUrls((prev) =>
              prev[preferredSrc] ? prev : { ...prev, [preferredSrc]: true }
            )
          }
          className={`absolute inset-0 w-full h-full object-cover select-none ${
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

        {/* Content overlay */}
        {(showText || showButton) && (
          <div className="relative z-10 max-w-[64%] sm:max-w-lg p-5 sm:p-9 md:p-12 space-y-2 sm:space-y-3.5">
            {showText && (
              <>
                {slide.heading.trim() && (
                  <HeadingTag
                    data-testid={idx === 0 ? "hero-heading" : `hero-heading-${idx}`}
                    className="text-xl sm:text-3xl md:text-4xl font-extrabold tracking-tight text-[#132238] leading-[1.12]"
                    style={{ textWrap: "balance" }}
                  >
                    {slide.heading}
                  </HeadingTag>
                )}
                {slide.subtitle.trim() && (
                  <p
                    data-testid={
                      idx === 0 ? "hero-subtitle" : `hero-subtitle-${idx}`
                    }
                    className="text-xs sm:text-sm md:text-base text-slate-700 font-medium leading-snug line-clamp-2"
                  >
                    {slide.subtitle}
                  </p>
                )}
              </>
            )}

            {showButton && (
              <div className={showText ? "pt-1" : ""}>
                {isCustomLink && !previewMode ? (
                  <a
                    href={resolvedTarget}
                    target={isExternalLink ? "_blank" : undefined}
                    rel={isExternalLink ? "noopener noreferrer" : undefined}
                    data-testid={
                      idx === 0 ? "hero-cta-button" : `hero-cta-button-${idx}`
                    }
                    className="inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-[#132238] hover:bg-[#1C3150] active:scale-[0.98] text-white text-xs sm:text-sm font-semibold shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009B9E] focus-visible:ring-offset-2"
                  >
                    {slide.buttonText.trim() || "Shop Now"}
                  </a>
                ) : (
                  <button
                    type="button"
                    data-testid={
                      idx === 0 ? "hero-cta-button" : `hero-cta-button-${idx}`
                    }
                    onClick={() =>
                      !previewMode &&
                      onTargetAction(
                        resolvedTarget,
                        isCustomLink ? resolvedTarget : ""
                      )
                    }
                    className="inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-[#132238] hover:bg-[#1C3150] active:scale-[0.98] text-white text-xs sm:text-sm font-semibold shadow-sm transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009B9E] focus-visible:ring-offset-2"
                  >
                    {slide.buttonText.trim() || "Shop Now"}
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </>
    );

    const slideClasses =
      "relative w-full h-full shrink-0 flex items-center text-left overflow-hidden";

    if (fullImageClickable) {
      if (isCustomLink) {
        return (
          <a
            key={slide.id}
            href={resolvedTarget}
            target={isExternalLink ? "_blank" : undefined}
            rel={isExternalLink ? "noopener noreferrer" : undefined}
            data-testid={
              idx === 0
                ? "hero-clickable-banner"
                : `hero-clickable-banner-${idx}`
            }
            aria-label={imageAlt}
            onClick={(e) => {
              if (didSwipeRef.current) {
                e.preventDefault();
                didSwipeRef.current = false;
              }
            }}
            className={`${slideClasses} block cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009B9E] focus-visible:ring-inset`}
          >
            {slideInner}
          </a>
        );
      }

      return (
        <button
          key={slide.id}
          type="button"
          data-testid={
            idx === 0 ? "hero-clickable-banner" : `hero-clickable-banner-${idx}`
          }
          aria-label={imageAlt}
          onClick={() => {
            if (didSwipeRef.current) {
              didSwipeRef.current = false;
              return;
            }
            onTargetAction(resolvedTarget, "");
          }}
          className={`${slideClasses} cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009B9E] focus-visible:ring-inset`}
        >
          {slideInner}
        </button>
      );
    }

    return (
      <div
        key={slide.id}
        data-testid={idx === 0 ? "hero-banner" : `hero-banner-${idx}`}
        className={slideClasses}
      >
        {slideInner}
      </div>
    );
  };

  return (
    <section
      aria-label="Featured collection promotion"
      aria-roledescription={hasMultipleSlides ? "carousel" : undefined}
      data-testid="hero-carousel"
      onMouseEnter={() => hasMultipleSlides && setIsHovered(true)}
      onMouseLeave={() => hasMultipleSlides && setIsHovered(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchCancel}
      className="group relative w-full h-[195px] sm:h-[265px] md:h-[310px] overflow-hidden rounded-2xl border border-[#E2E8F0] shadow-xs bg-[#F1F5F9]"
    >
      {/* Sliding track */}
      <div
        className="flex h-full w-full transition-transform duration-500 ease-out"
        style={
          hasMultipleSlides
            ? { transform: `translateX(-${safeIndex * 100}%)` }
            : undefined
        }
      >
        {slides.map((slide, idx) => renderSlide(slide, idx))}
      </div>

      {/* Carousel arrows (desktop hover, hidden for single slide) */}
      {hasMultipleSlides && (
        <>
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous banner slide"
            data-testid="hero-prev-arrow"
            className="hidden sm:flex items-center justify-center absolute left-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white/85 hover:bg-white text-[#132238] shadow-md transition-opacity sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label="Next banner slide"
            data-testid="hero-next-arrow"
            className="hidden sm:flex items-center justify-center absolute right-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white/85 hover:bg-white text-[#132238] shadow-md transition-opacity sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>

          {/* Bottom-center pagination dots */}
          <div
            role="tablist"
            aria-label="Hero banner slides"
            className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-[#132238]/45 backdrop-blur-xs"
          >
            {slides.map((slide, idx) => {
              const isActive = idx === safeIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-label={`Go to slide ${idx + 1}`}
                  data-testid={`hero-dot-${idx}`}
                  onClick={() => setActiveIndex(idx)}
                  className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                    isActive
                      ? "w-6 bg-white"
                      : "w-2 bg-white/55 hover:bg-white/85"
                  }`}
                />
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
