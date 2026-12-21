import { Menu, ShoppingCart, User } from "lucide-react";
import type { User as FirebaseUser } from "firebase/auth";
import { CONFIG } from "../config";
import type { AppView } from "../types";
import { getUserInitials } from "../utils/authUtils";

interface HeaderProps {
  activeView: AppView;
  cartCount: number;
  user: FirebaseUser | null;
  onOpenMenu: () => void;
  onNavigate: (view: AppView) => void;
}

export function Header({
  activeView,
  cartCount,
  user,
  onOpenMenu,
  onNavigate,
}: HeaderProps) {
  const initials = user ? getUserInitials(user.displayName, user.email) : "";

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E2E8F0]">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2">
        {/* Left: Hamburger + Desktop nav */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMenu}
            aria-label="Open navigation menu"
            className="w-10 h-10 rounded-full flex items-center justify-center text-[#132238] hover:bg-slate-100 active:scale-95 transition shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009B9E]"
          >
            <Menu className="w-5 h-5" />
          </button>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            <button
              type="button"
              onClick={() => onNavigate("home")}
              className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors cursor-pointer ${
                activeView === "home"
                  ? "text-[#009B9E] border-b-2 border-[#009B9E] font-semibold"
                  : "hover:text-[#132238]"
              }`}
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => onNavigate("categories")}
              className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors cursor-pointer ${
                activeView === "categories"
                  ? "text-[#009B9E] border-b-2 border-[#009B9E] font-semibold"
                  : "hover:text-[#132238]"
              }`}
            >
              Categories
            </button>
          </nav>
        </div>

        {/* Center: Official ZOODI Collection Logo */}
        <button
          type="button"
          onClick={() => onNavigate("home")}
          aria-label="ZOODI Collection Home"
          className="absolute left-1/2 -translate-x-1/2 flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009B9E] rounded-lg px-2 py-1 cursor-pointer"
        >
          <img
            src={CONFIG.LOGO_URL}
            alt="ZOODI Collection"
            className="h-12 w-auto object-contain select-none mix-blend-multiply"
          />
        </button>

        {/* Right: Customer Account + Cart badge (no public Admin button) */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate("profile")}
            aria-label={user ? "Open my profile" : "Sign in to your account"}
            className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full border text-xs font-semibold transition active:scale-95 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009B9E] ${
              activeView === "profile"
                ? "bg-[#132238] text-white border-[#132238]"
                : user
                  ? "bg-[#E6F6F6] text-[#007F82] border-[#009B9E]/40 hover:border-[#009B9E]"
                  : "bg-white text-[#132238] border-[#CBD5E1] hover:border-[#132238]"
            }`}
          >
            {user ? (
              <>
                <span className="w-5 h-5 rounded-full bg-[#132238] text-white text-[10px] font-bold flex items-center justify-center">
                  {initials}
                </span>
                <span className="hidden sm:inline">Profile</span>
              </>
            ) : (
              <>
                <User className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sign In</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => onNavigate("cart")}
            aria-label={`Open shopping cart with ${cartCount} items`}
            className="relative w-10 h-10 rounded-full flex items-center justify-center text-[#132238] hover:bg-slate-100 active:scale-95 transition shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009B9E]"
          >
            <ShoppingCart className="w-5 h-5" />
            {cartCount > 0 && (
              <span
                data-testid="header-cart-badge"
                className="absolute top-0.5 right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#E11D5A] text-white text-[10px] font-bold flex items-center justify-center tabular-nums shadow-sm"
              >
                {cartCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
