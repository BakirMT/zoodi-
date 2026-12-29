import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Heart,
  Ruler,
  Share2,
  Sparkles,
} from "lucide-react";
import type { EventOffer, Product, StorefrontSettings } from "../types";
import {
  getColorImageUrls,
  isColorOutOfStock,
  resolveColorSwatch,
} from "../utils/colorUtils";
import {
  buildWhatsAppSupportUrl,
  getEventCountdown,
  getNormalizedProductId,
  getRelatedProducts,
  isLowStock,
  resolveProductPricing,
} from "../utils/offersUtils";
import { formatINR, isProductAvailable } from "../utils/productUtils";
import { ProductCard } from "./ProductCard";
import { ProductVisual } from "./ProductVisual";
import { SizeGuideModal } from "./SizeGuideModal";
import { WhatsAppIcon } from "./WhatsAppIcon";

export interface SelectedVariant {
  selectedOption?: string;
  selectedSize?: string;
  selectedColor?: string;
}

interface ProductDetailViewProps {
  product: Product;
  settings?: StorefrontSettings;
  events?: EventOffer[];
  allProducts?: Product[];
  isFavorite: boolean;
  onClose: () => void;
  onSelectProduct?: (product: Product) => void;
  onToggleFavorite: (productId: string) => void;
  onAddToCart: (product: Product, variant?: SelectedVariant) => void;
  onBuyNow: (product: Product, variant?: SelectedVariant) => void;
  onShare: (product: Product) => void;
}

