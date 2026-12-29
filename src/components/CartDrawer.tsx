import { useEffect, useState } from "react";
import {
  ChevronLeft,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  Tag,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import type {
  CartItem,
  CouponCode,
  CustomerDetails,
  EventOffer,
  PaymentMethod,
  SavedAddress,
  StorefrontSettings,
} from "../types";
import { calculateDeliverySummary } from "../utils/addressUtils";
import { getColorImageUrl } from "../utils/colorUtils";
import {
  calculateEventSubtotal,
  evaluateCoupon,
  resolveProductPricing,
} from "../utils/offersUtils";
import {
  formatCartItemVariant,
  formatINR,
  getCartLineKey,
} from "../utils/productUtils";
import { CheckoutModal } from "./CheckoutModal";
import { ProductVisual } from "./ProductVisual";
import { WhatsAppIcon } from "./WhatsAppIcon";

interface CartDrawerProps {
  items: CartItem[];
  settings: StorefrontSettings;
  events?: EventOffer[];
  coupons?: CouponCode[];
  usedCouponCodes?: string[];
  appliedCouponCode?: string;
  onAppliedCouponChange?: (code: string) => void;
  initialCustomerDetails: CustomerDetails;
  userEmail?: string;
  savedAddresses: SavedAddress[];
  onSaveAddress: (
    address: Omit<SavedAddress, "id" | "updatedAt"> & { id?: string }
  ) => Promise<void>;
  onDeleteAddress: (id: string) => Promise<void>;
  onSetDefaultAddress: (id: string) => Promise<void>;
  onOrderCreated: (payload: {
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
  }) => void | Promise<void>;
  onBack: () => void;
  onUpdateQty: (lineKey: string, delta: number) => void;
  onRemoveItem: (lineKey: string) => void;
  onClearAll: () => void;
  onContinueShopping: () => void;
  onNotify?: (type: "success" | "error" | "info", text: string) => void;
}

export function CartDrawer({
  items,
  settings,
  events = [],
  coupons = [],
  usedCouponCodes = [],
  appliedCouponCode: controlledCouponCode,
  onAppliedCouponChange,
  initialCustomerDetails,
  userEmail = "",
  savedAddresses,
  onSaveAddress,
  onDeleteAddress,
  onSetDefaultAddress,
  onOrderCreated,
  onBack,
  onUpdateQty,
  onRemoveItem,
  onClearAll,
  onContinueShopping,
  onNotify,
}: CartDrawerProps) {
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [couponInput, setCouponInput] = useState(controlledCouponCode ?? "");
  const [localAppliedCouponCode, setLocalAppliedCouponCode] = useState("");
  const [couponError, setCouponError] = useState("");

  const appliedCouponCode =
    controlledCouponCode !== undefined
      ? controlledCouponCode
      : localAppliedCouponCode;

  const setAppliedCouponCode = (next: string) => {
    if (onAppliedCouponChange) {
      onAppliedCouponChange(next);
    } else {
      setLocalAppliedCouponCode(next);
    }
  };

  useEffect(() => {
    if (controlledCouponCode === "") {
      setCouponInput("");
      setCouponError("");
    }
  }, [controlledCouponCode]);

  const totals = calculateEventSubtotal(items, events);
  const couponEval = appliedCouponCode
    ? evaluateCoupon(appliedCouponCode, coupons, totals.subtotal, usedCouponCodes)
    : null;
  const couponDiscount = couponEval?.valid ? couponEval.discount : 0;
  const discountedSubtotal = Math.max(0, totals.subtotal - couponDiscount);
  const delivery = calculateDeliverySummary(discountedSubtotal, settings);

  const freeThreshold = Number(settings.free_delivery_above_inr) || 0;
  const progressPct =
    freeThreshold > 0
      ? Math.min(100, Math.round((discountedSubtotal / freeThreshold) * 100))
      : 100;

  const handleApplyCoupon = () => {
    const code = couponInput.trim().toUpperCase();
    const res = evaluateCoupon(code, coupons, totals.subtotal, usedCouponCodes);
    if (!res.valid) {
      setCouponError(res.error || "Invalid promo code.");
      return;
    }
    setAppliedCouponCode(code);
    setCouponError("");
    onNotify?.("success", `Promo code ${code} applied!`);
  };

  const handleRemoveCoupon = () => {
    setAppliedCouponCode("");
    setCouponInput("");
    setCouponError("");
  };

  return (
    <section
      aria-label="Shopping cart"
      className="max-w-3xl mx-auto px-3 sm:px-6 pt-3 pb-28 md:pb-12"
    >
      <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#E2E8F0]">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to storefront"
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#132238] hover:bg-slate-200/70 transition cursor-pointer shrink-0"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h1 className="text-lg sm:text-xl font-bold text-[#132238] truncate">
            Shopping Cart ({totals.itemCount})
          </h1>
        </div>

        {items.length > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="text-xs sm:text-sm font-semibold text-slate-600 hover:text-[#E11D5A] transition px-2 py-1 rounded-lg hover:bg-rose-50 cursor-pointer shrink-0"
          >
            Clear All
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="mt-10 bg-white rounded-2xl border border-[#E2E8F0] px-6 py-14 text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-[#E6F6F6] text-[#009B9E] flex items-center justify-center">
            <ShoppingBag className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-[#132238]">
              Your cart is empty
            </h2>
            <p className="text-sm text-slate-500 max-w-xs mx-auto">
              Add items from the ZOODI Collection to place an instant order via WhatsApp.
            </p>
          </div>
          <button
            type="button"
            onClick={onContinueShopping}
            className="inline-flex items-center justify-center h-11 px-6 rounded-xl bg-[#132238] hover:bg-[#1C3150] text-white text-sm font-semibold transition cursor-pointer"
          >
            Continue Shopping
          </button>
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          {/* Free Delivery Progress Bar */}
          {freeThreshold > 0 && (
            <div
              data-testid="cart-free-delivery-bar"
              className="bg-white rounded-2xl border border-[#E2E8F0] p-3.5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                <span className="inline-flex items-center gap-1.5 text-[#132238]">
                  <Truck className="w-4 h-4 text-[#009B9E]" aria-hidden="true" />
                  {delivery.isFreeDelivery
                    ? "FREE delivery unlocked!"
                    : `Add ${formatINR(delivery.amountLeftForFreeDelivery)} more for FREE delivery`}
                </span>
                <span className="text-[#007F82] tabular-nums">{progressPct}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    delivery.isFreeDelivery ? "bg-emerald-500" : "bg-[#009B9E]"
                  }`}
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          )}

          {/* Cart Item List */}
          <div className="space-y-3">
            {items.map((item) => {
              const key = getCartLineKey(item);
              const variant = formatCartItemVariant(item);
              const pricing = resolveProductPricing(item.product, events);
              const unitPrice = pricing.sellingPrice ?? item.product.effectivePrice;
              const hasOfferCut =
                pricing.originalPrice !== null &&
                unitPrice !== null &&
                unitPrice < pricing.originalPrice;
              return (
                <div
                  key={key}
                  data-testid={`cart-line-${key}`}
                  className="bg-white rounded-2xl border border-[#E2E8F0] p-3 sm:p-4 flex gap-3.5 items-start"
                >
                  <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl overflow-hidden shrink-0 border border-[#E2E8F0]">
                    <ProductVisual
                      product={item.product}
                      imageUrl={
                        getColorImageUrl(
                          item.product.colorImages,
                          item.selectedColor
                        ) || undefined
                      }
                      alt={item.product.name}
                      className="w-full h-full"
                    />
                  </div>

                  <div className="flex-1 min-w-0 space-y-1">
                    {pricing.isEventOffer && pricing.activeEvent && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 border border-rose-200 text-[#BE123C] text-[10px] font-bold">
                        <Sparkles className="w-2.5 h-2.5" aria-hidden="true" />
                        {pricing.activeEvent.badge || pricing.activeEvent.title}
                      </span>
                    )}
                    <h3 className="text-sm sm:text-base font-semibold text-[#132238] leading-snug line-clamp-2">
                      {item.product.name}
                    </h3>
                    <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 text-xs text-slate-500">
                      <span className="tabular-nums font-medium">{item.product.id}</span>
                      {variant && (
                        <>
                          <span aria-hidden="true">&bull;</span>
                          <span className="font-semibold text-[#132238]">
                            {variant}
                          </span>
                        </>
                      )}
                    </div>
                    <div className="flex items-baseline flex-wrap gap-1.5 tabular-nums pt-0.5">
                      <span className="text-sm sm:text-base font-bold text-[#132238]">
                        {formatINR(unitPrice)}
                      </span>
                      {hasOfferCut && (
                        <span className="text-xs text-slate-400 line-through">
                          {formatINR(pricing.originalPrice)}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-2">
                      <div className="inline-flex items-center gap-1 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-0.5">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(key, -1)}
                          aria-label={`Decrease quantity for ${item.product.name}`}
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-[#132238] hover:bg-white transition cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span
                          data-testid={`cart-qty-${item.product.id}`}
                          className="min-w-[26px] text-center text-sm font-bold text-[#132238] tabular-nums"
                        >
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(key, 1)}
                          aria-label={`Increase quantity for ${item.product.name}`}
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-[#132238] hover:bg-white transition cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => onRemoveItem(key)}
                        aria-label={`Remove ${item.product.name} from cart`}
                        className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-400 hover:text-[#E11D5A] hover:bg-rose-50 transition cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Promo / Coupon Code Box */}
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 space-y-2.5">
            <label
              htmlFor="cart-coupon-input"
              className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500"
            >
              <Tag className="w-3.5 h-3.5 text-[#009B9E]" aria-hidden="true" />
              Promo / Coupon Code
            </label>
            {appliedCouponCode && couponEval?.valid ? (
              <div
                data-testid="cart-coupon-applied"
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs"
              >
                <span className="font-bold">
                  {appliedCouponCode} applied (−{formatINR(couponDiscount)})
                </span>
                <button
                  type="button"
                  onClick={handleRemoveCoupon}
                  aria-label={`Remove promo code ${appliedCouponCode}`}
                  className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-emerald-100 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                <input
                  id="cart-coupon-input"
                  data-testid="cart-coupon-input"
                  type="text"
                  value={couponInput}
                  onChange={(e) => {
                    setCouponInput(e.target.value.toUpperCase());
                    if (couponError) setCouponError("");
                  }}
                  placeholder="Enter code (e.g. ZOODI10)"
                  className="flex-1 min-w-0 h-10 px-3 rounded-xl border border-[#CBD5E1] text-sm uppercase focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
                />
                <button
                  type="button"
                  data-testid="cart-coupon-apply-btn"
                  onClick={handleApplyCoupon}
                  className="h-10 px-4 rounded-xl bg-[#132238] hover:bg-[#1C3150] text-white text-xs font-bold transition cursor-pointer shrink-0"
                >
                  Apply
                </button>
              </div>
            )}
            {(couponError || (appliedCouponCode && couponEval && !couponEval.valid)) && (
              <p
                role="alert"
                data-testid="cart-coupon-error"
                className="text-xs font-semibold text-[#E11D5A]"
              >
                {couponError || couponEval?.error}
              </p>
            )}
          </div>

          {/* Summary Box */}
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between text-sm text-slate-600">
              <span>Subtotal</span>
              <span className="font-semibold text-[#132238] tabular-nums">
                {formatINR(totals.subtotal)}
              </span>
            </div>
            {couponDiscount > 0 && (
              <div className="flex items-center justify-between text-sm text-emerald-700">
                <span>Promo Discount ({appliedCouponCode})</span>
                <span className="font-bold tabular-nums">
                  −{formatINR(couponDiscount)}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between text-sm text-slate-600">
              <span>Delivery</span>
              <span
                className={`font-bold tabular-nums ${
                  delivery.isFreeDelivery ? "text-[#009B9E]" : "text-[#132238]"
                }`}
              >
                {delivery.isFreeDelivery
                  ? "FREE"
                  : formatINR(delivery.deliveryCharge)}
              </span>
            </div>
            <div className="border-t border-[#E2E8F0] pt-3 flex items-center justify-between">
              <span className="text-base font-bold text-[#132238]">
                Total Amount
              </span>
              <span
                data-testid="cart-total-amount"
                className="text-lg font-extrabold text-[#132238] tabular-nums"
              >
                {formatINR(delivery.grandTotal)}
              </span>
            </div>
          </div>

          {/* Primary Checkout Button */}
          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              data-testid="open-checkout-modal-btn"
              onClick={() => setCheckoutOpen(true)}
              className="w-full h-13 rounded-xl bg-[#009B9E] hover:bg-[#007F82] active:scale-[0.99] text-white text-sm sm:text-base font-bold inline-flex items-center justify-center gap-2 shadow-md shadow-[#009B9E]/20 transition cursor-pointer"
            >
              <WhatsAppIcon className="w-5 h-5" />
              <span>Proceed to Checkout</span>
            </button>

            <button
              type="button"
              onClick={onContinueShopping}
              className="w-full h-10 text-sm font-semibold text-[#009B9E] hover:text-[#007F82] transition cursor-pointer"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      )}

      <CheckoutModal
        open={checkoutOpen}
        mode="cart"
        items={items}
        settings={settings}
        events={events}
        coupons={coupons}
        usedCouponCodes={usedCouponCodes}
        initialCouponCode={appliedCouponCode}
        initialCustomerDetails={initialCustomerDetails}
        userEmail={userEmail}
        savedAddresses={savedAddresses}
        onSaveAddress={onSaveAddress}
        onDeleteAddress={onDeleteAddress}
        onSetDefaultAddress={onSetDefaultAddress}
        onClose={() => setCheckoutOpen(false)}
        onOrderCreated={onOrderCreated}
        onUpdateCartQty={onUpdateQty}
        onClearCartAfterOrder={onClearAll}
        onContinueShopping={() => {
          setCheckoutOpen(false);
          onContinueShopping();
        }}
        onNotify={onNotify}
      />
    </section>
  );
}
