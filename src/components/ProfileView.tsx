import { useEffect, useState } from "react";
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
  Printer,
  Save,
  ShieldCheck,
  ShoppingBag,
  Truck,
  Undo2,
  User as UserIcon,
  XCircle,
} from "lucide-react";
import { isAdminUser } from "../config";
import { auth, googleProvider } from "../firebase";
import { updateOrderStatus } from "../services/api";
import { updateOrderInFirestore } from "../services/userFirestore";
import type {
  CustomerDetails,
  OrderRecord,
  OrderStatus,
  Product,
  SavedAddress,
  StorefrontSettings,
} from "../types";
import {
  getUserInitials,
  mapFirebaseAuthError,
} from "../utils/authUtils";
import { buildWhatsAppSupportUrl } from "../utils/offersUtils";
import { formatINR } from "../utils/productUtils";
import { InstallAppCard } from "./InstallAppCard";
import { NotificationOptInCard } from "./NotificationOptInCard";
import { ProductVisual } from "./ProductVisual";
import { SavedAddressesManager } from "./SavedAddressesManager";
import { WhatsAppIcon } from "./WhatsAppIcon";

interface ProfileViewProps {
  user: User | null;
  authReady: boolean;
  savedDetails: CustomerDetails;
  savedAddresses: SavedAddress[];
  favorites: string[];
  myOrders: OrderRecord[];
  myOrdersLoading: boolean;
  products: Product[];
  settings?: StorefrontSettings;
  onSaveDetails: (details: CustomerDetails) => void | Promise<void>;
  onSaveAddress: (
    address: Omit<SavedAddress, "id" | "updatedAt"> & { id?: string }
  ) => Promise<void>;
  onDeleteAddress: (id: string) => Promise<void>;
  onSetDefaultAddress: (id: string) => Promise<void>;
  onBeforeSignOut: () => void;
  onOpenProduct: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onOpenAdmin?: () => void;
  onNotify: (type: "success" | "error" | "info", text: string) => void;
}

type AuthMode = "signin" | "signup";

