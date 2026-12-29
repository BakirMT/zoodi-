import { useState } from "react";
import { ImageOff } from "lucide-react";
import type { Product } from "../types";

interface ProductVisualProps {
  product: Product;
  imageUrl?: string;
  alt?: string;
  className?: string;
  compact?: boolean;
}

export function ProductVisual({
  product,
  imageUrl,
  alt,
  className = "",
  compact = false,
}: ProductVisualProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const sheetSrc = (imageUrl?.trim() || product.images[0] || "").trim();
  const activeSrc = sheetSrc && failedUrl !== sheetSrc ? sheetSrc : "";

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
        <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 px-2 text-slate-400 bg-slate-100">
          <ImageOff
            className={compact ? "w-4 h-4 stroke-[1.75]" : "w-5 h-5 stroke-[1.75]"}
            aria-hidden="true"
          />
          {!compact && (
            <span className="text-[10px] font-semibold tracking-wide text-slate-500 tabular-nums truncate max-w-full">
              {product.id}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
