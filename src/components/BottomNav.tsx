import { Home, LayoutGrid, Search, ShoppingCart, User } from "lucide-react";
import type { AppView } from "../types";

interface BottomNavProps {
  activeView: AppView;
  cartCount: number;
  onNavigate: (view: AppView) => void;
  onFocusSearch: () => void;
}

export function BottomNav({
  activeView,
  cartCount,
  onNavigate,
  onFocusSearch,
}: BottomNavProps) {
  const navBtnClass = (isActive: boolean) =>
    `flex flex-col items-center justify-center gap-0.5 h-full text-[11px] font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#009B9E] ${
      isActive ? "text-[#009B9E] font-semibold" : "text-slate-500 hover:text-[#132238]"
    }`;

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E2E8F0] pb-safe"
    >
      <div className="grid grid-cols-5 h-16">
        <button
          type="button"
          onClick={() => onNavigate("home")}
          className={navBtnClass(activeView === "home")}
        >
          <Home className="w-5 h-5" />
          <span>Home</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("categories")}
          className={navBtnClass(activeView === "categories")}
        >
          <LayoutGrid className="w-5 h-5" />
          <span>Categories</span>
        </button>

        <button
          type="button"
          onClick={onFocusSearch}
          className={navBtnClass(false)}
        >
          <Search className="w-5 h-5" />
          <span>Search</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("cart")}
          className={navBtnClass(activeView === "cart")}
        >
          <div className="relative">
            <ShoppingCart className="w-5 h-5" />
            {cartCount > 0 && (
              <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#E11D5A] text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                {cartCount}
              </span>
            )}
          </div>
          <span>Cart{cartCount > 0 ? ` (${cartCount})` : ""}</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("profile")}
          className={navBtnClass(activeView === "profile")}
        >
          <User className="w-5 h-5" />
          <span>Profile</span>
        </button>
      </div>
    </nav>
  );
}