const ORDER_STATUS_BADGE: Record<OrderStatus, string> = {
  Pending: "bg-amber-50 text-amber-800 border-amber-200",
  Confirmed: "bg-[#E6F6F6] text-[#007F82] border-[#009B9E]/30",
  Packed: "bg-indigo-50 text-indigo-800 border-indigo-200",
  Shipped: "bg-sky-50 text-sky-800 border-sky-200",
  "Out for Delivery": "bg-teal-50 text-teal-800 border-teal-200",
  Delivered: "bg-emerald-50 text-emerald-800 border-emerald-200",
  Cancelled: "bg-rose-50 text-[#E11D5A] border-rose-200",
  "Return Requested": "bg-amber-50 text-amber-800 border-amber-300",
  Returned: "bg-slate-100 text-slate-700 border-slate-300",
};

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function printOrderInvoice(
  order: OrderRecord,
  settings?: StorefrontSettings
): void {
  const storeLocation = settings?.store_location || "Mannarkkad, Kerala";
  const supportWa = settings?.support_whatsapp || "";
  const supportEmail = settings?.support_email || "";
  const deliveryText =
    order.deliveryCharge > 0 ? formatINR(order.deliveryCharge) : "FREE";

  const html = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Invoice ${escapeHtml(order.orderId)} - ZOODI Collection</title>
    <style>
      body { font-family: Arial, sans-serif; color: #132238; padding: 32px; max-width: 720px; margin: 0 auto; }
      .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #009B9E; padding-bottom: 16px; margin-bottom: 24px; }
      .brand { font-size: 24px; font-weight: 800; letter-spacing: 0.04em; color: #009B9E; }
      .sub { font-size: 12px; color: #475569; margin-top: 4px; }
      .box { background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 10px; padding: 14px 16px; margin-bottom: 18px; font-size: 13px; line-height: 1.5; }
      table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 13px; }
      th, td { text-align: left; padding: 10px 8px; border-bottom: 1px solid #E2E8F0; }
      th { background: #F1F5F9; font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; color: #475569; }
      .totals { margin-top: 16px; width: 260px; margin-left: auto; font-size: 13px; }
      .totals div { display: flex; justify-content: space-between; padding: 4px 0; }
      .grand { font-size: 16px; font-weight: 800; border-top: 2px solid #132238; padding-top: 8px; margin-top: 6px; }
      .footer { margin-top: 32px; text-align: center; font-size: 11px; color: #64748B; }
    </style>
  </head>
  <body>
    <div class="header">
      <div>
        <div class="brand">ZOODI COLLECTION</div>
        <div class="sub">${escapeHtml(storeLocation)}${supportEmail ? ` • ${escapeHtml(supportEmail)}` : ""}${supportWa ? ` • +${escapeHtml(supportWa.replace(/\D/g, ""))}` : ""}</div>
      </div>
      <div style="text-align:right;font-size:13px;">
        <div style="font-weight:800;font-size:16px;">INVOICE</div>
        <div>Order ID: <strong>${escapeHtml(order.orderId)}</strong></div>
        <div>Date: ${escapeHtml(order.date || "—")}</div>
        <div>Status: ${escapeHtml(order.status)}</div>
      </div>
    </div>
    <div class="box">
      <strong>Customer &amp; Delivery Address</strong><br/>
      ${escapeHtml(order.customerName || "Customer")}<br/>
      Phone: ${escapeHtml(order.phone || "—")}${order.customerEmail ? ` • Email: ${escapeHtml(order.customerEmail)}` : ""}<br/>
      ${escapeHtml(order.address || "—")}${order.pinCode ? ` - ${escapeHtml(order.pinCode)}` : ""}
    </div>
    <table>
      <thead>
        <tr>
          <th>Items Ordered</th>
          <th style="text-align:right;">Payment</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>${escapeHtml(order.itemsSummary || "Order items")}</td>
          <td style="text-align:right;">${escapeHtml(order.paymentMethod || "COD")} (${escapeHtml(order.paymentStatus)})</td>
        </tr>
      </tbody>
    </table>
    <div class="totals">
      <div><span>Delivery Charge</span><strong>${escapeHtml(deliveryText)}</strong></div>
      <div class="grand"><span>Grand Total</span><span>${escapeHtml(formatINR(order.total))}</span></div>
    </div>
    <div class="footer">Thank you for shopping with ZOODI Collection!</div>
  </body>
</html>`;

  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.setAttribute("aria-hidden", "true");
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (doc) {
    doc.open();
    doc.write(html);
    doc.close();
    window.setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } finally {
        window.setTimeout(() => {
          iframe.remove();
        }, 1200);
      }
    }, 150);
  } else {
    iframe.remove();
  }
}

export function ProfileView({
  user,
  authReady,
  savedDetails,
  savedAddresses,
  favorites,
  myOrders,
  myOrdersLoading,
  products,
  settings,
  onSaveDetails,
  onSaveAddress,
  onDeleteAddress,
  onSetDefaultAddress,
  onBeforeSignOut,
  onOpenProduct,
  onAddToCart,
  onOpenAdmin,
  onNotify,
}: ProfileViewProps) {
  const [authMode, setAuthMode] = useState<AuthMode>("signin");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [authError, setAuthError] = useState("");

  const [profileName, setProfileName] = useState(savedDetails.name || "");
  const [profilePhone, setProfilePhone] = useState(savedDetails.phone || "");
  const [profileAltPhone, setProfileAltPhone] = useState(
    savedDetails.alternatePhone || ""
  );
  const [savingProfile, setSavingProfile] = useState(false);

  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [confirmReturnId, setConfirmReturnId] = useState<string | null>(null);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);

  useEffect(() => {
    setProfileName(savedDetails.name || user?.displayName || "");
    setProfilePhone(savedDetails.phone || "");
    setProfileAltPhone(savedDetails.alternatePhone || "");
  }, [savedDetails.name, savedDetails.phone, savedDetails.alternatePhone, user?.uid, user?.displayName]);

  const handleSaveProfileDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingProfile(true);
    try {
      const nextName = profileName.trim();
      if (nextName && nextName !== (user.displayName ?? "")) {
        try {
          await updateProfile(user, { displayName: nextName });
        } catch {
          // Keep Firestore profile synced even if Auth displayName update fails
        }
      }
      await onSaveDetails({
        ...savedDetails,
        name: nextName,
        email: savedDetails.email || user.email || "",
        phone: profilePhone.trim(),
        alternatePhone: profileAltPhone.trim(),
      });
      onNotify("success", "Profile details saved.");
    } catch (err) {
      onNotify(
        "error",
        err instanceof Error ? err.message : "Could not save profile details."
      );
    } finally {
      setSavingProfile(false);
    }
  };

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
      onBeforeSignOut();
      setFullName("");
      setEmail("");
      setPassword("");
      setConfirmCancelId(null);
      setConfirmReturnId(null);
      setAuthError("");
      await signOut(auth);
      onNotify("info", "Signed out of your account");
    } catch (err) {
      onNotify("error", mapFirebaseAuthError(err));
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    setUpdatingOrderId(orderId);
    try {
      await updateOrderStatus(orderId, "Cancelled");
      await updateOrderInFirestore(orderId, { status: "Cancelled" });
      setConfirmCancelId(null);
      onNotify("success", `Order ${orderId} cancelled.`);
    } catch (err) {
      onNotify(
        "error",
        err instanceof Error ? err.message : "Could not cancel order."
      );
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleRequestReturn = async (orderId: string) => {
    setUpdatingOrderId(orderId);
    try {
      await updateOrderStatus(orderId, "Return Requested");
      await updateOrderInFirestore(orderId, { status: "Return Requested" });
      setConfirmReturnId(null);
      onNotify("success", `Return requested for ${orderId}.`);
    } catch (err) {
      onNotify(
        "error",
        err instanceof Error ? err.message : "Could not request return."
      );
    } finally {
      setUpdatingOrderId(null);
    }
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
              Sign in to save your delivery addresses, favorites, and track orders.
            </p>
          </div>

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
        <NotificationOptInCard onNotify={onNotify} />
      </section>
    );
  }

  const initials = getUserInitials(user.displayName, user.email);

  return (
    <section
      aria-label="Customer profile"
      className="max-w-5xl mx-auto px-3 sm:px-6 pt-4 pb-28 md:pb-14 space-y-5"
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

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {isAdminUser(user) && onOpenAdmin && (
            <button
              type="button"
              data-testid="profile-admin-panel-btn"
              onClick={onOpenAdmin}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-[#132238] hover:bg-[#1C3150] text-white text-xs font-semibold transition cursor-pointer shrink-0 shadow-xs"
            >
              <ShieldCheck className="w-4 h-4 text-[#2DD4BF]" aria-hidden="true" />
              <span>Admin Panel</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-[#E2E8F0] bg-white hover:bg-rose-50 hover:border-rose-200 hover:text-[#E11D5A] text-xs font-semibold text-[#132238] transition cursor-pointer shrink-0"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      <InstallAppCard />
      <NotificationOptInCard userEmail={user.email} onNotify={onNotify} />

      {/* Editable Profile Details */}
      <form
        onSubmit={(e) => void handleSaveProfileDetails(e)}
        data-testid="profile-details-form"
        className="bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-5 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <UserIcon className="w-4 h-4 text-[#009B9E]" aria-hidden="true" />
            <h2 className="text-sm font-bold text-[#132238]">Profile Details</h2>
          </div>
          <button
            type="submit"
            disabled={savingProfile}
            data-testid="profile-save-btn"
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#132238] hover:bg-[#1C3150] disabled:opacity-60 text-white text-xs font-semibold transition cursor-pointer"
          >
            {savingProfile ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            <span>{savingProfile ? "Saving..." : "Save"}</span>
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label
              htmlFor="profile-display-name"
              className="block text-[11px] font-semibold text-slate-600 mb-1"
            >
              Display Name
            </label>
            <input
              id="profile-display-name"
              type="text"
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              placeholder="Your name"
              className="w-full h-9 px-3 rounded-xl border border-[#CBD5E1] text-xs focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
            />
          </div>
          <div>
            <label
              htmlFor="profile-phone"
              className="block text-[11px] font-semibold text-slate-600 mb-1"
            >
              Phone Number
            </label>
            <input
              id="profile-phone"
              type="tel"
              value={profilePhone}
              onChange={(e) => setProfilePhone(e.target.value)}
              placeholder="10-digit mobile"
              className="w-full h-9 px-3 rounded-xl border border-[#CBD5E1] text-xs tabular-nums focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
            />
          </div>
          <div>
            <label
              htmlFor="profile-alt-phone"
              className="block text-[11px] font-semibold text-slate-600 mb-1"
            >
              Alternate Phone
            </label>
            <input
              id="profile-alt-phone"
              type="tel"
              value={profileAltPhone}
              onChange={(e) => setProfileAltPhone(e.target.value)}
              placeholder="Optional backup number"
              className="w-full h-9 px-3 rounded-xl border border-[#CBD5E1] text-xs tabular-nums focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
            />
          </div>
        </div>
      </form>

      {/* Saved Addresses Manager + My Orders */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-5">
          <SavedAddressesManager
            addresses={savedAddresses}
            defaultName={savedDetails.name || user.displayName || ""}
            defaultPhone={savedDetails.phone || ""}
            mode="manage"
            onSaveAddress={onSaveAddress}
            onDeleteAddress={onDeleteAddress}
            onSetDefaultAddress={onSetDefaultAddress}
            onNotify={onNotify}
          />
        </div>

        <div className="lg:col-span-7 bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-[#009B9E]" aria-hidden="true" />
              <h2 className="text-sm font-bold text-[#132238]">
                My Orders ({myOrders.length})
              </h2>
            </div>
            <span className="text-[11px] font-semibold text-[#007F82] bg-[#E6F6F6] border border-[#009B9E]/20 rounded-md px-2 py-0.5">
              Live Sync
            </span>
          </div>

          {myOrdersLoading ? (
            <div className="py-8 text-center">
              <Loader2 className="w-5 h-5 animate-spin text-[#009B9E] mx-auto" />
            </div>
          ) : myOrders.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#CBD5E1] px-4 py-8 text-center space-y-1">
              <p className="text-sm font-semibold text-[#132238]">
                No orders yet
              </p>
              <p className="text-xs text-slate-500">
                Orders placed while signed in to this account appear here automatically across devices.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {myOrders.map((order) => (
                <div
                  key={order.orderId}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-[#132238] tabular-nums">
                        {order.orderId}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {order.date}
                      </span>
                    </div>
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${
                        ORDER_STATUS_BADGE[order.status]
                      }`}
                    >
                      {order.status}
                    </span>
                  </div>

                  <p className="text-xs font-medium text-[#132238] leading-snug">
                    {order.itemsSummary}
                  </p>

                  <div className="flex items-center justify-between flex-wrap gap-2 text-[11px] text-slate-600">
                    <span>
                      Payment:{" "}
                      <strong className="text-[#132238]">
                        {order.paymentMethod || "COD"}
                      </strong>{" "}
                      ({order.paymentStatus})
                    </span>
                    <span className="tabular-nums">
                      Delivery:{" "}
                      <strong>
                        {order.deliveryCharge > 0
                          ? formatINR(order.deliveryCharge)
                          : "FREE"}
                      </strong>
                    </span>
                  </div>

                  {order.trackingId && (
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#007F82] bg-[#E6F6F6] border border-[#009B9E]/25 rounded-lg px-2.5 py-1.5">
                      <Truck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span className="break-all">
                        Tracking: {order.trackingId}
                      </span>
                    </div>
                  )}

                  <div className="pt-1.5 border-t border-[#E2E8F0] flex items-center justify-between text-xs">
                    <span className="text-slate-500 font-medium">Grand Total</span>
                    <span className="text-sm font-extrabold text-[#132238] tabular-nums">
                      {formatINR(order.total)}
                    </span>
                  </div>

                  {/* Customer Order Actions */}
                  <div className="pt-2 border-t border-[#E2E8F0] space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        data-testid={`print-invoice-btn-${order.orderId}`}
                        onClick={() => printOrderInvoice(order, settings)}
                        className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-[#CBD5E1] bg-white hover:border-[#009B9E] text-[11px] font-semibold text-[#132238] cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5 text-[#009B9E]" aria-hidden="true" />
                        <span>Print / Save Invoice</span>
                      </button>

                      {order.status === "Pending" && confirmCancelId !== order.orderId && (
                        <button
                          type="button"
                          data-testid={`cancel-order-btn-${order.orderId}`}
                          onClick={() => {
                            setConfirmCancelId(order.orderId);
                            setConfirmReturnId(null);
                          }}
                          className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-[11px] font-semibold text-[#E11D5A] cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Cancel Order</span>
                        </button>
                      )}

                      {order.status === "Delivered" && confirmReturnId !== order.orderId && (
                        <button
                          type="button"
                          data-testid={`return-order-btn-${order.orderId}`}
                          onClick={() => {
                            setConfirmReturnId(order.orderId);
                            setConfirmCancelId(null);
                          }}
                          className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 text-[11px] font-semibold text-amber-800 cursor-pointer"
                        >
                          <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Request Return / Exchange</span>
                        </button>
                      )}
                    </div>

                    {confirmCancelId === order.orderId && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs">
                        <span className="font-semibold text-[#9F1239]">
                          Cancel order {order.orderId}?
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={updatingOrderId === order.orderId}
                            onClick={() => void handleCancelOrder(order.orderId)}
                            className="h-7 px-2.5 rounded-md bg-[#E11D5A] hover:bg-[#BE123C] text-white font-bold text-[11px] cursor-pointer disabled:opacity-60"
                          >
                            {updatingOrderId === order.orderId ? "Cancelling..." : "Yes, Cancel"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmCancelId(null)}
                            className="h-7 px-2.5 rounded-md bg-white border border-[#CBD5E1] text-slate-700 font-semibold text-[11px] cursor-pointer"
                          >
                            Keep
                          </button>
                        </div>
                      </div>
                    )}

                    {confirmReturnId === order.orderId && (
                      <div className="space-y-2 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2.5 text-xs">
                        <p className="font-semibold text-amber-900">
                          Need a return or size exchange for {order.orderId}?
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                          <a
                            href={buildWhatsAppSupportUrl(
                              { support_whatsapp: settings?.support_whatsapp ?? "" },
                              `Hi ZOODI Collection! I'd like to request a return / exchange for Order ID: ${order.orderId} (${order.itemsSummary}).`
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md bg-[#009B9E] hover:bg-[#007F82] text-white font-bold text-[11px]"
                          >
                            <WhatsAppIcon className="w-3 h-3" />
                            <span>Chat on WhatsApp</span>
                          </a>
                          <button
                            type="button"
                            disabled={updatingOrderId === order.orderId}
                            onClick={() => void handleRequestReturn(order.orderId)}
                            className="h-7 px-2.5 rounded-md bg-amber-700 hover:bg-amber-800 text-white font-bold text-[11px] cursor-pointer disabled:opacity-60"
                          >
                            {updatingOrderId === order.orderId ? "Updating..." : "Mark Return Requested"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmReturnId(null)}
                            className="h-7 px-2.5 rounded-md bg-white border border-[#CBD5E1] text-slate-700 font-semibold text-[11px] cursor-pointer"
                          >
                            Close
                          </button>
                        </div>
                      </div>
                    )}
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
