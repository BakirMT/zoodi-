import { useState } from "react";
import {
  Footprints,
  Headphones,
  Home,
  LayoutGrid,
  Shirt,
  Sparkles,
  Watch,
} from "lucide-react";
import { CATEGORIES } from "../config";
import type { StorefrontSettings } from "../types";
import { getCategoryImageUrl } from "../utils/settingsUtils";

const CATEGORY_ICONS: Record<string, typeof LayoutGrid> = {
  All: LayoutGrid,
  Fashion: Shirt,
  Perfume: Sparkles,
  Footwear: Footprints,
  Accessories: Watch,
  Electronics: Headphones,
  "Home & Living": Home,
};

interface CategoryBarProps {
  selectedCategory: string;
  settings: StorefrontSettings;
  onSelectCategory: (category: string) => void;
}

export function CategoryBar({
  selectedCategory,
  settings,
  onSelectCategory,
}: CategoryBarProps) {
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});

  return (
    <div
      role="tablist"
      aria-label="Product categories"
      data-testid="category-circle-bar"
      className="flex items-start gap-3.5 sm:gap-5 overflow-x-auto no-scrollbar py-1.5 px-1"
    >
      {CATEGORIES.map((category) => {
        const Icon = CATEGORY_ICONS[category] ?? LayoutGrid;
        const active = selectedCategory === category;
        const imgUrl = getCategoryImageUrl(settings, category);
        const showImage = Boolean(imgUrl && !failedUrls[imgUrl]);

        return (
          <button
            key={category}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onSelectCategory(category)}
            className="group flex flex-col items-center gap-2 shrink-0 w-[76px] md:w-[92px] cursor-pointer focus-visible:outline-none"
          >
            <span
              className={`relative w-16 h-16 md:w-20 md:h-20 rounded-full overflow-hidden flex items-center justify-center transition duration-200 ${
                active
                  ? "ring-2 ring-teal-600 ring-offset-2 ring-offset-[#F8FAFC] bg-[#E6F6F6]"
                  : "border border-[#E2E8F0] bg-white group-hover:border-[#009B9E]"
              }`}
            >
              {showImage ? (
                <img
                  src={imgUrl}
                  alt={category}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  onError={() =>
                    setFailedUrls((prev) => ({ ...prev, [imgUrl]: true }))
                  }
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              ) : (
                <Icon
                  className={`w-6 h-6 md:w-7 md:h-7 transition-colors ${
                    active
                      ? "text-[#009B9E]"
                      : "text-slate-500 group-hover:text-[#009B9E]"
                  }`}
                  aria-hidden="true"
                />
              )}
            </span>

            <span
              className={`text-[11px] sm:text-xs text-center leading-tight whitespace-normal break-words transition-colors ${
                active
                  ? "font-bold text-[#009B9E]"
                  : "font-medium text-slate-700 group-hover:text-[#132238]"
              }`}
            >
              {category}
            </span>
          </button>
        );
      })}
    </div>
  );
}
