import { useCallback, useEffect, useState } from "react";
import { signInWithPopup, signOut, type User } from "firebase/auth";
import {
  ArrowLeft,
  BarChart3,
  Eye,
  EyeOff,
  LayoutTemplate,
  Lock,
  LogOut,
  Package,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
} from "lucide-react";
import { CONFIG, isAdminUser } from "../config";
import { auth, googleProvider } from "../firebase";
import { fetchAdminProducts, fetchOrders } from "../services/api";
import type {
  AdminTab,
  OrderRecord,
  OrderStatus,
  PaymentStatus,
  Product,
  StorefrontSettings,
} from "../types";
import { mapFirebaseAuthError } from "../utils/authUtils";
import { NotificationOptInCard } from "./NotificationOptInCard";
import { AdminAnalyticsTab } from "./admin/AdminAnalyticsTab";
import { AdminEventsTab } from "./admin/AdminEventsTab";
import { AdminOrdersTab } from "./admin/AdminOrdersTab";
import { AdminProductEditorTab } from "./admin/AdminProductEditorTab";
import { AdminStorefrontTab } from "./admin/AdminStorefrontTab";

interface AdminDashboardProps {
  user: User | null;
  authReady: boolean;
  unlocked: boolean;
  settings: StorefrontSettings;
  onUnlock: () => void;
  onLock: () => void;
  onExitToStore: () => void;
  onSaveSettings: (updates: Partial<StorefrontSettings>) => Promise<void>;
  onStorefrontDataChanged: () => void;
  onNotify: (type: "success" | "error" | "info", text: string) => void;
}

