import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { onAuthStateChanged, type User as FirebaseUser } from "firebase/auth";
import {
  Award,
  Flame,
  Footprints,
  Headphones,
  Home,
  LayoutGrid,
  RefreshCw,
  Search,
  Shirt,
  Sparkles,
  Star,
  Watch,
  X,
} from "lucide-react";
import { CATEGORIES } from "./config";
import { auth } from "./firebase";
import { AdminDashboard } from "./components/AdminDashboard";
import { BottomNav } from "./components/BottomNav";
import { CartDrawer } from "./components/CartDrawer";
import { CategoryBar } from "./components/CategoryBar";
import { CheckoutModal } from "./components/CheckoutModal";
import { Header } from "./components/Header";
import { HeroBanner } from "./components/HeroBanner";
import { ProductCard, ProductCardSkeleton } from "./components/ProductCard";
import { ProductDetailView } from "./components/ProductDetailView";
import { ProfileView } from "./components/ProfileView";
import { Toast } from "./components/Toast";
import {
  fetchSettings,
  fetchStorefrontProducts,
  saveSettings,
} from "./services/api";
import type {
  AppView,
  CartItem,
  CustomerDetails,
  Product,
  StorefrontSettings,
  ToastMessage,
} from "./types";
import { buildProfileStorageKey, isAdminRoute } from "./utils/authUtils";
import {
  calculateCartTotals,
  filterProducts,
  filterPublishedProducts,
  getPopulatedHomepageSections,
  type HomepageSectionTag,
} from "./utils/productUtils";
import {
  DEFAULT_STOREFRONT_SETTINGS,
  normalizeStorefrontSettings,
} from "./utils/settingsUtils";

const CART_STORAGE_KEY = "zoodi_cart_v1";
const FAVORITES_STORAGE_KEY = "zoodi_favorites_v1";
const LOCAL_ORDERS_STORAGE_KEY = "zoodi_local_order_ids_v1";
const GUEST_PROFILE_KEY = "zoodi_profile_guest";
const SETTINGS_CACHE_KEY = "zoodi_settings_cache_v1";

const EMPTY_DETAILS: CustomerDetails = {
  name: "",
  phone: "",
  address: "",
  email: "",
};

const SECTION_ICONS: Record<
  HomepageSectionTag,
  { icon: typeof Flame; colorClass: string }
> = {
  Trending: { icon: Flame, colorClass: "text-[#F96B3A]" },
  "Best Selling": { icon: Award, colorClass: "text-[#D97706]" },
  "New Arrivals": { icon: Sparkles, colorClass: "text-[#009B9E]" },
  Featured: { icon: Star, colorClass: "text-[#132238]" },
};

