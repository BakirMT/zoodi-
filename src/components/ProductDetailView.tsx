import { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Heart,
  Share2,
} from "lucide-react";
import type { Product } from "../types";
import { formatINR } from "../utils/productUtils";
import { ProductVisual } from "./ProductVisual";
import { WhatsAppIcon } from "./WhatsAppIcon";

interface ProductDetailViewProps {
  product: Product;
  isFavorite: boolean;
  onClose: () => void;
  onToggleFavorite: (productId: string) => void;
  onAddToCart: (product: Product, selectedOption?: string) => void;
  onBuyNow: (product: Product, selectedOption?: string) => void;
  onShare: (product: Product) => void;
}

export function ProductDetailView({
  product,
  isFavorite,
  onClose,
  onToggleFavorite,
  onAddToCart,
  onBuyNow,
  onShare,
}: ProductDetailViewProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | undefined>(
    product.sizes[0]
  );
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    setActiveIndex(0);
    setSelectedOption(product.sizes[0]);
  }, [product]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const galleryItems = product.images.length > 0 ? product.images : [""];
  const hasMultiple = galleryItems.length > 1;
  const hasDiscount =
    product.price !== null &&
    product.effectivePrice !== null &&
    product.effectivePrice < product.price;

  const goPrev = () => {
    setActiveIndex((prev) =>
      prev === 0 ? galleryItems.length - 1 : prev - 1
    );
  };

  const goNext = () => {
    setActiveIndex((prev) =>
      prev === galleryItems.length - 1 ? 0 : prev + 1
    );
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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${product.name} product details`}
      className="fixed inset-0 z-50 bg-white md:bg-[#132238]/55 md:backdrop-blur-xs flex flex-col md:items-center md:justify-center md:p-6 overflow-hidden"
    >
      {/* Backdrop click closes on desktop */}
      <div
        className="hidden md:block fixed inset-0"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full h-full md:h-auto md:max-h-[90vh] md:max-w-5xl bg-white md:rounded-3xl md:shadow-2xl flex flex-col overflow-hidden">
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
        <div className="flex-1 overflow-y-auto">
          <div className="grid grid-cols-1 md:grid-cols-12 md:gap-8">
            {/* Image Gallery Column */}
            <div className="md:col-span-6 bg-[#F4F6F8] md:bg-transparent md:p-6 md:pr-0">
              <div
                onTouchStart={handleTouchStart}
                onTouchEnd={handleTouchEnd}
                className="relative aspect-square w-full bg-[#F1F5F9] md:rounded-2xl overflow-hidden"
              >
                <ProductVisual
                  product={product}
                  imageUrl={galleryItems[activeIndex]}
                  alt={`${product.name} view ${activeIndex + 1}`}
                  className="w-full h-full"
                />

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
                          idx === activeIndex ? "w-5 bg-white" : "w-1.5 bg-white/50"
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
                      key={`${imgUrl}-${idx}`}
                      type="button"
                      onClick={() => setActiveIndex(idx)}
                      aria-label={`Select thumbnail ${idx + 1}`}
                      className={`w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden border-2 shrink-0 transition cursor-pointer ${
                        idx === activeIndex
                          ? "border-[#132238] shadow-sm"
                          : "border-[#E2E8F0] opacity-70 hover:opacity-100"
                      }`}
                    >
                      <ProductVisual
                        product={product}
                        imageUrl={imgUrl}
                        alt={`${product.name} thumbnail ${idx + 1}`}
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

                {/* Price + discount + stock row */}
                <div className="flex items-center flex-wrap gap-2.5 pt-1 tabular-nums">
                  {product.effectivePrice !== null && product.effectivePrice > 0 && (
                    <>
                      <span className="text-2xl font-extrabold text-[#132238]">
                        {formatINR(product.effectivePrice)}
                      </span>
                      {hasDiscount && (
                        <span className="text-base text-slate-400 line-through">
                          {formatINR(product.price)}
                        </span>
                      )}
                      {product.discountPercent > 0 && (
                        <span className="px-2.5 py-0.5 rounded-full bg-[#E11D5A] text-white text-xs font-bold">
                          {product.discountPercent}% OFF
                        </span>
                      )}
                    </>
                  )}

                  {product.inStock ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E6F6F6] text-[#007F82] text-xs font-semibold">
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
                      In Stock
                    </span>
                  ) : (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-rose-50 text-[#E11D5A] text-xs font-semibold">
                      Out of Stock
                    </span>
                  )}
                </div>
              </div>

              {product.description && (
                <p className="text-sm text-slate-600 leading-relaxed">
                  {product.description}
                </p>
              )}

              {/* Option / Size Selector */}
              {product.sizes.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Select Option
                    </span>
                    {selectedOption && (
                      <span className="text-xs font-semibold text-[#009B9E]">
                        {selectedOption}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {product.sizes.map((size) => {
                      const active = selectedOption === size;
                      return (
                        <button
                          key={size}
                          type="button"
                          onClick={() => setSelectedOption(size)}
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

              {/* Desktop inline actions kept above Specifications so primary CTAs are always immediately visible */}
              <div className="hidden md:grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  disabled={!product.inStock}
                  onClick={() => onAddToCart(product, selectedOption)}
                  className="h-12 rounded-xl bg-[#132238] hover:bg-[#1C3150] disabled:opacity-50 text-white text-sm font-bold transition active:scale-[0.98] cursor-pointer disabled:cursor-not-allowed"
                >
                  Add to Cart
                </button>
                <button
                  type="button"
                  disabled={!product.inStock}
                  onClick={() => onBuyNow(product, selectedOption)}
                  className="h-12 rounded-xl bg-[#009B9E] hover:bg-[#007F82] disabled:opacity-50 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer disabled:cursor-not-allowed"
                >
                  <WhatsAppIcon className="w-4 h-4" />
                  <span>Buy on WhatsApp</span>
                </button>
              </div>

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
        </div>

        {/* Sticky Mobile Bottom Action Bar */}
        <div className="md:hidden shrink-0 px-4 py-3 pb-safe bg-white border-t border-[#E2E8F0] grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={!product.inStock}
            onClick={() => onAddToCart(product, selectedOption)}
            className="h-12 rounded-xl bg-[#132238] hover:bg-[#1C3150] disabled:bg-slate-200 disabled:text-slate-400 text-white text-sm font-bold transition active:scale-[0.98] cursor-pointer"
          >
            Add to Cart
          </button>
          <button
            type="button"
            disabled={!product.inStock}
            onClick={() => onBuyNow(product, selectedOption)}
            className="h-12 rounded-xl bg-[#009B9E] hover:bg-[#007F82] disabled:bg-slate-200 disabled:text-slate-400 text-white text-sm font-bold inline-flex items-center justify-center gap-1.5 transition active:scale-[0.98] cursor-pointer disabled:cursor-not-allowed"
          >
            <WhatsAppIcon className="w-4 h-4" />
            <span>Buy on WhatsApp</span>
          </button>
        </div>
      </div>
    </div>
  );
}