export function AdminDashboard({
  user,
  authReady,
  unlocked,
  settings,
  onUnlock,
  onLock,
  onExitToStore,
  onSaveSettings,
  onStorefrontDataChanged,
  onNotify,
}: AdminDashboardProps) {
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState("");
  const [signingIn, setSigningIn] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>("analytics");
  const [requestedProductId, setRequestedProductId] = useState<string | null>(
    null
  );

  const [adminProducts, setAdminProducts] = useState<Product[]>([]);
  const [adminProductsLoading, setAdminProductsLoading] = useState(false);

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);

  const loadAdminCatalog = useCallback(
    async (options?: { silent?: boolean }) => {
      if (!options?.silent) {
        setAdminProductsLoading(true);
      }
      try {
        const list = await fetchAdminProducts();
        setAdminProducts(list);
      } catch (err) {
        if (!options?.silent) {
          onNotify(
            "error",
            err instanceof Error
              ? err.message
              : "Could not load admin product catalog."
          );
        }
      } finally {
        if (!options?.silent) {
          setAdminProductsLoading(false);
        }
      }
    },
    [onNotify]
  );

  const handlePatchAdminProductLocal = useCallback(
    (productId: string, patch: Partial<Product>) => {
      setAdminProducts((prev) =>
        prev.map((item) =>
          item.id === productId ? { ...item, ...patch } : item
        )
      );
      onStorefrontDataChanged();
    },
    [onStorefrontDataChanged]
  );

  const loadOrders = useCallback(async () => {
    setOrdersLoading(true);
    setOrdersError(null);
    try {
      const list = await fetchOrders();
      setOrders(list);
    } catch (err) {
      setOrdersError(
        err instanceof Error ? err.message : "Could not load orders."
      );
    } finally {
      setOrdersLoading(false);
    }
  }, []);

  const isEmailAuthorized = isAdminUser(user);

  useEffect(() => {
    if (unlocked && isEmailAuthorized) {
      void loadAdminCatalog();
      void loadOrders();
    }
  }, [unlocked, isEmailAuthorized, loadAdminCatalog, loadOrders]);

  const handleGoogleAdminSignIn = async () => {
    setAuthError("");
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
    } finally {
      setSigningIn(false);
    }
  };

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const candidate = password.trim();
    if (
      candidate === CONFIG.ADMIN_PASSWORD ||
      candidate === CONFIG.ADMIN_PIN
    ) {
      setAuthError("");
      setPassword("");
      onUnlock();
      onNotify("success", "Admin dashboard unlocked");
    } else {
      setAuthError("Incorrect admin password. Please try again.");
      setPassword("");
    }
  };

  const handleJumpToProductEdit = (productId: string) => {
    setRequestedProductId(productId);
    setActiveTab("products");
  };

  const handleOrderStatusUpdated = (
    orderId: string,
    status: OrderStatus,
    extras?: { paymentStatus?: PaymentStatus; trackingId?: string }
  ) => {
    setOrders((prev) =>
      prev.map((order) =>
        order.orderId === orderId
          ? {
              ...order,
              status,
              ...(extras?.paymentStatus !== undefined
                ? { paymentStatus: extras.paymentStatus }
                : {}),
              ...(extras?.trackingId !== undefined
                ? { trackingId: extras.trackingId }
                : {}),
            }
          : order
      )
    );
  };

  if (!authReady) {
    return (
      <section className="max-w-sm mx-auto px-4 pt-16 text-center text-sm text-slate-500">
        Checking admin session...
      </section>
    );
  }

  // Enforce Firebase Admin email check BEFORE showing admin unlock or tools
  if (!user || !isEmailAuthorized) {
    return (
      <section
        aria-label="Admin authentication required"
        data-testid="admin-email-gate"
        className="max-w-sm mx-auto px-4 pt-10 pb-28 md:pb-12"
      >
        <div className="bg-white rounded-3xl border border-[#E2E8F0] shadow-sm p-6 sm:p-8 space-y-5 text-center">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#132238] text-white flex items-center justify-center shadow-md">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl font-bold text-[#132238]">
              {!user ? "Admin Sign-In Required" : "Access Restricted"}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
              {!user
                ? "Sign in with your authorized store owner Google account to access the ZOODI Admin Panel."
                : `Signed in as ${user.email || "unknown account"}, which does not have admin access.`}
            </p>
          </div>

          {authError && (
            <p
              role="alert"
              className="text-xs font-semibold text-[#E11D5A] bg-rose-50 border border-rose-200 rounded-xl px-3 py-2"
            >
              {authError}
            </p>
          )}

          {!user ? (
            <button
              type="button"
              disabled={signingIn}
              data-testid="admin-google-signin-btn"
              onClick={() => void handleGoogleAdminSignIn()}
              className="w-full h-11 rounded-xl bg-[#132238] hover:bg-[#1C3150] disabled:opacity-60 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <span>{signingIn ? "Signing in..." : "Sign in with Google"}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void signOut(auth)}
              className="w-full h-11 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-[#E11D5A] text-sm font-bold transition cursor-pointer"
            >
              Sign Out & Switch Account
            </button>
          )}

          <button
            type="button"
            onClick={onExitToStore}
            className="w-full inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#132238] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Return to Storefront</span>
          </button>
        </div>
      </section>
    );
  }

  if (!unlocked) {
    return (
      <section
        aria-label="Admin password login"
        className="max-w-sm mx-auto px-4 pt-10 pb-28 md:pb-12"
      >
        <div className="bg-white rounded-3xl border border-[#E2E8F0] shadow-sm p-6 sm:p-8 space-y-6">
          <div className="text-center space-y-2">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#132238] text-white flex items-center justify-center shadow-md">
              <Lock className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold text-[#132238]">
              Admin Access
            </h1>
            <p className="text-xs sm:text-sm text-slate-500">
              Enter your secret password to open the ZOODI Admin Dashboard.
            </p>
          </div>

          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="admin-secret-password"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Admin Password
              </label>
              <div className="relative">
                <input
                  id="admin-secret-password"
                  type={showPassword ? "text" : "password"}
                  autoFocus
                  required
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setAuthError("");
                  }}
                  placeholder="Enter admin password"
                  className="w-full h-11 pl-3.5 pr-11 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {authError && (
              <p
                role="alert"
                className="text-xs font-semibold text-[#E11D5A] bg-rose-50 border border-rose-200 rounded-xl px-3 py-2"
              >
                {authError}
              </p>
            )}

            <button
              type="submit"
              className="w-full h-11 rounded-xl bg-[#132238] hover:bg-[#1C3150] text-white text-sm font-bold transition active:scale-[0.99] cursor-pointer"
            >
              Unlock Dashboard
            </button>
          </form>

          <button
            type="button"
            onClick={onExitToStore}
            className="w-full inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#132238] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Return to Storefront</span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="ZOODI Admin Dashboard"
      className="max-w-5xl mx-auto px-3 sm:px-6 pt-3 pb-28 md:pb-12 space-y-5"
    >
      {/* Top Header */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E2E8F0]">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#F1F5F9] text-[#132238] flex items-center justify-center shrink-0">
            <Lock className="w-4 h-4" />
          </div>
          <h1 className="text-lg sm:text-xl font-bold text-[#132238] truncate">
            ZOODI Admin Panel
          </h1>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onExitToStore}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600 transition cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Store</span>
          </button>
          <button
            type="button"
            onClick={onLock}
            aria-label="Lock and exit admin panel"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white hover:bg-slate-50 text-xs font-semibold text-[#132238] transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Lock</span>
          </button>
        </div>
      </div>

      {/* 5 Clean Admin Tabs */}
      <div
        role="tablist"
        aria-label="Admin sections"
        className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 p-1 bg-slate-100 rounded-2xl border border-[#E2E8F0]"
      >
        <button
          role="tab"
          type="button"
          aria-selected={activeTab === "analytics"}
          onClick={() => setActiveTab("analytics")}
          className={`h-10 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap px-2 ${
            activeTab === "analytics"
              ? "bg-[#132238] text-white shadow-xs"
              : "text-slate-600 hover:text-[#132238]"
          }`}
        >
          <BarChart3 className="w-4 h-4 shrink-0" />
          <span>Analytics</span>
        </button>

        <button
          role="tab"
          type="button"
          aria-selected={activeTab === "products"}
          onClick={() => setActiveTab("products")}
          className={`h-10 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap px-2 ${
            activeTab === "products"
              ? "bg-[#009B9E] text-white shadow-xs"
              : "text-slate-600 hover:text-[#132238]"
          }`}
        >
          <Package className="w-4 h-4 shrink-0" />
          <span>Products</span>
        </button>

        <button
          role="tab"
          type="button"
          aria-selected={activeTab === "events"}
          onClick={() => setActiveTab("events")}
          data-testid="admin-tab-events"
          className={`h-10 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap px-2 ${
            activeTab === "events"
              ? "bg-[#E11D5A] text-white shadow-xs"
              : "text-slate-600 hover:text-[#132238]"
          }`}
        >
          <Sparkles className="w-4 h-4 shrink-0" />
          <span>Events &amp; Offers</span>
        </button>

        <button
          role="tab"
          type="button"
          aria-selected={activeTab === "storefront"}
          onClick={() => setActiveTab("storefront")}
          className={`h-10 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap px-2 ${
            activeTab === "storefront"
              ? "bg-[#009B9E] text-white shadow-xs"
              : "text-slate-600 hover:text-[#132238]"
          }`}
        >
          <LayoutTemplate className="w-4 h-4 shrink-0" />
          <span>Storefront</span>
        </button>

        <button
          role="tab"
          type="button"
          aria-selected={activeTab === "orders"}
          onClick={() => setActiveTab("orders")}
          className={`h-10 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap px-2 ${
            activeTab === "orders"
              ? "bg-[#132238] text-white shadow-xs"
              : "text-slate-600 hover:text-[#132238]"
          }`}
        >
          <ShoppingBag className="w-4 h-4 shrink-0" />
          <span>Orders{orders.length > 0 ? ` (${orders.length})` : ""}</span>
        </button>
      </div>

      {/* Active Tab Content */}
      {activeTab === "analytics" && (
        <AdminAnalyticsTab
          products={adminProducts}
          orders={orders}
          ordersLoading={ordersLoading || adminProductsLoading}
          onRefreshAll={() => {
            void loadAdminCatalog();
            void loadOrders();
          }}
          onEditProduct={handleJumpToProductEdit}
        />
      )}

      {activeTab === "products" && (
        <AdminProductEditorTab
          catalogProducts={adminProducts}
          settings={settings}
          requestedProductId={requestedProductId}
          onClearRequestedProduct={() => setRequestedProductId(null)}
          onSaved={async (options) => {
            await loadAdminCatalog(options);
            onStorefrontDataChanged();
          }}
          onSaveSettings={onSaveSettings}
          onPatchProductLocal={handlePatchAdminProductLocal}
          onNotify={onNotify}
        />
      )}

      {activeTab === "events" && (
        <AdminEventsTab
          products={adminProducts}
          settings={settings}
          onSaveSettings={onSaveSettings}
          onPatchProductLocal={handlePatchAdminProductLocal}
          onProductsChanged={async () => {
            await loadAdminCatalog({ silent: true });
            onStorefrontDataChanged();
          }}
          onNotify={onNotify}
        />
      )}

      {activeTab === "storefront" && (
        <AdminStorefrontTab
          settings={settings}
          onSaveSettings={onSaveSettings}
          onNotify={onNotify}
        />
      )}

      {activeTab === "orders" && (
        <div className="space-y-4">
          <NotificationOptInCard
            userEmail={user.email}
            title="New Order Alerts"
            description="Enable push notifications on this device to get alerted immediately when a customer places an order."
            compact
            onNotify={onNotify}
          />
          <AdminOrdersTab
            orders={orders}
            loading={ordersLoading}
            error={ordersError}
            onRefresh={() => void loadOrders()}
            onOrderStatusUpdated={handleOrderStatusUpdated}
            onNotify={onNotify}
          />
        </div>
      )}

      {/* Bottom connection indicator */}
      <p className="flex items-center justify-center gap-2 text-xs text-slate-500 font-medium pt-2">
        <span
          aria-hidden="true"
          className="w-2 h-2 rounded-full bg-emerald-500 shrink-0"
        />
        <span>Connected to Google Sheet &bull; API Active</span>
      </p>
    </section>
  );
}
