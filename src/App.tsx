import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { onAuthStateChanged, type User as FirebaseUser } from "firebase/auth";
import {
  Footprints,
  Headphones,
  Home,
  LayoutGrid,
  RefreshCw,
  Search,
  Shirt,
  Sparkles,
  Watch,
  X,
} from "lucide-react";
import { CATEGORIES } from "./config";
import { auth } from "./firebase";
import { AdminDashboard } from "./components/AdminDashboard";
import { BottomNav } from "./components/BottomNav";
import { CartDrawer } from "./components/CartDrawer";
import { CategoryDrawer } from "./components/CategoryDrawer";
import { Header } from "./components/Header";
import { HeroBanner } from "./components/HeroBanner";
import { ProductCard, ProductCardSkeleton } from "./components/ProductCard";
import { ProductDetailView } from "./components/ProductDetailView";
import { ProfileView } from "./components/ProfileView";
import { Toast } from "./components/Toast";
import { fetchAllProducts } from "./services/api";
import type {
  AppView,
  CartItem,
  CustomerDetails,
  Product,
  ToastMessage,
} from "./types";
import { buildProfileStorageKey, isAdminRoute } from "./utils/authUtils";
import { calculateCartTotals, filterProducts } from "./utils/productUtils";

const CART_STORAGE_KEY = "zoodi_cart_v1";
const FAVORITES_STORAGE_KEY = "zoodi_favorites_v1";
const LOCAL_ORDERS_STORAGE_KEY = "zoodi_local_order_ids_v1";
const GUEST_PROFILE_KEY = "zoodi_profile_guest";

const EMPTY_DETAILS: CustomerDetails = { name: "", phone: "", address: "" };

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
  const [menuOpen, setMenuOpen] = useState(false);

  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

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
  const catalogSectionRef = useRef<HTMLElement | null>(null);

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

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const list = await fetchAllProducts();
      setProducts(list);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : "Unable to load products right now."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, [loadCatalog]);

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

  const filteredProducts = useMemo(
    () => filterProducts(products, selectedCategory, searchQuery),
    [products, selectedCategory, searchQuery]
  );

  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = { All: products.length };
    for (const p of products) {
      map[p.category] = (map[p.category] || 0) + 1;
    }
    return map;
  }, [products]);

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

  const handleShopNow = useCallback(() => {
    setSelectedCategory("Fashion");
    catalogSectionRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#132238]">
      <Header
        activeView={activeView}
        cartCount={cartTotals.itemCount}
        user={user}
        onOpenMenu={() => setMenuOpen(true)}
        onNavigate={handleNavigate}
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

            {/* Hero Banner */}
            <HeroBanner onShopNow={handleShopNow} />

            {/* Horizontal Category Tabs */}
            <div
              role="tablist"
              aria-label="Product categories"
              className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
            >
              {CATEGORIES.map((category) => {
                const Icon = CATEGORY_ICONS[category] ?? LayoutGrid;
                const active = selectedCategory === category;
                return (
                  <button
                    key={category}
                    role="tab"
                    type="button"
                    aria-selected={active}
                    onClick={() => setSelectedCategory(category)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-[13px] font-semibold border whitespace-nowrap shrink-0 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009B9E] ${
                      active
                        ? "bg-[#009B9E] text-white border-[#009B9E] shadow-xs"
                        : "bg-white text-slate-700 border-[#E2E8F0] hover:border-[#009B9E]/60 hover:text-[#132238]"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{category}</span>
                  </button>
                );
              })}
            </div>

            {/* Featured Products Grid */}
            <section
              ref={catalogSectionRef}
              aria-label="Featured products"
              className="space-y-3"
            >
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-base sm:text-xl font-bold text-[#132238]">
                  {selectedCategory === "All"
                    ? "Featured Products"
                    : selectedCategory}
                </h2>
                {!loading && !loadError && (
                  <span className="text-xs font-medium text-slate-500 tabular-nums">
                    {filteredProducts.length}{" "}
                    {filteredProducts.length === 1 ? "item" : "items"}
                  </span>
                )}
              </div>

              {loading ? (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
                  {Array.from({ length: 8 }).map((_, idx) => (
                    <ProductCardSkeleton key={idx} />
                  ))}
                </div>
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
              ) : filteredProducts.length === 0 ? (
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
            products={products}
            onSaveDetails={handleSaveCustomerDetails}
            onOpenProduct={(p) => setSelectedProduct(p)}
            onAddToCart={(p) => handleAddToCart(p)}
            onNotify={showToast}
          />
        )}

        {activeView === "admin" && (
          <AdminDashboard
            unlocked={adminUnlocked}
            catalogProducts={products}
            onUnlock={() => setAdminUnlocked(true)}
            onLock={() => {
              setAdminUnlocked(false);
              handleNavigate("home");
            }}
            onExitToStore={() => handleNavigate("home")}
            onPhotosSaved={loadCatalog}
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

      <CategoryDrawer
        open={menuOpen}
        selectedCategory={selectedCategory}
        favoriteCount={favorites.length}
        onClose={() => setMenuOpen(false)}
        onSelectCategory={(cat) => setSelectedCategory(cat)}
        onNavigate={handleNavigate}
      />

      {selectedProduct && (
        <ProductDetailView
          product={selectedProduct}
          isFavorite={favorites.includes(selectedProduct.id)}
          onClose={() => setSelectedProduct(null)}
          onToggleFavorite={handleToggleFavorite}
          onAddToCart={handleAddToCart}
          onShare={(p) => void handleShareProduct(p)}
        />
      )}

      <Toast toast={toast} />
    </div>
  );
}
