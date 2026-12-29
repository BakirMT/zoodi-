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
  SlidersHorizontal,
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
import { CategoryDrillDown } from "./components/CategoryDrillDown";
import { CheckoutModal } from "./components/CheckoutModal";
import {
  FilterDrawer,
  type AppliedCatalogFilters,
} from "./components/FilterDrawer";
import { Header } from "./components/Header";
import { HeroBanner } from "./components/HeroBanner";
import { PolicyModal, type PolicyModalType } from "./components/PolicyModal";
import { ProductCard, ProductCardSkeleton } from "./components/ProductCard";
import { ProductDetailView, type SelectedVariant } from "./components/ProductDetailView";
import { ProfileView } from "./components/ProfileView";
import { SpecialOffersView } from "./components/SpecialOffersView";
import { Toast } from "./components/Toast";
import {
  loadGuestAddresses,
  removeGuestAddress,
  setDefaultGuestAddress,
  upsertGuestAddress,
  buildNormalizedUpsertAddresses,
  ensureSingleDefaultAddress,
  sortSavedAddresses,
} from "./services/addressService";
import {
  fetchSettings,
  fetchStorefrontProducts,
  saveSettings,
} from "./services/api";
import {
  initOneSignalOnce,
  logoutOneSignal,
  syncOneSignalEmail,
} from "./services/oneSignal";
import {
  addUserWishlistItem,
  clearUserCartBatch,
  deleteUserAddressBatch,
  deleteUserCartItem,
  recordUsedCoupon,
  removeUserWishlistItem,
  saveOrderToFirestore,
  subscribeCoupons,
  subscribeUserAddresses,
  subscribeUserCartDocs,
  subscribeUserOrders,
  subscribeUserProfile,
  subscribeUserUsedCoupons,
  subscribeUserWishlistIds,
  syncUserAddressesBatch,
  upsertUserCartItem,
  upsertUserProfile,
} from "./services/userFirestore";
import type {
  AppView,
  CartItem,
  CouponCode,
  CustomerDetails,
  OrderRecord,
  PaymentMethod,
  Product,
  SavedAddress,
  StorefrontSettings,
  ToastMessage,
} from "./types";
import {
  clearAdminLockSession,
  readAdminLockSession,
} from "./utils/adminLockUtils";
import { isAdminRoute } from "./utils/authUtils";
import {
  GUEST_STORAGE_KEYS,
  buildFirestoreCartItemKey,
  buildFirestoreOrderItems,
  cleanupLegacyUnscopedStorage,
  fromFirestoreCartDoc,
  getCartDocKeyFromItem,
  mergeCouponsWithFallback,
} from "./utils/firestoreSyncUtils";
import {
  SPECIAL_OFFERS_CATEGORY,
  calculateEventSubtotal,
  getOfferProducts,
  parseCouponsData,
  parseEventsData,
  resolveProductPricing,
} from "./utils/offersUtils";
import {
  applyCatalogFilters,
  filterPublishedProducts,
  getCartLineKey,
  getPopulatedHomepageSections,
  type HomepageSectionTag,
  type ProductSortOption,
} from "./utils/productUtils";
import {
  DEFAULT_STOREFRONT_SETTINGS,
  getSubCategoriesForSection,
  isThreeLevelCategory,
  normalizeStorefrontSettings,
} from "./utils/settingsUtils";

const SETTINGS_CACHE_KEY = "zoodi_settings_cache_v1";

