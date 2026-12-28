import { Check, Clock, Plus, Sparkles } from "lucide-react";
import type { EventOffer, Product } from "../types";
import {
  getEventCountdown,
  isLowStock,
  resolveProductPricing,
} from "../utils/offersUtils";
import { formatINR } from "../utils/productUtils";
import { ProductVisual } from "./ProductVisual";

interface ProductCardProps {
  product: Product;
  events?: EventOffer[];
  now?: number;
  onOpen: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
}

export function ProductCard({
  product,
  events = [],
  now,
  onOpen,
  onQuickAdd,
}: ProductCardProps) {
  const pricing = resolveProductPricing(product, events, now);
  const hasDiscount =
    pricing.originalPrice !== null &&
    pricing.sellingPrice !== null &&
    pricing.sellingPrice < pricing.originalPrice;
  const countdown = pricing.activeEvent?.endDate
    ? getEventCountdown(pricing.activeEvent.endDate, now)
    : null;
  const lowStock = isLowStock(product);

  return (
    <article className="group bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden flex flex-col transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
      {/* Image area with Product ID & Event badge */}
      <button
        type="button"
        onClick={() => onOpen(product)}
        aria-label={`View details for ${product.name}`}
        className="relative w-full aspect-[4/4.2] text-left overflow-hidden cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#009B9E]"
      >
        <ProductVisual
          product={product}
          alt={product.name}
          className="w-full h-full group-hover:scale-[1.03] transition-transform duration-300"
        />
        <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-white/95 backdrop-blur-sm border border-[#E2E8F0] text-[10px] font-semibold text-[#132238] tracking-wide tabular-nums shadow-xs">
          {product.id}
        </span>

        {!product.inStock ? (
          <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md bg-[#E11D5A] text-white text-[10px] font-bold shadow-xs">
            Out of Stock
          </span>
        ) : pricing.isEventOffer && pricing.activeEvent ? (
          <span
            data-testid="card-event-badge"
            className="absolute top-2.5 right-2.5 max-w-[62%] truncate inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E11D5A] text-white text-[10px] font-bold shadow-xs"
          >
            <Sparkles className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {pricing.activeEvent.badge || pricing.activeEvent.title}
            </span>
          </span>
        ) : null}

        {countdown && !countdown.expired && (
          <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#132238]/85 backdrop-blur-xs text-amber-300 text-[10px] font-bold tabular-nums shadow-xs">
            <Clock className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
            {countdown.label}
          </span>
        )}
      </button>

      {/* Card body */}
      <div className="p-3 sm:p-3.5 flex flex-col flex-1 gap-2">
        <button
          type="button"
          onClick={() => onOpen(product)}
          className="text-left cursor-pointer focus-visible:outline-none"
        >
          <h3 className="text-[13px] sm:text-sm font-semibold text-[#132238] leading-snug line-clamp-2 min-h-[2.45em] group-hover:text-[#009B9E] transition-colors">
            {product.name}
          </h3>
        </button>

        {/* Price row */}
        {pricing.sellingPrice !== null && pricing.sellingPrice > 0 && (
          <div className="flex items-baseline flex-wrap gap-x-1.5 gap-y-0.5 tabular-nums">
            <span className="text-sm sm:text-base font-bold text-[#132238]">
              {formatINR(pricing.sellingPrice)}
            </span>
            {hasDiscount && (
              <span className="text-[11px] sm:text-xs text-slate-400 line-through">
                {formatINR(pricing.originalPrice)}
              </span>
            )}
            {pricing.discountPercent > 0 && (
              <span className="text-[10px] sm:text-[11px] font-bold text-[#E11D5A]">
                {pricing.discountPercent}% OFF
              </span>
            )}
          </div>
        )}

        {/* Bottom stock + quick add row */}
        <div className="mt-auto pt-1 flex items-center justify-between gap-2">
          {!product.inStock ? (
            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-rose-50 text-[#E11D5A] text-[10px] sm:text-[11px] font-semibold whitespace-nowrap">
              Out of Stock
            </span>
          ) : lowStock ? (
            <span
              data-testid="card-low-stock"
              className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-[10px] sm:text-[11px] font-bold whitespace-nowrap tabular-nums"
            >
              Only {product.stockQuantity} left!
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E6F6F6] text-[#007F82] text-[10px] sm:text-[11px] font-semibold whitespace-nowrap">
              <Check className="w-3 h-3 stroke-[2.5]" aria-hidden="true" />
              In Stock
            </span>
          )}

          <button
            type="button"
            onClick={() => onQuickAdd(product)}
            disabled={!product.inStock}
            aria-label={`Quick add ${product.name} to cart`}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#132238] hover:bg-[#009B9E] disabled:bg-slate-200 disabled:text-slate-400 text-white flex items-center justify-center shadow-sm active:scale-90 transition cursor-pointer disabled:cursor-not-allowed shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009B9E] focus-visible:ring-offset-1"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
          </button>
        </div>
      </div>
    </article>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden flex flex-col animate-pulse">
      <div className="w-full aspect-[4/4.2] bg-slate-200/70" />
      <div className="p-3 sm:p-3.5 space-y-2.5">
        <div className="h-3.5 bg-slate-200/80 rounded w-4/5" />
        <div className="h-3.5 bg-slate-200/70 rounded w-1/2" />
        <div className="h-4 bg-slate-200/80 rounded w-2/3" />
        <div className="flex items-center justify-between pt-1">
          <div className="h-5 w-16 bg-slate-200/70 rounded-md" />
          <div className="w-8 h-8 rounded-full bg-slate-200/80" />
        </div>
      </div>
    </div>
  );
}
