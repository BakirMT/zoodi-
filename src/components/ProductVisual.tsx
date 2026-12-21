import { useState } from "react";
import type { Product } from "../types";

const STUDIO_PHOTOS: Record<string, string> = {
  tshirt: "/src/assets/images/product_black_tshirt_1797786478857.jpg",
  joggers: "/src/assets/images/product_olive_joggers_1797786479436.jpg",
  perfume: "/src/assets/images/product_woody_perfume_1797786479880.jpg",
  footwear: "/src/assets/images/product_running_sneakers_1797786483236.jpg",
  accessories: "/src/assets/images/product_leather_wallet_1797786483352.jpg",
};

export function resolveFallbackPhoto(product: Product): string | null {
  const cat = product.category.toLowerCase();
  const text = `${product.id} ${product.name} ${product.description}`.toLowerCase();

  if (cat === "fashion") {
    if (text.includes("jogger") || text.includes("chino") || text.includes("pant")) {
      return STUDIO_PHOTOS.joggers;
    }
    return STUDIO_PHOTOS.tshirt;
  }
  if (cat === "perfume") return STUDIO_PHOTOS.perfume;
  if (cat === "footwear") return STUDIO_PHOTOS.footwear;
  if (cat === "accessories") return STUDIO_PHOTOS.accessories;
  return null;
}

interface ProductVisualProps {
  product: Product;
  imageUrl?: string;
  alt?: string;
  className?: string;
}

function SecondaryStudioArtwork({ product }: { product: Product }) {
  const cat = product.category.toLowerCase();

  if (cat === "electronics") {
    return (
      <div className="relative w-full h-full flex items-center justify-center bg-gradient-to-br from-[#EAF3F5] via-[#F1F5F9] to-[#DCE8EE]">
        <svg viewBox="0 0 180 180" className="w-[74%] h-[74%] drop-shadow-md" aria-hidden="true">
          <defs>
            <linearGradient id="caseGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#243B5C" />
              <stop offset="100%" stopColor="#132238" />
            </linearGradient>
          </defs>
          <ellipse cx="90" cy="144" rx="48" ry="8" fill="#132238" opacity="0.16" />
          <rect x="44" y="56" width="92" height="80" rx="26" fill="url(#caseGrad)" />
          <rect x="44" y="88" width="92" height="2" fill="#009B9E" opacity="0.65" />
          <circle cx="90" cy="108" r="3" fill="#00D4D8" />
          <circle cx="68" cy="54" r="14" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
          <rect x="64" y="54" width="8" height="22" rx="4" fill="#E2E8F0" />
          <circle cx="112" cy="54" r="14" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
          <rect x="108" y="54" width="8" height="22" rx="4" fill="#E2E8F0" />
        </svg>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full flex items-center justify-center bg-gradient-to-br from-[#F7F5F0] via-[#EFECE5] to-[#E2DCD0]">
      <svg viewBox="0 0 180 180" className="w-[74%] h-[74%] drop-shadow-md" aria-hidden="true">
        <ellipse cx="90" cy="148" rx="38" ry="7" fill="#5A5347" opacity="0.16" />
        <line x1="88" y1="74" x2="64" y2="20" stroke="#9B7A54" strokeWidth="3" strokeLinecap="round" />
        <line x1="90" y1="74" x2="86" y2="16" stroke="#B6936B" strokeWidth="2.8" strokeLinecap="round" />
        <line x1="92" y1="74" x2="108" y2="22" stroke="#8C6D49" strokeWidth="3" strokeLinecap="round" />
        <line x1="94" y1="74" x2="122" y2="34" stroke="#B6936B" strokeWidth="2.5" strokeLinecap="round" />
        <path
          d="M68 74h44l8 64a10 10 0 0 1-10 10H70a10 10 0 0 1-10-10l8-64Z"
          fill="#FAF8F4"
          stroke="#DFD8CB"
          strokeWidth="2"
        />
        <rect x="74" y="64" width="32" height="12" rx="4" fill="#E7E0D3" />
        <text x="90" y="114" textAnchor="middle" fill="#132238" fontSize="8" fontWeight="700" letterSpacing="1.8" opacity="0.72">
          ZOODI
        </text>
      </svg>
    </div>
  );
}

export function ProductVisual({
  product,
  imageUrl,
  alt,
  className = "",
}: ProductVisualProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const sheetSrc = imageUrl ?? product.images[0] ?? "";
  const fallbackSrc = resolveFallbackPhoto(product) ?? "";

  const activeSrc =
    sheetSrc && failedUrl !== sheetSrc
      ? sheetSrc
      : fallbackSrc && failedUrl !== fallbackSrc
        ? fallbackSrc
        : "";

  return (
    <div className={`relative overflow-hidden bg-[#F1F5F9] ${className}`}>
      {activeSrc ? (
        <img
          src={activeSrc}
          alt={alt || product.name}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFailedUrl(activeSrc)}
          className="w-full h-full object-cover transition-transform duration-300"
        />
      ) : (
        <SecondaryStudioArtwork product={product} />
      )}
    </div>
  );
}
