import {
  ChevronRight,
  Footprints,
  Headphones,
  Heart,
  Home,
  LayoutGrid,
  Shirt,
  Sparkles,
  User,
  Watch,
  X,
} from "lucide-react";
import { CATEGORIES, CONFIG } from "../config";
import type { AppView } from "../types";

interface CategoryDrawerProps {
  open: boolean;
  selectedCategory: string;
  favoriteCount: number;
  onClose: () => void;
  onSelectCategory: (category: string) => void;
  onNavigate: (view: AppView) => void;
}

const CATEGORY_ICONS: Record<string, typeof LayoutGrid> = {
  All: LayoutGrid,
  Fashion: Shirt,
  Perfume: Sparkles,
  Footwear: Footprints,
  Accessories: Watch,
  Electronics: Headphones,
  "Home & Living": Home,
};

export function CategoryDrawer({
  open,
  selectedCategory,
  favoriteCount,
  onClose,
  onSelectCategory,
  onNavigate,
}: CategoryDrawerProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex">
      <div
        className="fixed inset-0 bg-[#132238]/40 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Store navigation menu"
        className="relative z-10 w-[300px] max-w-[85vw] bg-white h-full shadow-2xl flex flex-col"
      >
        <div className="flex items-center justify-between px-5 h-16 border-b border-[#E2E8F0]">
          <img
            src={CONFIG.LOGO_URL}
            alt="ZOODI Collection"
            className="h-10 w-auto object-contain mix-blend-multiply"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="w-9 h-9 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-[#132238] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-5 space-y-6">
          <div>
            <p className="px-2 text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
              Shop Categories
            </p>
            <div className="space-y-1">
              {CATEGORIES.map((category) => {
                const Icon = CATEGORY_ICONS[category] ?? LayoutGrid;
                const active = selectedCategory === category;
                return (
                  <button
                    key={category}
                    type="button"
                    onClick={() => {
                      onSelectCategory(category);
                      onNavigate("home");
                      onClose();
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${
                      active
                        ? "bg-[#E6F6F6] text-[#007F82] font-semibold"
                        : "text-[#132238] hover:bg-slate-50"
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="w-4 h-4" />
                      <span>{category}</span>
                    </span>
                    <ChevronRight className="w-4 h-4 opacity-50" />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-[#E2E8F0] pt-4 space-y-1">
            <button
              type="button"
              onClick={() => {
                onNavigate("profile");
                onClose();
              }}
              className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold text-[#132238] hover:bg-slate-100 cursor-pointer"
            >
              <span className="flex items-center gap-3">
                <User className="w-4 h-4 text-[#009B9E]" />
                <span>My Profile &amp; Orders</span>
              </span>
              <ChevronRight className="w-4 h-4 opacity-50" />
            </button>

            <button
              type="button"
              onClick={() => {
                onNavigate("profile");
                onClose();
              }}
              className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              <span className="flex items-center gap-3">
                <Heart className="w-4 h-4 text-[#E11D5A]" />
                <span>Saved Favorites</span>
              </span>
              <span className="text-xs font-semibold tabular-nums text-[#132238]">
                {favoriteCount}
              </span>
            </button>
          </div>
        </div>

        <div className="px-5 py-4 border-t border-[#E2E8F0] text-xs text-slate-500">
          Direct WhatsApp orders &bull; Fast pan-India shipping
        </div>
      </aside>
    </div>
  );
}