const CATEGORY_ICONS: Record<string, typeof LayoutGrid> = {
  All: LayoutGrid,
  Fashion: Shirt,
  Perfume: Sparkles,
  Footwear: Footprints,
  Accessories: Watch,
  Electronics: Headphones,
  "Home & Living": Home,
};

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>(() =>
    isAdminRoute(window.location.pathname) ? "admin" : "home"
  );

  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Temporary localStorage cache/fallback only — always overwritten by live getSettings
  const [settings, setSettings] = useState<StorefrontSettings>(() => {
    const cached = loadJson<Record<string, unknown> | null>(
      SETTINGS_CACHE_KEY,
      null
    );
    return cached
      ? normalizeStorefrontSettings(cached)
      : DEFAULT_STOREFRONT_SETTINGS;
  });

  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [directBuyItem, setDirectBuyItem] = useState<CartItem | null>(null);

  const [cart, setCart] = useState<CartItem[]>(() =>
    loadJson<CartItem[]>(CART_STORAGE_KEY, [])
  );
  const [favorites, setFavorites] = useState<string[]>(() =>
    loadJson<string[]>(FAVORITES_STORAGE_KEY, [])
  );
  const [localOrderIds, setLocalOrderIds] = useState<string[]>(() =>
    loadJson<string[]>(LOCAL_ORDERS_STORAGE_KEY, [])
  );
  const [customerDetails, setCustomerDetails] = useState<CustomerDetails>(
    () => loadJson<CustomerDetails>(GUEST_PROFILE_KEY, EMPTY_DETAILS)
  );
  const [adminUnlocked, setAdminUnlocked] = useState(false);

  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const catalogSectionRef = useRef<HTMLDivElement | null>(null);
  const catalogRequestIdRef = useRef(0);
  const prevViewRef = useRef<AppView>(activeView);

  const showToast = useCallback((type: ToastMessage["type"], text: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ id: Date.now(), type, text });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3000);
  }, []);

  // Listen for Firebase auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      const profileKey = firebaseUser
        ? buildProfileStorageKey(firebaseUser.uid)
        : GUEST_PROFILE_KEY;
      const stored = loadJson<CustomerDetails>(profileKey, EMPTY_DETAILS);
      setCustomerDetails({
        name: stored.name || firebaseUser?.displayName || "",
        phone: stored.phone || "",
        address: stored.address || "",
        email: stored.email || firebaseUser?.email || "",
      });
    });
    return () => unsubscribe();
  }, []);

  // Sync secret /admin route with browser history
  useEffect(() => {
    const onPopState = () => {
      setActiveView(isAdminRoute(window.location.pathname) ? "admin" : "home");
      setSelectedProduct(null);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const loadCatalog = useCallback(async (options?: { silent?: boolean }) => {
    const silent = Boolean(options?.silent);
    const requestId = ++catalogRequestIdRef.current;
    if (!silent) {
      setLoading(true);
    }
    setLoadError(null);
    try {
      // Customer storefront fetches strictly WITHOUT mode=admin
      const list = await fetchStorefrontProducts();
      if (requestId !== catalogRequestIdRef.current) return;
      setProducts(list);
    } catch (err) {
      if (requestId !== catalogRequestIdRef.current) return;
      if (!silent) {
        setLoadError(
          err instanceof Error
            ? err.message
            : "Unable to load products right now."
        );
      }
    } finally {
      if (requestId === catalogRequestIdRef.current && !silent) {
        setLoading(false);
      }
    }
  }, []);

  const loadSettings = useCallback(async () => {
    try {
      const fresh = await fetchSettings();
      setSettings(fresh);
      try {
        localStorage.setItem(SETTINGS_CACHE_KEY, JSON.stringify(fresh));
      } catch {
        // Ignore storage quota errors
      }
    } catch {
      // Keep cached/default fallback if Sheet settings endpoint is temporarily unreachable
    }
  }, []);

  const handleSaveSettings = useCallback(
    async (updates: Partial<StorefrontSettings>) => {
      await saveSettings(updates);
      const next = normalizeStorefrontSettings({ ...settings, ...updates });
      setSettings(next);
      try {
        localStorage.setItem(SETTINGS_CACHE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      // Refresh from Sheet to confirm canonical shared persistence
      void loadSettings();
    },
    [settings, loadSettings]
  );

  // Always re-fetch fresh storefront data & settings when returning from /admin
  useEffect(() => {
    const wasAdmin = prevViewRef.current === "admin";
    prevViewRef.current = activeView;
    if (wasAdmin && activeView !== "admin") {
      void loadCatalog({ silent: true });
      void loadSettings();
    }
  }, [activeView, loadCatalog, loadSettings]);

  useEffect(() => {
    void loadCatalog();
    void loadSettings();
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, [loadCatalog, loadSettings]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favorites));
    } catch {
      // Ignore storage quota errors
    }
  }, [favorites]);

  useEffect(() => {
    try {
      localStorage.setItem(
        LOCAL_ORDERS_STORAGE_KEY,
        JSON.stringify(localOrderIds)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [localOrderIds]);

  const handleSaveCustomerDetails = useCallback(
    (details: CustomerDetails) => {
      setCustomerDetails(details);
      const profileKey = user
        ? buildProfileStorageKey(user.uid)
        : GUEST_PROFILE_KEY;
      try {
        localStorage.setItem(profileKey, JSON.stringify(details));
      } catch {
        // Ignore storage quota errors
      }
    },
    [user]
  );

  const handleOrderCreated = useCallback(
    (orderId: string, customer: CustomerDetails) => {
      setLocalOrderIds((prev) =>
        prev.includes(orderId) ? prev : [orderId, ...prev]
      );
      handleSaveCustomerDetails(customer);
    },
    [handleSaveCustomerDetails]
  );

  const cartTotals = useMemo(() => calculateCartTotals(cart), [cart]);

  const savedAddresses = useMemo(() => {
    const trimmed = customerDetails.address.trim();
    return user && trimmed ? [trimmed] : [];
  }, [user, customerDetails.address]);

  const publishedProducts = useMemo(
    () => filterPublishedProducts(products),
    [products]
  );

  const populatedHomepageSections = useMemo(
    () => getPopulatedHomepageSections(publishedProducts),
    [publishedProducts]
  );

  const isFilteringHome =
    selectedCategory !== "All" || searchQuery.trim().length > 0;

  const filteredProducts = useMemo(
    () => filterProducts(publishedProducts, selectedCategory, searchQuery),
    [publishedProducts, selectedCategory, searchQuery]
  );

  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = { All: publishedProducts.length };
    for (const p of publishedProducts) {
      map[p.category] = (map[p.category] || 0) + 1;
    }
    return map;
  }, [publishedProducts]);

  const handleAddToCart = useCallback(
    (product: Product, selectedOption?: string) => {
      const option = selectedOption ?? product.sizes[0];
      setCart((prev) => {
        const idx = prev.findIndex(
          (item) =>
            item.product.id === product.id && item.selectedOption === option
        );
        if (idx >= 0) {
          const updated = [...prev];
          updated[idx] = {
            ...updated[idx],
            quantity: updated[idx].quantity + 1,
          };
          return updated;
        }
        return [...prev, { product, quantity: 1, selectedOption: option }];
      });
      showToast("success", `Added ${product.name} to cart`);
    },
    [showToast]
  );

  const handleUpdateQty = useCallback(
    (productId: string, selectedOption: string | undefined, delta: number) => {
      setCart((prev) =>
        prev
          .map((item) => {
            if (
              item.product.id === productId &&
              item.selectedOption === selectedOption
            ) {
              return { ...item, quantity: item.quantity + delta };
            }
            return item;
          })
          .filter((item) => item.quantity > 0)
      );
    },
    []
  );

  const handleRemoveCartItem = useCallback(
    (productId: string, selectedOption: string | undefined) => {
      setCart((prev) =>
        prev.filter(
          (item) =>
            !(
              item.product.id === productId &&
              item.selectedOption === selectedOption
            )
        )
      );
      showToast("info", "Removed item from cart");
    },
    [showToast]
  );

  const handleClearCart = useCallback(() => {
    setCart([]);
    showToast("info", "Shopping cart cleared");
  }, [showToast]);

  const handleToggleFavorite = useCallback(
    (productId: string) => {
      setFavorites((prev) => {
        const exists = prev.includes(productId);
        showToast(
          "info",
          exists ? "Removed from favorites" : "Saved to favorites"
        );
        return exists
          ? prev.filter((id) => id !== productId)
          : [...prev, productId];
      });
    },
    [showToast]
  );

  const handleShareProduct = useCallback(
    async (product: Product) => {
      const shareText = `${product.name} (${product.id}) — ZOODI Collection`;
      try {
        if (navigator.share) {
          await navigator.share({
            title: product.name,
            text: shareText,
            url: window.location.href,
          });
        } else if (navigator.clipboard) {
          await navigator.clipboard.writeText(`${shareText}\n${window.location.href}`);
          showToast("success", "Product link copied to clipboard");
        }
      } catch {
        // User canceled share dialog
      }
    },
    [showToast]
  );

  const handleNavigate = useCallback((view: AppView) => {
    if (view === "admin") {
      if (!isAdminRoute(window.location.pathname)) {
        window.history.pushState({}, "", "/admin");
      }
    } else if (isAdminRoute(window.location.pathname)) {
      window.history.pushState({}, "", "/");
    }
    setActiveView(view);
    setSelectedProduct(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleLogoClick = useCallback(() => {
    setSelectedCategory("All");
    setSearchQuery("");
    handleNavigate("home");
  }, [handleNavigate]);

  const handleOpenWishlist = useCallback(() => {
    handleNavigate("profile");
    window.setTimeout(() => {
      const el = document.getElementById("saved-favorites");
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 80);
  }, [handleNavigate]);

  const handleFocusSearch = useCallback(() => {
    handleNavigate("home");
    window.setTimeout(() => {
      searchInputRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
      searchInputRef.current?.focus();
    }, 60);
  }, [handleNavigate]);

  const handleHeroTargetAction = useCallback((target: string) => {
    const clean = target.trim();
    if (!clean || clean === "All") {
      setSelectedCategory("All");
      setSearchQuery("");
      catalogSectionRef.current?.scrollIntoView({ behavior: "smooth" });
      return;
    }

    if (clean === "Trending" || clean === "Best Selling") {
      setSelectedCategory("All");
      setSearchQuery("");
      window.setTimeout(() => {
        const slug = clean === "Trending" ? "trending" : "best-selling";
        const sectionEl = document.querySelector(`[data-testid="section-${slug}"]`);
        if (sectionEl) {
          sectionEl.scrollIntoView({ behavior: "smooth" });
        } else {
          catalogSectionRef.current?.scrollIntoView({ behavior: "smooth" });
        }
      }, 40);
      return;
    }

    if (CATEGORIES.includes(clean as (typeof CATEGORIES)[number])) {
      setSelectedCategory(clean);
      setSearchQuery("");
      catalogSectionRef.current?.scrollIntoView({ behavior: "smooth" });
      return;
    }

    catalogSectionRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#132238]">
      <Header
        activeView={activeView}
        cartCount={cartTotals.itemCount}
        favoriteCount={favorites.length}
        user={user}
        onNavigate={handleNavigate}
        onOpenWishlist={handleOpenWishlist}
        onLogoClick={handleLogoClick}
      />

      <main className="flex-1 w-full">
        {activeView === "home" && (
          <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-3 sm:pt-5 pb-24 md:pb-14 space-y-4 sm:space-y-6">
            {/* Search Input */}
            <div className="relative">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search products, categories, collections"
                placeholder="Search products, categories..."
                className="w-full h-11 pl-10 pr-10 rounded-full bg-white border border-[#E2E8F0] focus:border-[#009B9E] text-sm text-[#132238] placeholder:text-slate-400 shadow-2xs focus:outline-none focus:ring-2 focus:ring-[#009B9E]/20 transition"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full flex items-center justify-center text-slate-400 hover:bg-slate-100 hover:text-[#132238] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Customizable Hero Banner */}
            <HeroBanner
              settings={settings}
              onTargetAction={handleHeroTargetAction}
            />

            {/* Circular Image Category Bar */}
            <CategoryBar
              selectedCategory={selectedCategory}
              settings={settings}
              onSelectCategory={setSelectedCategory}
            />

            {/* Dynamic Homepage Sections & Catalog Grid */}
            <div ref={catalogSectionRef} className="space-y-6 sm:space-y-8">
              {loading ? (
                <section aria-label="Loading products" className="space-y-3">
                  <div className="h-5 w-36 bg-slate-200/80 rounded animate-pulse" />
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
                    {Array.from({ length: 8 }).map((_, idx) => (
                      <ProductCardSkeleton key={idx} />
                    ))}
                  </div>
                </section>
              ) : loadError ? (
                <div className="bg-white rounded-2xl border border-[#E2E8F0] px-6 py-12 text-center space-y-3">
                  <p className="text-base font-bold text-[#132238]">
                    Could not load products
                  </p>
                  <p className="text-sm text-slate-500 max-w-md mx-auto">
                    {loadError}
                  </p>
                  <button
                    type="button"
                    onClick={() => void loadCatalog()}
                    className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-[#132238] hover:bg-[#1C3150] text-white text-sm font-semibold cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>Retry</span>
                  </button>
                </div>
              ) : publishedProducts.length === 0 ? (
                <div
                  data-testid="storefront-empty"
                  className="bg-white rounded-2xl border border-[#E2E8F0] px-6 py-12 text-center space-y-2"
                >
                  <p className="text-base font-bold text-[#132238]">
                    No products published yet
                  </p>
                  <p className="text-sm text-slate-500 max-w-md mx-auto">
                    New arrivals are being prepared and will appear here as soon as they are published.
                  </p>
                </div>
              ) : isFilteringHome ? (
                <section aria-label="Filtered products" className="space-y-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="text-base sm:text-xl font-bold text-[#132238]">
                      {selectedCategory === "All"
                        ? "Search Results"
                        : selectedCategory}
                    </h2>
                    <span className="text-xs font-medium text-slate-500 tabular-nums">
                      {filteredProducts.length}{" "}
                      {filteredProducts.length === 1 ? "item" : "items"}
                    </span>
                  </div>

                  {filteredProducts.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-[#E2E8F0] px-6 py-12 text-center space-y-3">
                      <p className="text-base font-bold text-[#132238]">
                        No matching products found
                      </p>
                      <p className="text-sm text-slate-500">
                        Try a different keyword or switch back to all categories.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery("");
                          setSelectedCategory("All");
                        }}
                        className="inline-flex items-center justify-center h-10 px-5 rounded-xl bg-[#009B9E] hover:bg-[#007F82] text-white text-sm font-semibold cursor-pointer"
                      >
                        Clear Filters
                      </button>
                    </div>
                  ) : (
                    <div
                      data-testid="product-grid"
                      className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5"
                    >
                      {filteredProducts.map((product) => (
                        <ProductCard
                          key={product.id}
                          product={product}
                          onOpen={(p) => setSelectedProduct(p)}
                          onQuickAdd={(p) => handleAddToCart(p)}
                        />
                      ))}
                    </div>
                  )}
                </section>
              ) : (
                <>
                  {/* Tagged Homepage Sections (hidden cleanly when 0 matching published products) */}
                  {populatedHomepageSections.map((section) => {
                    const meta = SECTION_ICONS[section.tag];
                    const SectionIcon = meta.icon;
                    return (
                      <section
                        key={section.slug}
                        data-testid={`section-${section.slug}`}
                        aria-label={section.title}
                        className="space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <h2 className="inline-flex items-center gap-2 text-base sm:text-xl font-bold text-[#132238]">
                            <SectionIcon
                              className={`w-4 h-4 sm:w-5 sm:h-5 ${meta.colorClass}`}
                              aria-hidden="true"
                            />
                            <span>{section.title}</span>
                          </h2>
                          <span className="text-xs font-medium text-slate-500 tabular-nums">
                            {section.products.length}{" "}
                            {section.products.length === 1 ? "item" : "items"}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
                          {section.products.map((product) => (
                            <ProductCard
                              key={`${section.slug}-${product.id}`}
                              product={product}
                              onOpen={(p) => setSelectedProduct(p)}
                              onQuickAdd={(p) => handleAddToCart(p)}
                            />
                          ))}
                        </div>
                      </section>
                    );
                  })}

                  {/* Full Published Catalog */}
                  <section
                    data-testid="section-all-products"
                    aria-label="All products"
                    className="space-y-3"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <h2 className="text-base sm:text-xl font-bold text-[#132238]">
                        All Products
                      </h2>
                      <span className="text-xs font-medium text-slate-500 tabular-nums">
                        {publishedProducts.length}{" "}
                        {publishedProducts.length === 1 ? "item" : "items"}
                      </span>
                    </div>

                    <div
                      data-testid="product-grid"
                      className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5"
                    >
                      {publishedProducts.map((product) => (
                        <ProductCard
                          key={product.id}
                          product={product}
                          onOpen={(p) => setSelectedProduct(p)}
                          onQuickAdd={(p) => handleAddToCart(p)}
                        />
                      ))}
                    </div>
                  </section>
                </>
              )}
            </div>
          </div>
        )}

        {activeView === "categories" && (
          <section
            aria-label="Browse categories"
            className="max-w-5xl mx-auto px-3 sm:px-6 pt-4 pb-24 md:pb-14 space-y-5"
          >
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-[#132238]">
                Browse Categories
              </h1>
              <p className="text-sm text-slate-500 mt-0.5">
                Explore curated ZOODI essentials by department.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
              {CATEGORIES.map((category) => {
                const Icon = CATEGORY_ICONS[category] ?? LayoutGrid;
                const count = categoryCounts[category] || 0;
                return (
                  <button
                    key={category}
                    type="button"
                    onClick={() => {
                      setSelectedCategory(category);
                      setSearchQuery("");
                      handleNavigate("home");
                    }}
                    className="group bg-white rounded-2xl border border-[#E2E8F0] hover:border-[#009B9E] p-5 text-left flex flex-col gap-3 transition hover:-translate-y-0.5 hover:shadow-sm cursor-pointer"
                  >
                    <div className="w-11 h-11 rounded-xl bg-[#E6F6F6] text-[#009B9E] group-hover:bg-[#009B9E] group-hover:text-white flex items-center justify-center transition">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-sm sm:text-base font-bold text-[#132238]">
                        {category}
                      </h2>
                      <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                        {count} {count === 1 ? "product" : "products"}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {activeView === "cart" && (
          <CartDrawer
            items={cart}
            initialCustomerDetails={customerDetails}
            userEmail={user?.email ?? ""}
            savedAddresses={savedAddresses}
            onOrderCreated={handleOrderCreated}
            onBack={() => handleNavigate("home")}
            onUpdateQty={handleUpdateQty}
            onRemoveItem={handleRemoveCartItem}
            onClearAll={handleClearCart}
            onContinueShopping={() => handleNavigate("home")}
          />
        )}

        {activeView === "profile" && (
          <ProfileView
            user={user}
            authReady={authReady}
            savedDetails={customerDetails}
            favorites={favorites}
            localOrderIds={localOrderIds}
            products={publishedProducts}
            onSaveDetails={handleSaveCustomerDetails}
            onOpenProduct={(p) => setSelectedProduct(p)}
            onAddToCart={(p) => handleAddToCart(p)}
            onNotify={showToast}
          />
        )}

        {activeView === "admin" && (
          <AdminDashboard
            unlocked={adminUnlocked}
            settings={settings}
            onUnlock={() => setAdminUnlocked(true)}
            onLock={() => {
              setAdminUnlocked(false);
              handleNavigate("home");
            }}
            onExitToStore={() => handleNavigate("home")}
            onSaveSettings={handleSaveSettings}
            onStorefrontDataChanged={() => void loadCatalog({ silent: true })}
            onNotify={showToast}
          />
        )}
      </main>

      <footer className="hidden md:block border-t border-[#E2E8F0] bg-white py-6 px-6 text-center text-xs text-slate-500">
        &copy; {new Date().getFullYear()} ZOODI Collection &bull; Direct WhatsApp Orders &bull; Free Delivery
      </footer>

      <BottomNav
        activeView={activeView}
        cartCount={cartTotals.itemCount}
        onNavigate={handleNavigate}
        onFocusSearch={handleFocusSearch}
      />

      {selectedProduct && (
        <ProductDetailView
          product={selectedProduct}
          isFavorite={favorites.includes(selectedProduct.id)}
          onClose={() => {
            setDirectBuyItem(null);
            setSelectedProduct(null);
          }}
          onToggleFavorite={handleToggleFavorite}
          onAddToCart={handleAddToCart}
          onBuyNow={(product, selectedOption) =>
            setDirectBuyItem({
              product,
              quantity: 1,
              selectedOption: selectedOption ?? product.sizes[0],
            })
          }
          onShare={(p) => void handleShareProduct(p)}
        />
      )}

      <CheckoutModal
        open={Boolean(directBuyItem)}
        mode="direct"
        items={directBuyItem ? [directBuyItem] : []}
        initialCustomerDetails={customerDetails}
        userEmail={user?.email ?? ""}
        savedAddresses={savedAddresses}
        onClose={() => setDirectBuyItem(null)}
        onOrderCreated={handleOrderCreated}
        onContinueShopping={() => {
          setDirectBuyItem(null);
          setSelectedProduct(null);
        }}
      />

      <Toast toast={toast} />
    </div>
  );
}
