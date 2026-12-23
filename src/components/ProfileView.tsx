import { useCallback, useEffect, useState } from "react";
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import {
  Heart,
  Loader2,
  LogOut,
  MapPin,
  RefreshCw,
  Save,
  ShoppingBag,
  User as UserIcon,
} from "lucide-react";
import { auth, googleProvider } from "../firebase";
import { fetchOrders } from "../services/api";
import type { CustomerDetails, OrderRecord, Product } from "../types";
import {
  filterCustomerOrders,
  getUserInitials,
  mapFirebaseAuthError,
} from "../utils/authUtils";
import { formatINR } from "../utils/productUtils";
import { InstallAppCard } from "./InstallAppCard";
import { ProductVisual } from "./ProductVisual";

interface ProfileViewProps {
  user: User | null;
  authReady: boolean;
  savedDetails: CustomerDetails;
  favorites: string[];
  localOrderIds: string[];
  products: Product[];
  onSaveDetails: (details: CustomerDetails) => void;
  onOpenProduct: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onNotify: (type: "success" | "error" | "info", text: string) => void;
}

type AuthMode = "signin" | "signup";

export function ProfileView({
  user,
  authReady,
  savedDetails,
  favorites,
  localOrderIds,
  products,
  onSaveDetails,
  onOpenProduct,
  onAddToCart,
  onNotify,
}: ProfileViewProps) {
  const [authMode, setAuthMode] = useState<AuthMode>("signin");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [authError, setAuthError] = useState("");

  const [detailsForm, setDetailsForm] = useState<CustomerDetails>(savedDetails);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);

  useEffect(() => {
    setDetailsForm({
      name: savedDetails.name || user?.displayName || "",
      phone: savedDetails.phone || "",
      address: savedDetails.address || "",
    });
  }, [savedDetails, user]);

  const loadMyOrders = useCallback(async () => {
    if (!user) return;
    setOrdersLoading(true);
    try {
      const all = await fetchOrders();
      const matched = filterCustomerOrders(
        all,
        savedDetails.phone,
        localOrderIds
      );
      setOrders(matched);
    } catch {
      setOrders([]);
    } finally {
      setOrdersLoading(false);
    }
  }, [user, savedDetails.phone, localOrderIds]);

  useEffect(() => {
    if (user) {
      void loadMyOrders();
    }
  }, [user, loadMyOrders]);

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setSubmitting(true);

    try {
      if (authMode === "signup") {
        const name = fullName.trim();
        if (!name) {
          setAuthError("Please enter your full name.");
          setSubmitting(false);
          return;
        }
        const credential = await createUserWithEmailAndPassword(
          auth,
          email.trim(),
          password
        );
        await updateProfile(credential.user, { displayName: name });
        onSaveDetails({ ...savedDetails, name });
        onNotify("success", `Welcome to ZOODI, ${name}!`);
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
        onNotify("success", "Signed in successfully");
      }
      setPassword("");
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthError("");
    setSubmitting(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      onNotify(
        "success",
        `Welcome, ${result.user.displayName || result.user.email || "back"}!`
      );
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async () => {
    const trimmed = email.trim();
    if (!trimmed) {
      setAuthError("Enter your email address above first to reset your password.");
      return;
    }
    setAuthError("");
    setSubmitting(true);
    try {
      await sendPasswordResetEmail(auth, trimmed);
      onNotify("success", "Password reset link sent to your email.");
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      onNotify("info", "Signed out of your account");
    } catch (err) {
      onNotify("error", mapFirebaseAuthError(err));
    }
  };

  const handleSaveAddress = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveDetails({
      name: detailsForm.name.trim(),
      phone: detailsForm.phone.trim(),
      address: detailsForm.address.trim(),
    });
    onNotify("success", "Delivery details saved to your profile");
  };

  const favoriteProducts = products.filter((p) => favorites.includes(p.id));

  if (!authReady) {
    return (
      <section className="max-w-md mx-auto px-4 py-20 text-center">
        <Loader2 className="w-6 h-6 animate-spin text-[#009B9E] mx-auto" />
      </section>
    );
  }

  // Signed-out Auth View
  if (!user) {
    return (
      <section
        aria-label="Customer sign in"
        className="max-w-md mx-auto px-4 pt-6 pb-28 md:pb-14 space-y-4"
      >
        <div className="bg-white rounded-3xl border border-[#E2E8F0] shadow-sm p-6 sm:p-8 space-y-5">
          <div className="text-center space-y-2">
            <div className="w-13 h-13 mx-auto rounded-2xl bg-[#E6F6F6] text-[#009B9E] flex items-center justify-center">
              <UserIcon className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold text-[#132238]">
              {authMode === "signin" ? "Welcome Back" : "Create Account"}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500">
              Sign in to save your delivery details, favorites, and track orders.
            </p>
          </div>

          {/* Mode Tabs */}
          <div
            role="tablist"
            aria-label="Authentication mode"
            className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl border border-[#E2E8F0]"
          >
            <button
              role="tab"
              type="button"
              aria-selected={authMode === "signin"}
              onClick={() => {
                setAuthMode("signin");
                setAuthError("");
              }}
              className={`h-9 rounded-lg text-xs font-bold transition cursor-pointer ${
                authMode === "signin"
                  ? "bg-white text-[#132238] shadow-xs"
                  : "text-slate-500 hover:text-[#132238]"
              }`}
            >
              Sign In
            </button>
            <button
              role="tab"
              type="button"
              aria-selected={authMode === "signup"}
              onClick={() => {
                setAuthMode("signup");
                setAuthError("");
              }}
              className={`h-9 rounded-lg text-xs font-bold transition cursor-pointer ${
                authMode === "signup"
                  ? "bg-white text-[#132238] shadow-xs"
                  : "text-slate-500 hover:text-[#132238]"
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={(e) => void handleEmailAuth(e)} className="space-y-3.5">
            {authMode === "signup" && (
              <div>
                <label
                  htmlFor="auth-fullname"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Full Name
                </label>
                <input
                  id="auth-fullname"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your name"
                  className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Password
                </label>
                {authMode === "signin" && (
                  <button
                    type="button"
                    onClick={() => void handleForgotPassword()}
                    className="text-xs font-semibold text-[#009B9E] hover:text-[#007F82] cursor-pointer"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <input
                id="auth-password"
                type="password"
                required
                minLength={6}
                autoComplete={
                  authMode === "signup" ? "new-password" : "current-password"
                }
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  authMode === "signup" ? "At least 6 characters" : "Enter password"
                }
                className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
              />
            </div>

            {authError && (
              <p
                role="alert"
                className="text-xs font-semibold text-[#E11D5A] bg-rose-50 border border-rose-200 rounded-xl px-3 py-2.5 leading-snug"
              >
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 rounded-xl bg-[#132238] hover:bg-[#1C3150] disabled:opacity-60 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition cursor-pointer"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{authMode === "signin" ? "Sign In" : "Create Account"}</span>
            </button>
          </form>

          <div className="relative py-1">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-[#E2E8F0]" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="bg-white px-3 text-slate-400 font-medium">
                or
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleGoogleSignIn()}
            className="w-full h-11 rounded-xl bg-white hover:bg-slate-50 border border-[#CBD5E1] text-[#132238] text-sm font-semibold inline-flex items-center justify-center gap-2.5 transition cursor-pointer disabled:opacity-60"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            <span>Continue with Google</span>
          </button>
        </div>

        <InstallAppCard />
      </section>
    );
  }

  // Signed-in Customer Profile View
  const initials = getUserInitials(user.displayName, user.email);

  return (
    <section
      aria-label="Customer profile"
      className="max-w-4xl mx-auto px-3 sm:px-6 pt-4 pb-28 md:pb-14 space-y-5"
    >
      {/* Profile Hero Header */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-4 min-w-0">
          {user.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.displayName || "Customer avatar"}
              referrerPolicy="no-referrer"
              className="w-14 h-14 rounded-full object-cover border border-[#E2E8F0] shrink-0"
            />
          ) : (
            <div className="w-14 h-14 rounded-full bg-slate-900 text-white font-semibold text-base flex items-center justify-center shrink-0">
              {initials || <UserIcon className="w-6 h-6" aria-hidden="true" />}
            </div>
          )}
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold text-[#132238] truncate">
              {user.displayName || "ZOODI Customer"}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 truncate">
              {user.email}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleSignOut()}
          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-[#E2E8F0] bg-white hover:bg-rose-50 hover:border-rose-200 hover:text-[#E11D5A] text-xs font-semibold text-[#132238] transition cursor-pointer shrink-0"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>

      <InstallAppCard />

      {/* Saved Delivery Details + Order History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <form
          onSubmit={handleSaveAddress}
          className="lg:col-span-5 bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-5 space-y-3.5"
        >
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-[#009B9E]" aria-hidden="true" />
            <h2 className="text-sm font-bold text-[#132238]">
              Saved Delivery Details
            </h2>
          </div>

          <div>
            <label
              htmlFor="profile-name"
              className="block text-xs font-semibold text-slate-600 mb-1"
            >
              Full Name
            </label>
            <input
              id="profile-name"
              type="text"
              value={detailsForm.name}
              onChange={(e) =>
                setDetailsForm((prev) => ({ ...prev, name: e.target.value }))
              }
              className="w-full h-10 px-3 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
            />
          </div>

          <div>
            <label
              htmlFor="profile-phone"
              className="block text-xs font-semibold text-slate-600 mb-1"
            >
              Phone Number
            </label>
            <input
              id="profile-phone"
              type="tel"
              value={detailsForm.phone}
              onChange={(e) =>
                setDetailsForm((prev) => ({ ...prev, phone: e.target.value }))
              }
              placeholder="+91 XXXXX XXXXX"
              className="w-full h-10 px-3 rounded-xl border border-[#CBD5E1] text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
            />
          </div>

          <div>
            <label
              htmlFor="profile-address"
              className="block text-xs font-semibold text-slate-600 mb-1"
            >
              Default Address
            </label>
            <textarea
              id="profile-address"
              rows={3}
              value={detailsForm.address}
              onChange={(e) =>
                setDetailsForm((prev) => ({ ...prev, address: e.target.value }))
              }
              placeholder="House / Street, City, State, Pincode"
              className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:ring-2 focus:ring-[#009B9E] resize-none"
            />
          </div>

          <button
            type="submit"
            className="w-full h-10 rounded-xl bg-[#009B9E] hover:bg-[#007F82] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>Save Delivery Details</span>
          </button>
        </form>

        <div className="lg:col-span-7 bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-[#009B9E]" aria-hidden="true" />
              <h2 className="text-sm font-bold text-[#132238]">
                My Orders ({orders.length})
              </h2>
            </div>
            <button
              type="button"
              onClick={() => void loadMyOrders()}
              disabled={ordersLoading}
              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-[#E2E8F0] text-xs font-semibold text-[#132238] hover:border-[#009B9E] cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${ordersLoading ? "animate-spin" : ""}`}
              />
              <span>Refresh</span>
            </button>
          </div>

          {ordersLoading ? (
            <div className="py-8 text-center">
              <Loader2 className="w-5 h-5 animate-spin text-[#009B9E] mx-auto" />
            </div>
          ) : orders.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#CBD5E1] px-4 py-8 text-center space-y-1">
              <p className="text-sm font-semibold text-[#132238]">
                No orders matched yet
              </p>
              <p className="text-xs text-slate-500">
                Orders placed from this device or matching your saved phone number will appear here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#E2E8F0]">
              {orders.map((order) => (
                <div key={order.orderId} className="py-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#132238] tabular-nums">
                      {order.orderId}
                    </span>
                    <span className="text-xs font-semibold text-[#007F82] bg-[#E6F6F6] px-2 py-0.5 rounded-md">
                      {order.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">{order.itemsSummary}</p>
                  <div className="flex items-center justify-between text-xs pt-0.5">
                    <span className="text-slate-400">{order.date}</span>
                    <span className="font-bold text-[#132238] tabular-nums">
                      {formatINR(order.total)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Saved Favorites */}
      <div
        id="saved-favorites"
        className="bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-5 space-y-3 scroll-mt-20"
      >
        <div className="flex items-center gap-2">
          <Heart className="w-4 h-4 text-[#E11D5A]" aria-hidden="true" />
          <h2 className="text-sm font-bold text-[#132238]">
            Saved Favorites ({favoriteProducts.length})
          </h2>
        </div>

        {favoriteProducts.length === 0 ? (
          <p className="text-xs text-slate-500 py-3">
            Tap the heart icon on any product to save it here for quick shopping.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {favoriteProducts.map((product) => (
              <div
                key={product.id}
                className="flex items-center gap-3 p-2.5 rounded-xl border border-[#E2E8F0] hover:border-[#009B9E] transition"
              >
                <button
                  type="button"
                  onClick={() => onOpenProduct(product)}
                  className="w-14 h-14 rounded-lg overflow-hidden shrink-0 border border-[#E2E8F0] cursor-pointer"
                >
                  <ProductVisual
                    product={product}
                    alt={product.name}
                    className="w-full h-full"
                  />
                </button>
                <div className="flex-1 min-w-0">
                  <button
                    type="button"
                    onClick={() => onOpenProduct(product)}
                    className="text-xs font-semibold text-[#132238] truncate block w-full text-left cursor-pointer hover:text-[#009B9E]"
                  >
                    {product.name}
                  </button>
                  <p className="text-xs font-bold text-[#132238] tabular-nums mt-0.5">
                    {formatINR(product.effectivePrice)}
                  </p>
                  <button
                    type="button"
                    onClick={() => onAddToCart(product)}
                    className="mt-1 text-[11px] font-bold text-[#009B9E] hover:text-[#007F82] cursor-pointer"
                  >
                    + Add to Cart
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
