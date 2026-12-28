import { useState } from "react";
import {
  Footprints,
  Headphones,
  Home,
  LayoutGrid,
  Shirt,
  Sparkles,
  Tag,
  Watch,
} from "lucide-react";
import { CATEGORIES } from "../config";
import type { StorefrontSettings } from "../types";
import { SPECIAL_OFFERS_CATEGORY } from "../utils/offersUtils";
import { getCategoryImageUrl } from "../utils/settingsUtils";

const CATEGORY_ICONS: Record<string, typeof LayoutGrid> = {
  All: LayoutGrid,
  [SPECIAL_OFFERS_CATEGORY]: Tag,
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
  showSpecialOffers?: boolean;
  offerCount?: number;
  onSelectCategory: (category: string) => void;
}

export function CategoryBar({
  selectedCategory,
  settings,
  showSpecialOffers = false,
  offerCount = 0,
  onSelectCategory,
}: CategoryBarProps) {
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});

  const displayCategories: string[] = showSpecialOffers
    ? [CATEGORIES[0], SPECIAL_OFFERS_CATEGORY, ...CATEGORIES.slice(1)]
    : [...CATEGORIES];

  return (
    <div
      role="tablist"
      aria-label="Product categories"
      data-testid="category-circle-bar"
      className="flex items-start gap-3.5 sm:gap-5 overflow-x-auto no-scrollbar py-1.5 px-1"
    >
      {displayCategories.map((category) => {
        const isOffers = category === SPECIAL_OFFERS_CATEGORY;
        const Icon = CATEGORY_ICONS[category] ?? LayoutGrid;
        const active = selectedCategory === category;
        const imgUrl = isOffers ? "" : getCategoryImageUrl(settings, category);
        const showImage = Boolean(imgUrl && !failedUrls[imgUrl]);

        return (
          <button
            key={category}
            role="tab"
            type="button"
            data-testid={isOffers ? "category-tab-special-offers" : undefined}
            aria-selected={active}
            onClick={() => onSelectCategory(category)}
            className="group flex flex-col items-center gap-2 shrink-0 w-[76px] md:w-[92px] cursor-pointer focus-visible:outline-none"
          >
            <span
              className={`relative w-16 h-16 md:w-20 md:h-20 rounded-full overflow-hidden flex items-center justify-center transition duration-200 ${
                isOffers
                  ? active
                    ? "ring-2 ring-[#E11D5A] ring-offset-2 ring-offset-[#F8FAFC] bg-gradient-to-br from-[#E11D5A] to-[#F96B3A] text-white"
                    : "border border-rose-200 bg-gradient-to-br from-rose-50 to-amber-50 group-hover:border-[#E11D5A]"
                  : active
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
                    isOffers
                      ? active
                        ? "text-white"
                        : "text-[#E11D5A]"
                      : active
                        ? "text-[#009B9E]"
                        : "text-slate-500 group-hover:text-[#009B9E]"
                  }`}
                  aria-hidden="true"
                />
              )}
              {isOffers && offerCount > 0 && (
                <span className="sr-only"> ({offerCount} deals)</span>
              )}
            </span>

            <span
              className={`text-[11px] sm:text-xs text-center leading-tight whitespace-normal break-words transition-colors ${
                isOffers
                  ? active
                    ? "font-bold text-[#E11D5A]"
                    : "font-bold text-[#E11D5A] group-hover:text-[#BE123C]"
                  : active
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