const EMPTY_DETAILS: CustomerDetails = {
  name: "",
  phone: "",
  address: "",
  email: "",
  alternatePhone: "",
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
  const [settingsLoaded, setSettingsLoaded] = useState(false);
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
  const [selectedFashionSection, setSelectedFashionSection] =
    useState<string>("");
  const [selectedSubCategories, setSelectedSubCategories] = useState<string[]>(
    []
  );
  const [selectedSleeveTypes, setSelectedSleeveTypes] = useState<string[]>([]);
  const [selectedFitTypes, setSelectedFitTypes] = useState<string[]>([]);
  const [selectedBrands, setSelectedBrands] = useState<string[]>([]);
  const [selectedConcentrations, setSelectedConcentrations] = useState<
    string[]
  >([]);
  const [selectedGenders, setSelectedGenders] = useState<string[]>([]);
  const [selectedPerfumeKeywords, setSelectedPerfumeKeywords] = useState<
    string[]
  >([]);
  const [selectedTags, setSelectedTags] = useState<HomepageSectionTag[]>([]);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState<ProductSortOption>("default");
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [directBuyItem, setDirectBuyItem] = useState<CartItem | null>(null);

  const [guestCart, setGuestCart] = useState<CartItem[]>(() =>
    loadJson<CartItem[]>(GUEST_STORAGE_KEYS.cart, [])
  );
  const [remoteCartDocs, setRemoteCartDocs] = useState<
    Array<{ id: string; data: Record<string, unknown> }>
  >([]);
  const [favorites, setFavorites] = useState<string[]>(() =>
    loadJson<string[]>(GUEST_STORAGE_KEYS.wishlist, [])
  );
  const [localOrderIds, setLocalOrderIds] = useState<string[]>(() =>
    loadJson<string[]>(GUEST_STORAGE_KEYS.orderIds, [])
  );
  const [customerDetails, setCustomerDetails] = useState<CustomerDetails>(
    () => loadJson<CustomerDetails>(GUEST_STORAGE_KEYS.profile, EMPTY_DETAILS)
  );
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>(() =>
    loadGuestAddresses()
  );
  const [firestoreCoupons, setFirestoreCoupons] = useState<CouponCode[]>([]);
  const [usedCouponCodes, setUsedCouponCodes] = useState<string[]>([]);
  const [appliedCouponCode, setAppliedCouponCode] = useState("");
  const [myOrders, setMyOrders] = useState<OrderRecord[]>([]);
  const [myOrdersLoading, setMyOrdersLoading] = useState(false);

  const [activePolicyModal, setActivePolicyModal] =
    useState<PolicyModalType | null>(null);
  const [adminUnlocked, setAdminUnlocked] = useState(() =>
    Boolean(readAdminLockSession()?.unlocked)
  );

  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const catalogSectionRef = useRef<HTMLDivElement | null>(null);
  const catalogRequestIdRef = useRef(0);
  const prevViewRef = useRef<AppView>(activeView);
  const hadAuthUserRef = useRef(false);
  const activeUidRef = useRef<string | null>(null);
  const firestoreUnsubsRef = useRef<Array<() => void>>([]);
  const isInitialUserHydrationRef = useRef(false);

  const cleanupFirestoreListeners = useCallback(() => {
    const unsubs = firestoreUnsubsRef.current;
    firestoreUnsubsRef.current = [];
    for (const unsub of unsubs) {
      try {
        unsub();
      } catch {
        // Ignore teardown errors during auth state transitions
      }
    }
  }, []);

  const resetAccountMemoryState = useCallback(() => {
    setGuestCart([]);
    setRemoteCartDocs([]);
    setFavorites([]);
    setSavedAddresses([]);
    setCustomerDetails(EMPTY_DETAILS);
    setMyOrders([]);
    setMyOrdersLoading(false);
    setFirestoreCoupons([]);
    setUsedCouponCodes([]);
    setAppliedCouponCode("");
    setDirectBuyItem(null);
  }, []);

  const handleBeforeSignOut = useCallback(() => {
    // Unsubscribe ALL Firestore listeners BEFORE clearing auth state to avoid permission-denied errors
    cleanupFirestoreListeners();
    activeUidRef.current = null;
    hadAuthUserRef.current = false;
    resetAccountMemoryState();
    clearAdminLockSession();
    setAdminUnlocked(false);
    try {
      logoutOneSignal();
    } catch {
      // Non-fatal
    }
  }, [cleanupFirestoreListeners, resetAccountMemoryState]);

  const showToast = useCallback((type: ToastMessage["type"], text: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ id: Date.now(), type, text });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3000);
  }, []);

  // Clean up legacy unscoped localStorage keys once on app boot and init OneSignal safely
  useEffect(() => {
    cleanupLegacyUnscopedStorage();
    initOneSignalOnce();
  }, []);

  // Listen for Firebase auth state and manage isolated per-account Firestore subscriptions
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      // Step 1: Always tear down any previous Firestore listeners BEFORE changing auth state
      cleanupFirestoreListeners();

      const nextUid = firebaseUser?.uid ?? null;
      const prevUid = activeUidRef.current;
      const uidChanged = prevUid !== nextUid;
      activeUidRef.current = nextUid;

      if (!firebaseUser) {
        if (hadAuthUserRef.current || prevUid !== null) {
          resetAccountMemoryState();
          clearAdminLockSession();
          setAdminUnlocked(false);
          hadAuthUserRef.current = false;
          try {
            logoutOneSignal();
          } catch {
            // Non-fatal
          }
        }
        // Load isolated guest data strictly from zoodi_guest_* localStorage keys
        setGuestCart(loadJson<CartItem[]>(GUEST_STORAGE_KEYS.cart, []));
        setFavorites(loadJson<string[]>(GUEST_STORAGE_KEYS.wishlist, []));
        setLocalOrderIds(loadJson<string[]>(GUEST_STORAGE_KEYS.orderIds, []));
        setCustomerDetails(
          loadJson<CustomerDetails>(GUEST_STORAGE_KEYS.profile, EMPTY_DETAILS)
        );
        setSavedAddresses(loadGuestAddresses());
        setUser(null);
        setAuthReady(true);
        return;
      }

      if (uidChanged && prevUid !== null) {
        // Switching Account A -> Account B: clear all in-memory state & admin lock first
        resetAccountMemoryState();
        clearAdminLockSession();
        setAdminUnlocked(false);
      } else if (uidChanged && prevUid === null) {
        // Transitioning Guest -> Account: do NOT copy guest data into the signed-in account
        resetAccountMemoryState();
      }

      hadAuthUserRef.current = true;
      isInitialUserHydrationRef.current = true;
      setUser(firebaseUser);
      setAuthReady(true);
      setMyOrdersLoading(true);
      setCustomerDetails({
        name: firebaseUser.displayName || "",
        phone: "",
        alternatePhone: "",
        address: "",
        email: firebaseUser.email || "",
      });

      if (firebaseUser.email) {
        syncOneSignalEmail(firebaseUser.email);
      }

      const uid = firebaseUser.uid;
      const unsubs = [
        subscribeUserProfile(uid, (profile) => {
          if (activeUidRef.current !== uid) return;
          if (!profile) {
            if (isInitialUserHydrationRef.current) {
              isInitialUserHydrationRef.current = false;
              void upsertUserProfile(uid, {
                displayName: firebaseUser.displayName || "",
                email: firebaseUser.email || "",
                phone: "",
                alternatePhone: "",
                photoURL: firebaseUser.photoURL || "",
              }).catch(() => {
                // Non-fatal if rules deny write
              });
            }
            return;
          }
          isInitialUserHydrationRef.current = false;
          setCustomerDetails((prev) => ({
            ...prev,
            name: profile.displayName || firebaseUser.displayName || "",
            email: profile.email || firebaseUser.email || "",
            phone: profile.phone || "",
            alternatePhone: profile.alternatePhone || "",
          }));
        }),
        subscribeUserAddresses(uid, (list) => {
          if (activeUidRef.current !== uid) return;
          setSavedAddresses(list);
        }),
        subscribeUserCartDocs(uid, (docs) => {
          if (activeUidRef.current !== uid) return;
          setRemoteCartDocs(docs);
        }),
        subscribeUserWishlistIds(uid, (ids) => {
          if (activeUidRef.current !== uid) return;
          setFavorites(ids);
        }),
        subscribeUserUsedCoupons(uid, (codes) => {
          if (activeUidRef.current !== uid) return;
          setUsedCouponCodes(codes);
        }),
        subscribeUserOrders(
          uid,
          (ordersList) => {
            if (activeUidRef.current !== uid) return;
            setMyOrders(ordersList);
            setMyOrdersLoading(false);
          },
          () => {
            if (activeUidRef.current !== uid) return;
            setMyOrdersLoading(false);
          }
        ),
        subscribeCoupons((list) => {
          if (activeUidRef.current !== uid) return;
          setFirestoreCoupons(list);
        }),
      ];

      firestoreUnsubsRef.current = unsubs;
    });

    return () => {
      unsubscribe();
      cleanupFirestoreListeners();
    };
  }, [cleanupFirestoreListeners, resetAccountMemoryState]);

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
    } finally {
      setSettingsLoaded(true);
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

  // Derive active cart: Firestore docs (when signed in) or isolated guest cart
  const cart = useMemo<CartItem[]>(() => {
    if (!user) return guestCart;
    return remoteCartDocs
      .map((entry) => fromFirestoreCartDoc(entry.data, products))
      .filter((item): item is CartItem => item !== null);
  }, [user, guestCart, remoteCartDocs, products]);

  // Persist guest-only data strictly under zoodi_guest_* keys when signed out
  useEffect(() => {
    if (user) return;
    try {
      localStorage.setItem(GUEST_STORAGE_KEYS.cart, JSON.stringify(guestCart));
    } catch {
      // Ignore storage quota errors
    }
  }, [user, guestCart]);

  useEffect(() => {
    if (user) return;
    try {
      localStorage.setItem(
        GUEST_STORAGE_KEYS.wishlist,
        JSON.stringify(favorites)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [user, favorites]);

  useEffect(() => {
    if (user) return;
    try {
      localStorage.setItem(
        GUEST_STORAGE_KEYS.orderIds,
        JSON.stringify(localOrderIds)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [user, localOrderIds]);

  const handleSaveCustomerDetails = useCallback(
    async (details: CustomerDetails) => {
      setCustomerDetails(details);
      if (user) {
        try {
          await upsertUserProfile(user.uid, {
            displayName: details.name || user.displayName || "",
            email: details.email || user.email || "",
            phone: details.phone || "",
            alternatePhone: details.alternatePhone || "",
            photoURL: user.photoURL || "",
          });
        } catch {
          showToast("error", "Could not sync profile to cloud.");
        }
        return;
      }
      try {
        localStorage.setItem(
          GUEST_STORAGE_KEYS.profile,
          JSON.stringify(details)
        );
      } catch {
        // Ignore storage quota errors
      }
    },
    [user, showToast]
  );

  const handleSaveAddress = useCallback(
    async (
      address: Omit<SavedAddress, "id" | "updatedAt"> & { id?: string }
    ) => {
      if (!user) {
        setSavedAddresses(upsertGuestAddress(savedAddresses, address));
        return;
      }
      const normalized = buildNormalizedUpsertAddresses(savedAddresses, address);
      setSavedAddresses(normalized);
      try {
        await syncUserAddressesBatch(user.uid, normalized);
      } catch {
        showToast("error", "Could not save address to your account.");
      }
    },
    [user, savedAddresses, showToast]
  );

  const handleDeleteAddress = useCallback(
    async (id: string) => {
      if (!user) {
        setSavedAddresses(removeGuestAddress(savedAddresses, id));
        return;
      }
      const remaining = savedAddresses.filter((a) => a.id !== id);
      const normalized = sortSavedAddresses(
        ensureSingleDefaultAddress(remaining)
      );
      setSavedAddresses(normalized);
      try {
        await deleteUserAddressBatch(
          user.uid,
          id,
          normalized.find((a) => a.isDefault)?.id
        );
      } catch {
        showToast("error", "Could not delete address from your account.");
      }
    },
    [user, savedAddresses, showToast]
  );

  const handleSetDefaultAddress = useCallback(
    async (id: string) => {
      if (!user) {
        setSavedAddresses(setDefaultGuestAddress(savedAddresses, id));
        return;
      }
      const normalized = sortSavedAddresses(
        ensureSingleDefaultAddress(savedAddresses, id)
      );
      setSavedAddresses(normalized);
      try {
        await syncUserAddressesBatch(user.uid, normalized);
      } catch {
        showToast("error", "Could not update default address.");
      }
    },
    [user, savedAddresses, showToast]
  );

  const events = useMemo(
    () => parseEventsData(settings.EVENTS_DATA),
    [settings.EVENTS_DATA]
  );

  const sheetFallbackCoupons = useMemo(
    () => parseCouponsData(settings.COUPONS_DATA),
    [settings.COUPONS_DATA]
  );

  const coupons = useMemo(
    () =>
      user
        ? mergeCouponsWithFallback(firestoreCoupons, sheetFallbackCoupons)
        : sheetFallbackCoupons,
    [user, firestoreCoupons, sheetFallbackCoupons]
  );

  const handleOrderCreated = useCallback(
    async (payload: {
      orderId: string;
      customer: CustomerDetails;
      mode: "direct" | "cart";
      items: CartItem[];
      subtotal: number;
      discount: number;
      couponCode: string;
      deliveryCharge: number;
      total: number;
      paymentMethod: PaymentMethod;
    }) => {
      setAppliedCouponCode("");
      if (!user) {
        setLocalOrderIds((prev) =>
          prev.includes(payload.orderId) ? prev : [payload.orderId, ...prev]
        );
        void handleSaveCustomerDetails(payload.customer);
        return;
      }

      try {
        await saveOrderToFirestore({
          orderId: payload.orderId,
          userId: user.uid,
          customerName: payload.customer.name.trim(),
          customerEmail: (payload.customer.email ?? user.email ?? "").trim(),
          phone: payload.customer.phone.trim(),
          address: payload.customer.address.trim(),
          items: buildFirestoreOrderItems(payload.items, events),
          subtotal: Math.max(0, payload.subtotal),
          discount: Math.max(0, payload.discount),
          couponCode: payload.couponCode.trim().toUpperCase(),
          deliveryCharge: Math.max(0, payload.deliveryCharge),
          total: Math.max(0, payload.total),
          paymentMethod: payload.paymentMethod,
          paymentStatus: "Pending",
          status: "Pending",
          trackingId: "",
        });
      } catch {
        // Order already safely recorded in Google Sheet via Code.gs
      }

      if (payload.couponCode.trim()) {
        try {
          await recordUsedCoupon(
            user.uid,
            payload.couponCode.trim().toUpperCase(),
            payload.orderId
          );
        } catch {
          // Non-fatal
        }
      }

      if (payload.mode === "cart") {
        try {
          await clearUserCartBatch(user.uid);
        } catch {
          // Non-fatal
        }
      }
    },
    [user, events, handleSaveCustomerDetails]
  );

  const cartTotals = useMemo(
    () => calculateEventSubtotal(cart, events),
    [cart, events]
  );

  const publishedProducts = useMemo(
    () => filterPublishedProducts(products),
    [products]
  );

  const offerProducts = useMemo(
    () => getOfferProducts(publishedProducts, events),
    [publishedProducts, events]
  );
  const offerCount = offerProducts.length;
  const showSpecialOffers = !loading && settingsLoaded && offerCount > 0;

  // Safe fallback: never leave the user stranded on an empty Special Offers view
  useEffect(() => {
    if (
      !loading &&
      settingsLoaded &&
      selectedCategory === SPECIAL_OFFERS_CATEGORY &&
      offerCount === 0
    ) {
      setSelectedCategory("All");
    }
  }, [loading, settingsLoaded, selectedCategory, offerCount]);

  const populatedHomepageSections = useMemo(
    () => getPopulatedHomepageSections(publishedProducts),
    [publishedProducts]
  );

  const activeFilterCount =
    (selectedCategory !== "All" ? 1 : 0) +
    (selectedFashionSection ? 1 : 0) +
    selectedSubCategories.length +
    selectedSleeveTypes.length +
    selectedFitTypes.length +
    selectedBrands.length +
    selectedConcentrations.length +
    selectedGenders.length +
    selectedPerfumeKeywords.length +
    selectedTags.length +
    (inStockOnly ? 1 : 0) +
    (sortBy !== "default" ? 1 : 0);

  const hasExtraFilters =
    Boolean(selectedFashionSection) ||
    selectedSubCategories.length > 0 ||
    selectedSleeveTypes.length > 0 ||
    selectedFitTypes.length > 0 ||
    selectedBrands.length > 0 ||
    selectedConcentrations.length > 0 ||
    selectedGenders.length > 0 ||
    selectedPerfumeKeywords.length > 0 ||
    selectedTags.length > 0 ||
    inStockOnly ||
    sortBy !== "default";

  const isFilteringHome =
    selectedCategory !== "All" ||
    hasExtraFilters ||
    searchQuery.trim().length > 0;

  const filteredProducts = useMemo(
    () =>
      applyCatalogFilters(publishedProducts, {
        category: selectedCategory,
        fashionSection: selectedFashionSection,
        subCategories: selectedSubCategories,
        sleeveTypes: selectedSleeveTypes,
        fitTypes: selectedFitTypes,
        brands: selectedBrands,
        concentrations: selectedConcentrations,
        genders: selectedGenders,
        perfumeKeywords: selectedPerfumeKeywords,
        tags: selectedTags,
        inStockOnly,
        sortBy,
        searchQuery,
      }),
    [
      publishedProducts,
      selectedCategory,
      selectedFashionSection,
      selectedSubCategories,
      selectedSleeveTypes,
      selectedFitTypes,
      selectedBrands,
      selectedConcentrations,
      selectedGenders,
      selectedPerfumeKeywords,
      selectedTags,
      inStockOnly,
      sortBy,
      searchQuery,
    ]
  );

  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = { All: publishedProducts.length };
    for (const p of publishedProducts) {
      map[p.category] = (map[p.category] || 0) + 1;
    }
    return map;
  }, [publishedProducts]);

  const handleAddToCart = useCallback(
    (product: Product, variant?: SelectedVariant) => {
      const selectedSize =
        variant?.selectedSize ??
        (product.sizes.length > 0 ? product.sizes[0] : undefined);
      const selectedColor =
        variant?.selectedColor ??
        (product.colors.length > 0 ? product.colors[0] : undefined);
      const selectedOption =
        variant?.selectedOption ?? selectedSize ?? product.sizes[0];
      const pricing = resolveProductPricing(product, events);
      const nextItem: CartItem = {
        product,
        quantity: 1,
        selectedOption,
        selectedSize,
        selectedColor,
        ...(pricing.isEventOffer && pricing.sellingPrice !== null
          ? {
              unitPriceOverride: pricing.sellingPrice,
              eventTitle: pricing.activeEvent?.title,
            }
          : {}),
      };

      if (user) {
        const docKey = buildFirestoreCartItemKey(
          product.id,
          selectedSize ?? selectedOption,
          selectedColor
        );
        const existing = cart.find(
          (item) => getCartDocKeyFromItem(item) === docKey
        );
        const mergedItem: CartItem = {
          ...nextItem,
          quantity: (existing?.quantity ?? 0) + 1,
        };
        void upsertUserCartItem(user.uid, docKey, mergedItem, events).catch(
          () => {
            showToast("error", "Could not sync cart item.");
          }
        );
        showToast("success", `Added ${product.name} to cart`);
        return;
      }

      const targetKey = getCartLineKey(nextItem);
      setGuestCart((prev) => {
        const idx = prev.findIndex((item) => getCartLineKey(item) === targetKey);
        if (idx >= 0) {
          const updated = [...prev];
          updated[idx] = {
            ...updated[idx],
            quantity: updated[idx].quantity + 1,
          };
          return updated;
        }
        return [...prev, nextItem];
      });
      showToast("success", `Added ${product.name} to cart`);
    },
    [user, cart, events, showToast]
  );

  const handleUpdateQty = useCallback(
    (lineKey: string, delta: number) => {
      if (user) {
        const target = cart.find((item) => getCartLineKey(item) === lineKey);
        if (!target) return;
        const docKey = getCartDocKeyFromItem(target);
        const nextQty = target.quantity + delta;
        if (nextQty <= 0) {
          void deleteUserCartItem(user.uid, docKey).catch(() => {
            showToast("error", "Could not remove cart item.");
          });
        } else {
          void upsertUserCartItem(
            user.uid,
            docKey,
            { ...target, quantity: nextQty },
            events
          ).catch(() => {
            showToast("error", "Could not update quantity.");
          });
        }
        return;
      }

      setGuestCart((prev) =>
        prev
          .map((item) =>
            getCartLineKey(item) === lineKey
              ? { ...item, quantity: item.quantity + delta }
              : item
          )
          .filter((item) => item.quantity > 0)
      );
    },
    [user, cart, events, showToast]
  );

  const handleRemoveCartItem = useCallback(
    (lineKey: string) => {
      if (user) {
        const target = cart.find((item) => getCartLineKey(item) === lineKey);
        if (target) {
          const docKey = getCartDocKeyFromItem(target);
          void deleteUserCartItem(user.uid, docKey).catch(() => {
            showToast("error", "Could not remove cart item.");
          });
        }
        showToast("info", "Removed item from cart");
        return;
      }

      setGuestCart((prev) =>
        prev.filter((item) => getCartLineKey(item) !== lineKey)
      );
      showToast("info", "Removed item from cart");
    },
    [user, cart, showToast]
  );

  const handleClearCart = useCallback(() => {
    if (user) {
      void clearUserCartBatch(user.uid).catch(() => {
        showToast("error", "Could not clear cart.");
      });
      setAppliedCouponCode("");
      showToast("info", "Shopping cart cleared");
      return;
    }

    setGuestCart([]);
    setAppliedCouponCode("");
    showToast("info", "Shopping cart cleared");
  }, [user, showToast]);

  const handleToggleFavorite = useCallback(
    (productId: string) => {
      const exists = favorites.includes(productId);
      if (user) {
        if (exists) {
          void removeUserWishlistItem(user.uid, productId).catch(() => {
            showToast("error", "Could not update wishlist.");
          });
          showToast("info", "Removed from favorites");
        } else {
          const prod = products.find((p) => p.id === productId);
          if (prod) {
            void addUserWishlistItem(user.uid, prod, events).catch(() => {
              showToast("error", "Could not save favorite.");
            });
          }
          showToast("info", "Saved to favorites");
        }
        return;
      }

      setFavorites((prev) => {
        const has = prev.includes(productId);
        showToast(
          "info",
          has ? "Removed from favorites" : "Saved to favorites"
        );
        return has
          ? prev.filter((id) => id !== productId)
          : [...prev, productId];
      });
    },
    [user, favorites, products, events, showToast]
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

  const clearAllCatalogFilters = useCallback(() => {
    setSelectedCategory("All");
    setSelectedFashionSection("");
    setSelectedSubCategories([]);
    setSelectedSleeveTypes([]);
    setSelectedFitTypes([]);
    setSelectedBrands([]);
    setSelectedConcentrations([]);
    setSelectedGenders([]);
    setSelectedPerfumeKeywords([]);
    setSelectedTags([]);
    setInStockOnly(false);
    setSortBy("default");
    setSearchQuery("");
  }, []);

  const toggleFilterValue = useCallback(
    (
      setter: React.Dispatch<React.SetStateAction<string[]>>,
      value: string
    ) => {
      const key = value.trim().toLowerCase();
      setter((prev) => {
        const exists = prev.some((item) => item.trim().toLowerCase() === key);
        if (exists) {
          return prev.filter((item) => item.trim().toLowerCase() !== key);
        }
        return [...prev, value];
      });
    },
    []
  );

  const handleSelectCategory = useCallback(
    (category: string) => {
      setSelectedCategory(category);
      const nextIsThreeLevel =
        category === "All" || isThreeLevelCategory(settings, category);
      const nextIsPerfume =
        category.trim().toLowerCase() === "perfume" &&
        !isThreeLevelCategory(settings, category);

      if (!nextIsThreeLevel) {
        setSelectedFashionSection("");
        setSelectedSubCategories([]);
        setSelectedSleeveTypes([]);
        setSelectedFitTypes([]);
      }
      if (!nextIsPerfume) {
        setSelectedBrands([]);
        setSelectedConcentrations([]);
        setSelectedGenders([]);
        setSelectedPerfumeKeywords([]);
      }
    },
    [settings]
  );

  const handleSelectFashionSection = useCallback(
    (section: string) => {
      setSelectedFashionSection(section);
      if (section) {
        const allowed = new Set(
          getSubCategoriesForSection(settings, section).map((s) =>
            s.trim().toLowerCase()
          )
        );
        if (allowed.size > 0) {
          setSelectedSubCategories((prev) =>
            prev.filter((item) => allowed.has(item.trim().toLowerCase()))
          );
        }
      } else {
        setSelectedSubCategories([]);
      }
    },
    [settings]
  );

  const handleToggleQuickSubCategory = useCallback(
    (name: string) => toggleFilterValue(setSelectedSubCategories, name),
    [toggleFilterValue]
  );

  const handleApplyFilterDrawer = useCallback((next: AppliedCatalogFilters) => {
    setSelectedCategory(next.category);
    setSelectedFashionSection(next.fashionSection);
    setSelectedSubCategories(next.subCategories);
    setSelectedSleeveTypes(next.sleeveTypes);
    setSelectedFitTypes(next.fitTypes);
    setSelectedBrands(next.brands);
    setSelectedConcentrations(next.concentrations);
    setSelectedGenders(next.genders);
    setSelectedPerfumeKeywords(next.perfumeKeywords);
    setSelectedTags(next.tags);
    setInStockOnly(next.inStockOnly);
    setSortBy(next.sortBy);
    setFilterDrawerOpen(false);
    window.setTimeout(() => {
      catalogSectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 60);
  }, []);

  const handleLogoClick = useCallback(() => {
    clearAllCatalogFilters();
    handleNavigate("home");
  }, [clearAllCatalogFilters, handleNavigate]);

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
      clearAllCatalogFilters();
      catalogSectionRef.current?.scrollIntoView({ behavior: "smooth" });
      return;
    }

    if (clean.toLowerCase() === "special offers") {
      clearAllCatalogFilters();
      if (showSpecialOffers) {
        setSelectedCategory(SPECIAL_OFFERS_CATEGORY);
      }
      catalogSectionRef.current?.scrollIntoView({ behavior: "smooth" });
      return;
    }

    if (clean === "Trending" || clean === "Best Selling") {
      clearAllCatalogFilters();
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
      clearAllCatalogFilters();
      setSelectedCategory(clean);
      catalogSectionRef.current?.scrollIntoView({ behavior: "smooth" });
      return;
    }

    catalogSectionRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [clearAllCatalogFilters, showSpecialOffers]);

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
            {/* Search Input + Filter Button */}
            <div className="flex items-center gap-2">
              <div className="relative flex-1 min-w-0">
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  aria-label="Search products, sub-categories, brands, tags"
                  placeholder="Search products, styles..."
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

              <button
                type="button"
                data-testid="open-filter-drawer"
                onClick={() => setFilterDrawerOpen(true)}
                aria-label={
                  activeFilterCount > 0
                    ? `Open filters (${activeFilterCount} active)`
                    : "Open filters"
                }
                className={`relative h-11 w-11 shrink-0 rounded-full border flex items-center justify-center shadow-2xs transition cursor-pointer ${
                  activeFilterCount > 0
                    ? "bg-[#E6F6F6] border-[#009B9E] text-[#007F82]"
                    : "bg-white border-[#E2E8F0] text-[#132238] hover:border-[#009B9E] hover:text-[#009B9E]"
                }`}
              >
                <SlidersHorizontal className="w-4.5 h-4.5" aria-hidden="true" />
                {activeFilterCount > 0 && (
                  <span
                    data-testid="filter-count-badge"
                    className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#009B9E] text-white text-[10px] font-bold flex items-center justify-center leading-none tabular-nums shadow-xs"
                  >
                    {activeFilterCount}
                  </span>
                )}
              </button>
            </div>

            {/* Customizable Hero Banner Carousel */}
            <HeroBanner
              settings={settings}
              hasActiveOffers={showSpecialOffers}
              onTargetAction={handleHeroTargetAction}
            />

            {/* Circular Image Category Bar */}
            <CategoryBar
              selectedCategory={selectedCategory}
              settings={settings}
              showSpecialOffers={showSpecialOffers}
              offerCount={offerCount}
              onSelectCategory={handleSelectCategory}
            />

            {/* 3-Level Category Drill-Down (e.g., Fashion) or Flat Perfume Filters */}
            {!loading &&
              selectedCategory !== "All" &&
              selectedCategory !== SPECIAL_OFFERS_CATEGORY && (
              <CategoryDrillDown
                selectedCategory={selectedCategory}
                selectedFashionSection={selectedFashionSection}
                selectedSubCategories={selectedSubCategories}
                selectedBrands={selectedBrands}
                selectedConcentrations={selectedConcentrations}
                selectedGenders={selectedGenders}
                selectedPerfumeKeywords={selectedPerfumeKeywords}
                products={publishedProducts}
                settings={settings}
                onResetCategory={() => handleSelectCategory("All")}
                onSelectFashionSection={handleSelectFashionSection}
                onToggleSubCategory={handleToggleQuickSubCategory}
                onClearSubCategories={() => setSelectedSubCategories([])}
                onToggleBrand={(name) =>
                  toggleFilterValue(setSelectedBrands, name)
                }
                onToggleConcentration={(name) =>
                  toggleFilterValue(setSelectedConcentrations, name)
                }
                onToggleGender={(name) =>
                  toggleFilterValue(setSelectedGenders, name)
                }
                onTogglePerfumeKeyword={(name) =>
                  toggleFilterValue(setSelectedPerfumeKeywords, name)
                }
                onOpenFilterDrawer={() => setFilterDrawerOpen(true)}
              />
            )}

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
              ) : selectedCategory === SPECIAL_OFFERS_CATEGORY && showSpecialOffers ? (
                <SpecialOffersView
                  products={publishedProducts}
                  events={events}
                  onBackToAll={() => handleSelectCategory("All")}
                  onOpenProduct={(p) => setSelectedProduct(p)}
                  onQuickAdd={(p) => handleAddToCart(p)}
                />
              ) : isFilteringHome ? (
                <section aria-label="Filtered products" className="space-y-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="text-base sm:text-xl font-bold text-[#132238]">
                      {selectedCategory === "All"
                        ? searchQuery.trim()
                          ? "Search Results"
                          : "Filtered Products"
                        : selectedCategory}
                    </h2>
                    <span className="text-xs font-medium text-slate-500 tabular-nums">
                      {filteredProducts.length}{" "}
                      {filteredProducts.length === 1 ? "item" : "items"}
                    </span>
                  </div>

                  {/* Active Filter Chips */}
                  {hasExtraFilters && (
                    <div
                      data-testid="active-filter-chips"
                      className="flex flex-wrap items-center gap-1.5"
                    >
                      {selectedFashionSection && (
                        <button
                          type="button"
                          onClick={() => handleSelectFashionSection("")}
                          aria-label={`Remove section filter ${selectedFashionSection}`}
                          className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full bg-[#132238] text-white text-[11px] font-semibold cursor-pointer hover:bg-[#1C3150] transition"
                        >
                          <span>{selectedFashionSection}</span>
                          <X className="w-3 h-3" aria-hidden="true" />
                        </button>
                      )}

                      {selectedSubCategories.map((sub) => (
                        <button
                          key={`sub-${sub}`}
                          type="button"
                          onClick={() => handleToggleQuickSubCategory(sub)}
                          aria-label={`Remove sub-category filter ${sub}`}
                          className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full bg-[#E6F6F6] border border-[#009B9E]/30 text-[#007F82] text-[11px] font-semibold cursor-pointer hover:bg-[#d3efef] transition"
                        >
                          <span>{sub}</span>
                          <X className="w-3 h-3" aria-hidden="true" />
                        </button>
                      ))}

                      {selectedSleeveTypes.map((val) => (
                        <button
                          key={`sleeve-${val}`}
                          type="button"
                          onClick={() =>
                            toggleFilterValue(setSelectedSleeveTypes, val)
                          }
                          aria-label={`Remove sleeve filter ${val}`}
                          className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full bg-[#E6F6F6] border border-[#009B9E]/30 text-[#007F82] text-[11px] font-semibold cursor-pointer hover:bg-[#d3efef] transition"
                        >
                          <span>{val}</span>
                          <X className="w-3 h-3" aria-hidden="true" />
                        </button>
                      ))}

                      {selectedFitTypes.map((val) => (
                        <button
                          key={`fit-${val}`}
                          type="button"
                          onClick={() =>
                            toggleFilterValue(setSelectedFitTypes, val)
                          }
                          aria-label={`Remove fit filter ${val}`}
                          className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full bg-[#E6F6F6] border border-[#009B9E]/30 text-[#007F82] text-[11px] font-semibold cursor-pointer hover:bg-[#d3efef] transition"
                        >
                          <span>{val}</span>
                          <X className="w-3 h-3" aria-hidden="true" />
                        </button>
                      ))}

                      {selectedBrands.map((val) => (
                        <button
                          key={`brand-${val}`}
                          type="button"
                          onClick={() =>
                            toggleFilterValue(setSelectedBrands, val)
                          }
                          aria-label={`Remove brand filter ${val}`}
                          className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full bg-[#E6F6F6] border border-[#009B9E]/30 text-[#007F82] text-[11px] font-semibold cursor-pointer hover:bg-[#d3efef] transition"
                        >
                          <span>{val}</span>
                          <X className="w-3 h-3" aria-hidden="true" />
                        </button>
                      ))}

                      {selectedConcentrations.map((val) => (
                        <button
                          key={`conc-${val}`}
                          type="button"
                          onClick={() =>
                            toggleFilterValue(setSelectedConcentrations, val)
                          }
                          aria-label={`Remove concentration filter ${val}`}
                          className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full bg-[#E6F6F6] border border-[#009B9E]/30 text-[#007F82] text-[11px] font-semibold cursor-pointer hover:bg-[#d3efef] transition"
                        >
                          <span>{val}</span>
                          <X className="w-3 h-3" aria-hidden="true" />
                        </button>
                      ))}

                      {selectedGenders.map((val) => (
                        <button
                          key={`gender-${val}`}
                          type="button"
                          onClick={() =>
                            toggleFilterValue(setSelectedGenders, val)
                          }
                          aria-label={`Remove gender filter ${val}`}
                          className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full bg-[#E6F6F6] border border-[#009B9E]/30 text-[#007F82] text-[11px] font-semibold cursor-pointer hover:bg-[#d3efef] transition"
                        >
                          <span>{val}</span>
                          <X className="w-3 h-3" aria-hidden="true" />
                        </button>
                      ))}

                      {selectedPerfumeKeywords.map((val) => (
                        <button
                          key={`kw-${val}`}
                          type="button"
                          onClick={() =>
                            toggleFilterValue(setSelectedPerfumeKeywords, val)
                          }
                          aria-label={`Remove fragrance note filter ${val}`}
                          className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full bg-[#E6F6F6] border border-[#009B9E]/30 text-[#007F82] text-[11px] font-semibold cursor-pointer hover:bg-[#d3efef] transition"
                        >
                          <span>{val}</span>
                          <X className="w-3 h-3" aria-hidden="true" />
                        </button>
                      ))}

                      {selectedTags.map((tag) => (
                        <button
                          key={`tag-${tag}`}
                          type="button"
                          onClick={() =>
                            setSelectedTags((prev) =>
                              prev.filter((t) => t !== tag)
                            )
                          }
                          aria-label={`Remove tag filter ${tag}`}
                          className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full bg-slate-100 border border-[#CBD5E1] text-[#132238] text-[11px] font-semibold cursor-pointer hover:bg-slate-200 transition"
                        >
                          <span>{tag}</span>
                          <X className="w-3 h-3" aria-hidden="true" />
                        </button>
                      ))}

                      {inStockOnly && (
                        <button
                          type="button"
                          onClick={() => setInStockOnly(false)}
                          aria-label="Remove In Stock Only filter"
                          className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-semibold cursor-pointer hover:bg-emerald-100 transition"
                        >
                          <span>In Stock</span>
                          <X className="w-3 h-3" aria-hidden="true" />
                        </button>
                      )}

                      {sortBy !== "default" && (
                        <button
                          type="button"
                          onClick={() => setSortBy("default")}
                          aria-label="Remove sort filter"
                          className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-semibold cursor-pointer hover:bg-amber-100 transition"
                        >
                          <span>
                            {sortBy === "price_asc"
                              ? "Price: Low → High"
                              : "Price: High → Low"}
                          </span>
                          <X className="w-3 h-3" aria-hidden="true" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={clearAllCatalogFilters}
                        className="text-[11px] font-semibold text-slate-500 hover:text-[#132238] underline ml-1 cursor-pointer"
                      >
                        Clear All
                      </button>
                    </div>
                  )}

                  {filteredProducts.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-[#E2E8F0] px-6 py-12 text-center space-y-3">
                      <p className="text-base font-bold text-[#132238]">
                        No matching products found
                      </p>
                      <p className="text-sm text-slate-500">
                        Try a different keyword or adjust your active filters.
                      </p>
                      <button
                        type="button"
                        onClick={clearAllCatalogFilters}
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
                          events={events}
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
                              events={events}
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
                          events={events}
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
                      clearAllCatalogFilters();
                      setSelectedCategory(category);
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
            settings={settings}
            events={events}
            coupons={coupons}
            usedCouponCodes={usedCouponCodes}
            appliedCouponCode={appliedCouponCode}
            onAppliedCouponChange={setAppliedCouponCode}
            initialCustomerDetails={customerDetails}
            userEmail={user?.email ?? ""}
            savedAddresses={savedAddresses}
            onSaveAddress={handleSaveAddress}
            onDeleteAddress={handleDeleteAddress}
            onSetDefaultAddress={handleSetDefaultAddress}
            onOrderCreated={handleOrderCreated}
            onBack={() => handleNavigate("home")}
            onUpdateQty={handleUpdateQty}
            onRemoveItem={handleRemoveCartItem}
            onClearAll={handleClearCart}
            onContinueShopping={() => handleNavigate("home")}
            onNotify={showToast}
          />
        )}

        {activeView === "profile" && (
          <ProfileView
            user={user}
            authReady={authReady}
            savedDetails={customerDetails}
            savedAddresses={savedAddresses}
            favorites={favorites}
            myOrders={myOrders}
            myOrdersLoading={myOrdersLoading}
            products={publishedProducts}
            settings={settings}
            onSaveDetails={handleSaveCustomerDetails}
            onSaveAddress={handleSaveAddress}
            onDeleteAddress={handleDeleteAddress}
            onSetDefaultAddress={handleSetDefaultAddress}
            onOpenProduct={(p) => setSelectedProduct(p)}
            onAddToCart={(p) => handleAddToCart(p)}
            onBeforeSignOut={handleBeforeSignOut}
            onOpenAdmin={() => handleNavigate("admin")}
            onNotify={showToast}
          />
        )}

        {activeView === "admin" && (
          <AdminDashboard
            user={user}
            authReady={authReady}
            unlocked={adminUnlocked}
            settings={settings}
            coupons={coupons}
            onUnlock={() => setAdminUnlocked(true)}
            onLock={() => {
              clearAdminLockSession();
              setAdminUnlocked(false);
              handleNavigate("home");
            }}
            onSessionInvalidated={() => {
              clearAdminLockSession();
              setAdminUnlocked(false);
            }}
            onExitToStore={() => handleNavigate("home")}
            onSaveSettings={handleSaveSettings}
            onStorefrontDataChanged={() => void loadCatalog({ silent: true })}
            onNotify={showToast}
          />
        )}
      </main>

      {activeView !== "admin" && (
        <footer className="border-t border-[#E2E8F0] bg-white pt-5 pb-24 md:pb-6 px-4 sm:px-6 text-center">
          <div className="max-w-5xl mx-auto flex flex-col items-center gap-3">
            <nav
              aria-label="Store policies and support"
              className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-medium text-slate-600"
            >
              <button
                type="button"
                data-testid="footer-link-contact"
                onClick={() => setActivePolicyModal("contact")}
                className="hover:text-[#007F82] transition cursor-pointer"
              >
                Contact &amp; Support
              </button>
              <button
                type="button"
                data-testid="footer-link-shipping"
                onClick={() => setActivePolicyModal("shipping")}
                className="hover:text-[#007F82] transition cursor-pointer"
              >
                Shipping &amp; Delivery
              </button>
              <button
                type="button"
                data-testid="footer-link-returns"
                onClick={() => setActivePolicyModal("returns")}
                className="hover:text-[#007F82] transition cursor-pointer"
              >
                Returns &amp; Exchanges
              </button>
              <button
                type="button"
                data-testid="footer-link-privacy"
                onClick={() => setActivePolicyModal("privacy")}
                className="hover:text-[#007F82] transition cursor-pointer"
              >
                Privacy Policy
              </button>
              <button
                type="button"
                data-testid="footer-link-terms"
                onClick={() => setActivePolicyModal("terms")}
                className="hover:text-[#007F82] transition cursor-pointer"
              >
                Terms &amp; Conditions
              </button>
            </nav>
            <p className="text-[11px] text-slate-500">
              &copy; {new Date().getFullYear()} ZOODI Collection &bull;{" "}
              {settings.store_location || "Mannarkkad, Kerala"}
            </p>
          </div>
        </footer>
      )}

      <BottomNav
        activeView={activeView}
        cartCount={cartTotals.itemCount}
        onNavigate={handleNavigate}
        onFocusSearch={handleFocusSearch}
      />

      {selectedProduct && (
        <ProductDetailView
          key={selectedProduct.id}
          product={selectedProduct}
          settings={settings}
          events={events}
          allProducts={publishedProducts}
          isFavorite={favorites.includes(selectedProduct.id)}
          onClose={() => {
            setDirectBuyItem(null);
            setSelectedProduct(null);
          }}
          onSelectProduct={(p) => {
            setDirectBuyItem(null);
            setSelectedProduct(p);
          }}
          onToggleFavorite={handleToggleFavorite}
          onAddToCart={handleAddToCart}
          onBuyNow={(product, variant) => {
            const pricing = resolveProductPricing(product, events);
            setDirectBuyItem({
              product,
              quantity: 1,
              selectedOption: variant?.selectedOption ?? product.sizes[0],
              selectedSize: variant?.selectedSize ?? product.sizes[0],
              selectedColor: variant?.selectedColor ?? product.colors[0],
              ...(pricing.isEventOffer && pricing.sellingPrice !== null
                ? {
                    unitPriceOverride: pricing.sellingPrice,
                    eventTitle: pricing.activeEvent?.title,
                  }
                : {}),
            });
          }}
          onShare={(p) => void handleShareProduct(p)}
        />
      )}

      <CheckoutModal
        open={Boolean(directBuyItem)}
        mode="direct"
        items={directBuyItem ? [directBuyItem] : []}
        settings={settings}
        events={events}
        coupons={coupons}
        usedCouponCodes={usedCouponCodes}
        initialCouponCode={appliedCouponCode}
        initialCustomerDetails={customerDetails}
        userEmail={user?.email ?? ""}
        savedAddresses={savedAddresses}
        onSaveAddress={handleSaveAddress}
        onDeleteAddress={handleDeleteAddress}
        onSetDefaultAddress={handleSetDefaultAddress}
        onClose={() => setDirectBuyItem(null)}
        onOrderCreated={handleOrderCreated}
        onContinueShopping={() => {
          setDirectBuyItem(null);
          setSelectedProduct(null);
        }}
        onNotify={showToast}
      />

      <PolicyModal
        type={activePolicyModal}
        settings={settings}
        onClose={() => setActivePolicyModal(null)}
      />

      <FilterDrawer
        open={filterDrawerOpen}
        products={publishedProducts}
        settings={settings}
        searchQuery={searchQuery}
        initialFilters={{
          category: selectedCategory,
          fashionSection: selectedFashionSection,
          subCategories: selectedSubCategories,
          sleeveTypes: selectedSleeveTypes,
          fitTypes: selectedFitTypes,
          brands: selectedBrands,
          concentrations: selectedConcentrations,
          genders: selectedGenders,
          perfumeKeywords: selectedPerfumeKeywords,
          tags: selectedTags,
          inStockOnly,
          sortBy,
        }}
        onClose={() => setFilterDrawerOpen(false)}
        onApply={handleApplyFilterDrawer}
      />

      <Toast toast={toast} />
    </div>
  );
}