export function ProductDetailView({
  product,
  settings,
  events = [],
  allProducts = [],
  isFavorite,
  onClose,
  onSelectProduct,
  onToggleFavorite,
  onAddToCart,
  onBuyNow,
  onShare,
}: ProductDetailViewProps) {
  const activeProductId = getNormalizedProductId(product);
  const available = isProductAvailable(product);
  const hasMultipleSizes = product.sizes.length > 1;
  const hasMultipleColors = product.colors.length > 1;

  const [selectedSize, setSelectedSize] = useState<string | undefined>(() =>
    product.sizes.length === 1 ? product.sizes[0] : undefined
  );
  const [selectedColor, setSelectedColor] = useState<string | undefined>(() => {
    if (product.colors.length === 1) return product.colors[0];
    return undefined;
  });
  const [variantError, setVariantError] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [now, setNow] = useState<number>(() => Date.now());
  const touchStartX = useRef<number | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setActiveIndex(0);
    setVariantError("");
    setSizeGuideOpen(false);
    setNow(Date.now());
    setSelectedSize(product.sizes.length === 1 ? product.sizes[0] : undefined);
    setSelectedColor(
      product.colors.length === 1 ? product.colors[0] : undefined
    );
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    window.scrollTo({ top: 0, behavior: "smooth" });
    // Reset cleanly whenever the active product ID changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeProductId]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !sizeGuideOpen) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, sizeGuideOpen]);

  const activeColorGallery = useMemo(
    () =>
      selectedColor ? getColorImageUrls(product.colorImages, selectedColor) : [],
    [product.colorImages, selectedColor]
  );

  const galleryItems = useMemo(() => {
    if (activeColorGallery.length > 0) {
      return activeColorGallery;
    }
    return product.images.length > 0 ? [...product.images] : [""];
  }, [activeColorGallery, product.images]);

  const pricing = useMemo(
    () => resolveProductPricing(product, events, now),
    [product, events, now]
  );

  useEffect(() => {
    if (!pricing.activeEvent?.endDate) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [pricing.activeEvent?.endDate]);

  const countdown = pricing.activeEvent?.endDate
    ? getEventCountdown(pricing.activeEvent.endDate, now)
    : null;
  const lowStock = isLowStock(product);
  const isFashion = product.category.trim().toLowerCase() === "fashion";
  const relatedProducts = useMemo(
    () => getRelatedProducts(product, allProducts, 8),
    [product, allProducts]
  );

  const handleOpenRelatedProduct = (candidate: Product) => {
    if (!onSelectProduct) return;
    const targetId = getNormalizedProductId(candidate).toLowerCase();
    const resolved =
      allProducts.find(
        (p) =>
          p.isPublished && getNormalizedProductId(p).toLowerCase() === targetId
      ) ?? candidate;
    if (!resolved.isPublished) return;
    onSelectProduct(resolved);
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const safeIndex = activeIndex < galleryItems.length ? activeIndex : 0;
  const activePhotoUrl = galleryItems[safeIndex] || "";
  const hasMultiple = galleryItems.length > 1;
  const hasDiscount =
    pricing.originalPrice !== null &&
    pricing.sellingPrice !== null &&
    pricing.sellingPrice < pricing.originalPrice;

  const enquiryUrl = buildWhatsAppSupportUrl(
    { support_whatsapp: settings?.support_whatsapp ?? "" },
    `Hi ZOODI Collection! I'd like to enquire about ${product.name} (${product.id})${
      selectedColor || selectedSize
        ? ` — ${[selectedColor, selectedSize].filter(Boolean).join(" / ")}`
        : ""
    }. Price shown: ${
      pricing.sellingPrice !== null ? formatINR(pricing.sellingPrice) : "N/A"
    }.`
  );

  const selectedColorOutOfStock = isColorOutOfStock(
    product.outOfStockColors,
    selectedColor
  );

  const handleSelectColor = (color: string) => {
    setSelectedColor(color);
    setVariantError("");
    setActiveIndex(0);
  };

  const handleSelectSize = (size: string) => {
    setSelectedSize(size);
    setVariantError("");
  };

  const validateAndBuildVariant = (): SelectedVariant | null => {
    if (!available) return null;

    if (selectedColor && selectedColorOutOfStock) {
      setVariantError(`Out of stock in ${selectedColor}. Please choose another color.`);
      return null;
    }

    const needsSize = hasMultipleSizes && !selectedSize;
    const needsColor = hasMultipleColors && !selectedColor;

    if (needsSize && needsColor) {
      setVariantError("Please select a size and color.");
      return null;
    }
    if (needsSize) {
      setVariantError("Please select a size.");
      return null;
    }
    if (needsColor) {
      setVariantError("Please select a color.");
      return null;
    }

    const sizeVal = selectedSize ?? product.sizes[0];
    const colorVal = selectedColor ?? product.colors[0];
    const combinedOption =
      colorVal && sizeVal
        ? `${colorVal} / ${sizeVal}`
        : colorVal || sizeVal || undefined;

    setVariantError("");
    return {
      selectedOption: combinedOption,
      selectedSize: sizeVal,
      selectedColor: colorVal,
    };
  };

  const handleAddClick = () => {
    const variant = validateAndBuildVariant();
    if (!variant) return;
    onAddToCart(product, variant);
  };

  const handleBuyClick = () => {
    const variant = validateAndBuildVariant();
    if (!variant) return;
    onBuyNow(product, variant);
  };

  const goPrev = () => {
    setActiveIndex((prev) => {
      const current = prev < galleryItems.length ? prev : 0;
      return current === 0 ? galleryItems.length - 1 : current - 1;
    });
  };

  const goNext = () => {
    setActiveIndex((prev) => {
      const current = prev < galleryItems.length ? prev : 0;
      return current === galleryItems.length - 1 ? 0 : current + 1;
    });
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || !hasMultiple) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    if (delta > 45) goPrev();
    if (delta < -45) goNext();
    touchStartX.current = null;
  };

  const actionDisabled = !available || selectedColorOutOfStock;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${product.name} product details`}
      className="fixed inset-0 z-50 bg-white md:bg-[#132238]/55 md:backdrop-blur-xs flex flex-col md:items-center md:justify-center md:p-6 overflow-hidden"
    >
      <div
        className="hidden md:block fixed inset-0"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full h-full md:h-auto md:max-h-[90vh] md:max-w-5xl bg-white md:rounded-3xl md:shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Top bar */}
        <div className="shrink-0 h-14 px-3 sm:px-5 border-b border-[#E2E8F0] flex items-center justify-between bg-white">
          <button
            type="button"
            onClick={onClose}
            aria-label="Back to storefront"
            className="w-10 h-10 rounded-full flex items-center justify-center text-[#132238] hover:bg-slate-100 active:scale-95 transition cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <h2 className="text-base font-bold text-[#132238]">Product Details</h2>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onShare(product)}
              aria-label={`Share ${product.name}`}
              className="w-10 h-10 rounded-full flex items-center justify-center text-[#132238] hover:bg-slate-100 active:scale-95 transition cursor-pointer"
            >
              <Share2 className="w-[18px] h-[18px]" />
            </button>
            <button
              type="button"
              onClick={() => onToggleFavorite(product.id)}
              aria-label={
                isFavorite
                  ? `Remove ${product.name} from favorites`
                  : `Add ${product.name} to favorites`
              }
              className={`w-10 h-10 rounded-full flex items-center justify-center hover:bg-slate-100 active:scale-95 transition cursor-pointer ${
                isFavorite ? "text-[#E11D5A]" : "text-[#132238]"
              }`}
            >
              <Heart className={`w-[19px] h-[19px] ${isFavorite ? "fill-current" : ""}`} />
            </button>
          </div>
        </div>

        {/* Scrollable body */}
        <div
          ref={scrollContainerRef}
          className="flex-1 overflow-y-auto"
        >
          <div key={activeProductId} className="grid grid-cols-1 md:grid-cols-12 md:gap-8">
            {/* Image Gallery Column */}
            <div className="md:col-span-6 bg-[#F4F6F8] md:bg-transparent md:p-6 md:pr-0">
              <div
                onTouchStart={handleTouchStart}
                onTouchEnd={handleTouchEnd}
                className="relative aspect-square w-full bg-[#F1F5F9] md:rounded-2xl overflow-hidden"
              >
                <ProductVisual
                  product={product}
                  imageUrl={activePhotoUrl || undefined}
                  alt={
                    selectedColor
                      ? `${product.name} - ${selectedColor}`
                      : `${product.name} view ${safeIndex + 1}`
                  }
                  className="w-full h-full"
                />

                {!available && (
                  <div className="absolute top-3 left-3 px-3 py-1 rounded-lg bg-[#E11D5A] text-white text-xs font-bold shadow-sm">
                    Out of Stock
                  </div>
                )}

                {hasMultiple && (
                  <>
                    <button
                      type="button"
                      onClick={goPrev}
                      aria-label="Previous image"
                      className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-[#132238] shadow-md flex items-center justify-center cursor-pointer transition"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={goNext}
                      aria-label="Next image"
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-[#132238] shadow-md flex items-center justify-center cursor-pointer transition"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </>
                )}

                {hasMultiple && (
                  <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 bg-[#132238]/60 backdrop-blur-sm px-2.5 py-1 rounded-full">
                    {galleryItems.map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setActiveIndex(idx)}
                        aria-label={`View image ${idx + 1}`}
                        className={`h-1.5 rounded-full transition-all cursor-pointer ${
                          idx === safeIndex ? "w-5 bg-white" : "w-1.5 bg-white/50"
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* Thumbnail strip */}
              {hasMultiple && (
                <div className="flex items-center justify-center gap-2.5 p-3 md:px-0 md:pt-4 overflow-x-auto no-scrollbar">
                  {galleryItems.map((imgUrl, idx) => (
                    <button
                      key={`${activeProductId}-${selectedColor || "all"}-${imgUrl}-${idx}`}
                      type="button"
                      onClick={() => setActiveIndex(idx)}
                      aria-label={`Select thumbnail ${idx + 1}`}
                      className={`w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden border-2 shrink-0 transition cursor-pointer ${
                        idx === safeIndex
                          ? "border-[#132238] shadow-sm"
                          : "border-[#E2E8F0] opacity-70 hover:opacity-100"
                      }`}
                    >
                      <ProductVisual
                        product={product}
                        imageUrl={imgUrl || undefined}
                        alt={`${product.name}${selectedColor ? ` - ${selectedColor}` : ""} thumbnail ${idx + 1}`}
                        className="w-full h-full"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Info & Specs Column */}
            <div className="md:col-span-6 p-4 sm:p-6 md:pl-0 md:pr-8 space-y-5 pb-28 md:pb-8">
              <div className="space-y-2">
                <h1 className="text-xl sm:text-2xl font-bold text-[#132238] leading-snug">
                  {product.name}
                </h1>

                <div className="flex items-center flex-wrap gap-2 text-xs">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-700 font-semibold tabular-nums">
                    {product.id}
                  </span>
                  <span className="text-slate-400" aria-hidden="true">
                    &bull;
                  </span>
                  <span className="font-medium text-slate-600">{product.category}</span>
                  {product.brand && (
                    <>
                      <span className="text-slate-400" aria-hidden="true">
                        &bull;
                      </span>
                      <span className="font-medium text-slate-600">{product.brand}</span>
                    </>
                  )}
                </div>

                {/* Event Badge + Countdown */}
                {pricing.isEventOffer && pricing.activeEvent && (
                  <div
                    data-testid="pdp-event-banner"
                    className="inline-flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-[#BE123C] text-xs font-bold"
                  >
                    <span className="inline-flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                      {pricing.activeEvent.badge || pricing.activeEvent.title}
                    </span>
                    {countdown && !countdown.expired && (
                      <span className="inline-flex items-center gap-1 pl-2 border-l border-rose-300 tabular-nums text-[#9F1239]">
                        <Clock className="w-3 h-3" aria-hidden="true" />
                        Ends in {countdown.label}
                      </span>
                    )}
                  </div>
                )}

                {/* Price + discount + stock row */}
                <div className="flex items-center flex-wrap gap-2.5 pt-1 tabular-nums">
                  {pricing.sellingPrice !== null && pricing.sellingPrice > 0 && (
                    <>
                      <span
                        data-testid="pdp-selling-price"
                        className="text-2xl font-extrabold text-[#132238]"
                      >
                        {formatINR(pricing.sellingPrice)}
                      </span>
                      {hasDiscount && (
                        <span className="text-base text-slate-400 line-through">
                          {formatINR(pricing.originalPrice)}
                        </span>
                      )}
                      {pricing.discountPercent > 0 && (
                        <span className="px-2.5 py-0.5 rounded-full bg-[#E11D5A] text-white text-xs font-bold">
                          {pricing.discountPercent}% OFF
                        </span>
                      )}
                    </>
                  )}

                  {!available ? (
                    <span
                      data-testid="pdp-out-of-stock-badge"
                      className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-rose-50 text-[#E11D5A] text-xs font-semibold border border-rose-200"
                    >
                      Out of Stock
                    </span>
                  ) : lowStock ? (
                    <span
                      data-testid="pdp-low-stock-badge"
                      className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold tabular-nums"
                    >
                      Only {product.stockQuantity} left!
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E6F6F6] text-[#007F82] text-xs font-semibold">
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
                      In Stock
                    </span>
                  )}
                </div>
              </div>

              {product.description && (
                <p className="text-sm text-slate-600 leading-relaxed">
                  {product.description}
                </p>
              )}

              {/* Visual Color Swatches */}
              {product.colors.length > 0 && (
                <div className="space-y-2.5" data-testid="pdp-color-section">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Color:{" "}
                      <span className="normal-case text-[#132238] font-bold">
                        {selectedColor || "Select a color"}
                      </span>
                    </span>
                    {selectedColorOutOfStock && (
                      <span
                        data-testid="color-oos-label"
                        className="text-xs font-semibold text-[#E11D5A]"
                      >
                        Out of stock in {selectedColor}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {product.colors.map((color) => {
                      const active = selectedColor === color;
                      const outOfStock = isColorOutOfStock(
                        product.outOfStockColors,
                        color
                      );
                      const swatch = resolveColorSwatch(
                        color,
                        settings?.color_palette
                      );

                      if (!swatch) {
                        return (
                          <button
                            key={color}
                            type="button"
                            onClick={() => handleSelectColor(color)}
                            data-testid={`color-swatch-${color.toLowerCase().replace(/\s+/g, "-")}`}
                            aria-pressed={active}
                            aria-label={`${color}${outOfStock ? " (Out of stock)" : ""}`}
                            className={`relative h-9 px-3 rounded-full border text-xs font-semibold transition cursor-pointer ${
                              active
                                ? "bg-[#132238] text-white border-[#132238] ring-2 ring-[#009B9E]/40"
                                : "bg-white text-[#132238] border-[#CBD5E1] hover:border-[#009B9E]"
                            } ${outOfStock ? "opacity-45 line-through" : ""}`}
                          >
                            {color}
                          </button>
                        );
                      }

                      return (
                        <button
                          key={color}
                          type="button"
                          onClick={() => handleSelectColor(color)}
                          title={
                            outOfStock ? `${color} — Out of stock` : color
                          }
                          data-testid={`color-swatch-${color.toLowerCase().replace(/\s+/g, "-")}`}
                          aria-pressed={active}
                          aria-label={`${color}${outOfStock ? " (Out of stock)" : ""}`}
                          className={`relative w-9 h-9 rounded-full flex items-center justify-center transition cursor-pointer ${
                            active
                              ? "ring-2 ring-[#132238] ring-offset-2"
                              : "hover:scale-105"
                          } ${outOfStock ? "opacity-45" : ""}`}
                        >
                          <span
                            className={`w-full h-full rounded-full border ${
                              swatch.isLight
                                ? "border-slate-300"
                                : "border-black/15"
                            }`}
                            style={{ background: swatch.cssValue }}
                          />
                          {outOfStock && (
                            <span
                              aria-hidden="true"
                              className="absolute inset-0 flex items-center justify-center pointer-events-none"
                            >
                              <span className="block w-[115%] h-[2px] bg-[#E11D5A] -rotate-45 rounded-full shadow-xs" />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Option / Size Selector */}
              {product.sizes.length > 0 && (
                <div className="space-y-2" data-testid="pdp-size-section">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Select Size / Option
                      </span>
                      {selectedSize && (
                        <span className="text-xs font-semibold text-[#009B9E]">
                          ({selectedSize})
                        </span>
                      )}
                    </div>
                    {isFashion && (
                      <button
                        type="button"
                        data-testid="open-size-guide-btn"
                        onClick={() => setSizeGuideOpen(true)}
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#009B9E] hover:text-[#007F82] underline cursor-pointer"
                      >
                        <Ruler className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Size Guide</span>
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {product.sizes.map((size) => {
                      const active = selectedSize === size;
                      return (
                        <button
                          key={size}
                          type="button"
                          onClick={() => handleSelectSize(size)}
                          data-testid={`size-option-${size.toLowerCase().replace(/\s+/g, "-")}`}
                          aria-pressed={active}
                          className={`min-w-[44px] h-10 px-3.5 rounded-xl text-sm font-semibold border transition cursor-pointer ${
                            active
                              ? "bg-[#132238] text-white border-[#132238]"
                              : "bg-white text-[#132238] border-[#CBD5E1] hover:border-[#009B9E]"
                          }`}
                        >
                          {size}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Inline variant lock warning */}
              {variantError && (
                <p
                  role="alert"
                  data-testid="variant-error"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E11D5A] bg-rose-50 border border-rose-200 rounded-xl px-3 py-2 w-full"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{variantError}</span>
                </p>
              )}

              {/* Desktop inline actions */}
              <div className="hidden md:grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  data-testid="pdp-add-to-cart"
                  disabled={actionDisabled}
                  onClick={handleAddClick}
                  className="h-12 rounded-xl bg-[#132238] hover:bg-[#1C3150] disabled:opacity-50 text-white text-sm font-bold transition active:scale-[0.98] cursor-pointer disabled:cursor-not-allowed"
                >
                  {!available
                    ? "Out of Stock"
                    : selectedColorOutOfStock
                      ? "Unavailable"
                      : "Add to Cart"}
                </button>
                <button
                  type="button"
                  data-testid="pdp-buy-now"
                  disabled={actionDisabled}
                  onClick={handleBuyClick}
                  className="h-12 rounded-xl bg-[#009B9E] hover:bg-[#007F82] disabled:opacity-50 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer disabled:cursor-not-allowed"
                >
                  <WhatsAppIcon className="w-4 h-4" />
                  <span>Buy on WhatsApp</span>
                </button>
              </div>

              {/* Standalone Size Guide link if Fashion item has no sizes array */}
              {isFashion && product.sizes.length === 0 && (
                <div>
                  <button
                    type="button"
                    data-testid="open-size-guide-btn"
                    onClick={() => setSizeGuideOpen(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#009B9E] hover:text-[#007F82] underline cursor-pointer"
                  >
                    <Ruler className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>View Fashion Size Guide</span>
                  </button>
                </div>
              )}

              {/* Direct WhatsApp Enquiry button */}
              <a
                data-testid="pdp-whatsapp-enquire"
                href={enquiryUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full h-10 rounded-xl border border-[#009B9E]/40 bg-[#F2FAFA] hover:bg-[#E6F6F6] text-[#007F82] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition"
              >
                <WhatsAppIcon className="w-4 h-4" />
                <span>Order / Enquire on WhatsApp</span>
              </a>

              {/* Dynamic Specifications Grid */}
              {product.specs.length > 0 && (
                <div className="space-y-2.5 pt-1">
                  <h3 className="text-sm font-bold text-[#132238]">
                    Specifications
                  </h3>
                  <div className="grid grid-cols-2 gap-2.5">
                    {product.specs.map((spec) => (
                      <div
                        key={`${spec.label}-${spec.value}`}
                        className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5"
                      >
                        <dt className="text-[11px] font-medium text-slate-500 leading-tight">
                          {spec.label}
                        </dt>
                        <dd className="text-xs sm:text-[13px] font-semibold text-[#132238] mt-1 leading-snug break-words">
                          {spec.value}
                        </dd>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Related Products ("You May Also Like") */}
          {relatedProducts.length > 0 && onSelectProduct && (
            <section
              aria-label="You May Also Like"
              data-testid="related-products-section"
              className="border-t border-[#E2E8F0] px-4 sm:px-6 pt-5 pb-28 md:pb-8 space-y-3 bg-[#F8FAFC]"
            >
              <h3 className="text-sm sm:text-base font-bold text-[#132238]">
                You May Also Like
              </h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
                {relatedProducts.map((rel) => (
                  <ProductCard
                    key={getNormalizedProductId(rel)}
                    product={rel}
                    events={events}
                    now={now}
                    onOpen={handleOpenRelatedProduct}
                    onQuickAdd={(p) => onAddToCart(p)}
                  />
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Sticky Mobile Bottom Action Bar */}
        <div className="md:hidden shrink-0 px-4 py-3 pb-safe bg-white border-t border-[#E2E8F0] grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={actionDisabled}
            onClick={handleAddClick}
            className="h-12 rounded-xl bg-[#132238] hover:bg-[#1C3150] disabled:bg-slate-200 disabled:text-slate-400 text-white text-sm font-bold transition active:scale-[0.98] cursor-pointer disabled:cursor-not-allowed"
          >
            {!available ? "Out of Stock" : "Add to Cart"}
          </button>
          <button
            type="button"
            disabled={actionDisabled}
            onClick={handleBuyClick}
            className="h-12 rounded-xl bg-[#009B9E] hover:bg-[#007F82] disabled:bg-slate-200 disabled:text-slate-400 text-white text-sm font-bold inline-flex items-center justify-center gap-1.5 transition active:scale-[0.98] cursor-pointer disabled:cursor-not-allowed"
          >
            <WhatsAppIcon className="w-4 h-4" />
            <span>Buy on WhatsApp</span>
          </button>
        </div>
      </div>

      <SizeGuideModal
        open={sizeGuideOpen}
        defaultSection={product.fashionSection}
        onClose={() => setSizeGuideOpen(false)}
      />
    </div>
  );
}
