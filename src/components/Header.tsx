import { useEffect, useState } from "react";
import { Heart, ShoppingCart, User } from "lucide-react";
import type { User as FirebaseUser } from "firebase/auth";
import type { AppView } from "../types";
import { getUserInitials } from "../utils/authUtils";
import { ZoodiLogo } from "./ZoodiLogo";

interface HeaderProps {
  activeView: AppView;
  cartCount: number;
  favoriteCount: number;
  user: FirebaseUser | null;
  onNavigate: (view: AppView) => void;
  onOpenWishlist: () => void;
  onLogoClick?: () => void;
}

export function Header({
  activeView,
  cartCount,
  favoriteCount,
  user,
  onNavigate,
  onOpenWishlist,
  onLogoClick,
}: HeaderProps) {
  const [photoFailed, setPhotoFailed] = useState(false);

  useEffect(() => {
    setPhotoFailed(false);
  }, [user?.uid, user?.photoURL]);

  const initials = user ? getUserInitials(user.displayName, user.email) : "";
  const showPhoto = Boolean(user?.photoURL && !photoFailed);

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-[#E2E8F0]">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center gap-3 sm:gap-5">
        {/* Left: Official Horizontal ZOODI Collection Logo */}
        <button
          type="button"
          onClick={() => (onLogoClick ? onLogoClick() : onNavigate("home"))}
          aria-label="ZOODI Collection Home"
          className="flex items-center justify-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009B9E] rounded-lg py-1 cursor-pointer shrink-0"
        >
          <ZoodiLogo className="h-7 sm:h-9" />
        </button>

        {/* Desktop primary navigation beside logo */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 ml-2"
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

        {/* Far Right Actions: 1. Wishlist (Heart) → 2. Cart → 3. Dynamic Account Avatar Circle */}
        <div className="ml-auto flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {/* 1. Wishlist (Heart icon) */}
          <button
            type="button"
            onClick={onOpenWishlist}
            aria-label={`Open wishlist with ${favoriteCount} saved items`}
            data-testid="header-wishlist-btn"
            className="relative w-9 h-9 sm:w-10 sm:h-10 p-0 aspect-square shrink-0 rounded-full flex items-center justify-center text-[#132238] hover:bg-slate-100 active:scale-95 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009B9E]"
          >
            <Heart className="w-[19px] h-[19px]" aria-hidden="true" />
            {favoriteCount > 0 && (
              <span
                data-testid="header-wishlist-badge"
                className="absolute top-0.5 right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#E11D5A] text-white text-[10px] font-bold flex items-center justify-center tabular-nums leading-none shadow-xs"
              >
                {favoriteCount}
              </span>
            )}
          </button>

          {/* 2. Cart (Shopping Cart icon) */}
          <button
            type="button"
            onClick={() => onNavigate("cart")}
            aria-label={`Open shopping cart with ${cartCount} items`}
            className="relative w-9 h-9 sm:w-10 sm:h-10 p-0 aspect-square shrink-0 rounded-full flex items-center justify-center text-[#132238] hover:bg-slate-100 active:scale-95 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009B9E]"
          >
            <ShoppingCart className="w-[19px] h-[19px]" aria-hidden="true" />
            {cartCount > 0 && (
              <span
                data-testid="header-cart-badge"
                className="absolute top-0.5 right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#E11D5A] text-white text-[10px] font-bold flex items-center justify-center tabular-nums leading-none shadow-xs"
              >
                {cartCount}
              </span>
            )}
          </button>

          {/* 3. Account Avatar Circle (perfect 1:1 circle, always far right) */}
          <button
            type="button"
            onClick={() => onNavigate("profile")}
            aria-label={user ? "Open my profile" : "Sign in to your account"}
            data-testid="header-account-btn"
            className={`w-9 h-9 sm:w-10 sm:h-10 p-0 aspect-square shrink-0 rounded-full flex items-center justify-center border border-teal-300 bg-teal-50/70 transition active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009B9E] ${
              activeView === "profile" ? "ring-2 ring-[#009B9E]/40" : "hover:border-teal-400"
            }`}
          >
            {user ? (
              <span
                data-testid="header-avatar-inner"
                className="w-7 h-7 sm:w-8 sm:h-8 aspect-square rounded-full bg-slate-900 text-white flex items-center justify-center overflow-hidden"
              >
                {showPhoto ? (
                  <img
                    src={user.photoURL!}
                    alt={user.displayName || user.email || "Account avatar"}
                    referrerPolicy="no-referrer"
                    onError={() => setPhotoFailed(true)}
                    className="w-full h-full object-cover rounded-full"
                  />
                ) : initials ? (
                  <span className="text-[11px] font-semibold leading-none tracking-normal select-none">
                    {initials}
                  </span>
                ) : (
                  <User className="w-3.5 h-3.5" aria-hidden="true" />
                )}
              </span>
            ) : (
              <User className="w-4 h-4 text-[#132238]" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
