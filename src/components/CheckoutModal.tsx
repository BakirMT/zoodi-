import { useEffect, useMemo, useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  Minus,
  Plus,
  Sparkles,
  Tag,
  Truck,
  X,
} from "lucide-react";
import { createOrder } from "../services/api";
import type {
  CartItem,
  CouponCode,
  CustomerDetails,
  EventOffer,
  PaymentMethod,
  SavedAddress,
  StorefrontSettings,
} from "../types";
import {
  buildUpiPaymentUrl,
  calculateDeliverySummary,
  formatFullAddress,
} from "../utils/addressUtils";
import { getColorImageUrl } from "../utils/colorUtils";
import {
  calculateEventSubtotal,
  evaluateCoupon,
  resolveProductPricing,
} from "../utils/offersUtils";
import {
  buildWhatsAppOrderUrl,
  formatCartItemVariant,
  formatINR,
  getCartLineKey,
} from "../utils/productUtils";
import { isSettingTrue } from "../utils/settingsUtils";
import { ProductVisual } from "./ProductVisual";
import { SavedAddressesManager } from "./SavedAddressesManager";
import { WhatsAppIcon } from "./WhatsAppIcon";
import { ZoodiLogo } from "./ZoodiLogo";

interface CheckoutModalProps {
  open: boolean;
  mode: "direct" | "cart";
  items: CartItem[];
  settings: StorefrontSettings;
  events?: EventOffer[];
  coupons?: CouponCode[];
  usedCouponCodes?: string[];
  initialCouponCode?: string;
  initialCustomerDetails: CustomerDetails;
  userEmail?: string;
  savedAddresses: SavedAddress[];
  onSaveAddress: (
    address: Omit<SavedAddress, "id" | "updatedAt"> & { id?: string }
  ) => Promise<void>;
  onDeleteAddress: (id: string) => Promise<void>;
  onSetDefaultAddress: (id: string) => Promise<void>;
  onClose: () => void;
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
  onUpdateCartQty?: (lineKey: string, delta: number) => void;
  onClearCartAfterOrder?: () => void;
  onContinueShopping?: () => void;
  onNotify?: (type: "success" | "error" | "info", text: string) => void;
}

interface ConfirmedOrderState {
  orderId: string;
  items: CartItem[];
  subtotal: number;
  couponCode: string;
  couponDiscount: number;
  deliveryCharge: number;
  total: number;
  paymentMethod: PaymentMethod;
  customer: CustomerDetails;
  whatsAppUrl: string;
}

function tryOpenWhatsAppLink(url: string): void {
  try {
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer";
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  } catch {
    // Manual WhatsApp anchor remains prominent on the confirmation screen
  }
}

export function CheckoutModal({
  open,
  mode,
  items,
  settings,
  events = [],
  coupons = [],
  usedCouponCodes = [],
  initialCouponCode = "",
  initialCustomerDetails,
  userEmail = "",
  savedAddresses,
  onSaveAddress,
  onDeleteAddress,
  onSetDefaultAddress,
  onClose,
  onOrderCreated,
  onUpdateCartQty,
  onClearCartAfterOrder,
  onContinueShopping,
  onNotify,
}: CheckoutModalProps) {
  const codEnabled = isSettingTrue(settings.cod_enabled);
  const upiId = settings.upi_id.trim();
  const upiEnabled = isSettingTrue(settings.upi_enabled) && upiId.length > 0;

  const [directQuantity, setDirectQuantity] = useState(1);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [customerEmail, setCustomerEmail] = useState(
    initialCustomerDetails.email || userEmail || ""
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(() =>
    codEnabled ? "COD" : upiEnabled ? "UPI" : "COD"
  );
  const [couponInput, setCouponInput] = useState(initialCouponCode);
  const [appliedCouponCode, setAppliedCouponCode] = useState(initialCouponCode);
  const [couponError, setCouponError] = useState("");
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [confirmedOrder, setConfirmedOrder] =
    useState<ConfirmedOrderState | null>(null);

  useEffect(() => {
    if (!open) return;
    setDirectQuantity(
      items[0]?.quantity && items[0].quantity > 0 ? items[0].quantity : 1
    );
    setCustomerEmail(initialCustomerDetails.email || userEmail || "");
    setPaymentMethod(codEnabled ? "COD" : upiEnabled ? "UPI" : "COD");
    setCouponInput(initialCouponCode);
    setAppliedCouponCode(initialCouponCode);
    setCouponError("");
    setCopiedUpi(false);
    setFormError("");
    setSubmitting(false);
    setConfirmedOrder(null);
    const defaultAddr =
      savedAddresses.find((a) => a.isDefault) ?? savedAddresses[0] ?? null;
    setSelectedAddressId(defaultAddr?.id ?? null);
    // Reset cleanly when opened for a new checkout session
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mode, userEmail, initialCouponCode]);

  // Keep selected address valid if addresses list updates (e.g., after adding one inside checkout)
  useEffect(() => {
    if (!open) return;
    if (
      selectedAddressId &&
      savedAddresses.some((a) => a.id === selectedAddressId)
    ) {
      return;
    }
    const nextDefault =
      savedAddresses.find((a) => a.isDefault) ?? savedAddresses[0] ?? null;
    setSelectedAddressId(nextDefault?.id ?? null);
  }, [open, savedAddresses, selectedAddressId]);

  // Keep payment method valid if settings toggle COD/UPI off
  useEffect(() => {
    if (paymentMethod === "UPI" && !upiEnabled && codEnabled) {
      setPaymentMethod("COD");
    } else if (paymentMethod === "COD" && !codEnabled && upiEnabled) {
      setPaymentMethod("UPI");
    }
  }, [paymentMethod, codEnabled, upiEnabled]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !submitting) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, submitting, onClose]);

  const activeItems = useMemo<CartItem[]>(() => {
    const base =
      mode === "direct"
        ? items.slice(0, 1).map((item) => ({ ...item, quantity: directQuantity }))
        : items;
    return base.map((item) => {
      const pricing = resolveProductPricing(item.product, events);
      return {
        ...item,
        unitPriceOverride: pricing.sellingPrice ?? item.product.effectivePrice ?? undefined,
        eventTitle: pricing.activeEvent?.title || undefined,
      };
    });
  }, [mode, items, directQuantity, events]);

  const totals = useMemo(
    () => calculateEventSubtotal(activeItems, events),
    [activeItems, events]
  );
  const couponEval = useMemo(
    () =>
      appliedCouponCode
        ? evaluateCoupon(appliedCouponCode, coupons, totals.subtotal, usedCouponCodes)
        : null,
    [appliedCouponCode, coupons, totals.subtotal, usedCouponCodes]
  );
  const couponDiscount = couponEval?.valid ? couponEval.discount : 0;
  const discountedSubtotal = Math.max(0, totals.subtotal - couponDiscount);
  const delivery = useMemo(
    () => calculateDeliverySummary(discountedSubtotal, settings),
    [discountedSubtotal, settings]
  );

  if (!open) return null;

  const selectedAddress =
    savedAddresses.find((a) => a.id === selectedAddressId) ?? null;

  const upiUrl = upiEnabled
    ? buildUpiPaymentUrl({
        upiId,
        amount: delivery.grandTotal,
        payeeName: "ZOODI Collection",
        note: "ZOODI Order",
      })
    : "";

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(upiId);
      setCopiedUpi(true);
      onNotify?.("success", "UPI ID copied");
      window.setTimeout(() => setCopiedUpi(false), 2000);
    } catch {
      onNotify?.("info", `UPI ID: ${upiId}`);
    }
  };

  const handleAdjustQuantity = (item: CartItem, delta: number) => {
    if (mode === "direct") {
      setDirectQuantity((prev) => Math.max(1, prev + delta));
    } else if (onUpdateCartQty) {
      if (item.quantity + delta >= 1) {
        onUpdateCartQty(getCartLineKey(item), delta);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedAddress) {
      setFormError("Please add and select a delivery address to continue.");
      return;
    }
    if (activeItems.length === 0) {
      setFormError("No items in this order.");
      return;
    }

    const orderCustomer: CustomerDetails = {
      name: selectedAddress.fullName.trim(),
      phone: selectedAddress.mobile.trim(),
      email: customerEmail.trim(),
      address: formatFullAddress(selectedAddress),
      pinCode: selectedAddress.pinCode.trim(),
      cityDistrict: selectedAddress.cityDistrict.trim(),
      state: selectedAddress.state.trim(),
      landmark: (selectedAddress.landmark ?? "").trim(),
      addressType: selectedAddress.addressType,
      alternatePhone: (selectedAddress.alternatePhone ?? "").trim(),
      deliveryNote: (selectedAddress.deliveryNote ?? "").trim(),
    };

    setSubmitting(true);
    setFormError("");

    try {
      const liveCouponEval = appliedCouponCode
        ? evaluateCoupon(appliedCouponCode, coupons, totals.subtotal, usedCouponCodes)
        : null;
      if (appliedCouponCode && liveCouponEval && !liveCouponEval.valid) {
        setCouponError(liveCouponEval.error || "Promo code is no longer valid.");
        setFormError(liveCouponEval.error || "Promo code is no longer valid.");
        setSubmitting(false);
        return;
      }
      const validCouponCode = liveCouponEval?.valid ? appliedCouponCode : "";
      const finalCouponDiscount = liveCouponEval?.valid ? liveCouponEval.discount : 0;
      const finalDiscountedSubtotal = Math.max(0, totals.subtotal - finalCouponDiscount);
      const finalDelivery = calculateDeliverySummary(finalDiscountedSubtotal, settings);

      const orderId = await createOrder(
        orderCustomer,
        activeItems,
        finalDelivery.grandTotal,
        {
          deliveryCharge: finalDelivery.deliveryCharge,
          paymentMethod,
          paymentStatus: "Pending",
          events,
          couponCode: validCouponCode || undefined,
          couponDiscount: validCouponCode ? finalCouponDiscount : undefined,
        }
      );
      const whatsAppUrl = buildWhatsAppOrderUrl(
        activeItems,
        orderCustomer,
        orderId,
        {
          deliveryCharge: finalDelivery.deliveryCharge,
          paymentMethod,
          grandTotal: finalDelivery.grandTotal,
          supportWhatsApp: settings.support_whatsapp,
          couponCode: validCouponCode || undefined,
          couponDiscount: validCouponCode ? finalCouponDiscount : undefined,
        }
      );
      await onOrderCreated({
        orderId,
        customer: orderCustomer,
        mode,
        items: activeItems,
        subtotal: totals.subtotal,
        discount: validCouponCode ? finalCouponDiscount : 0,
        couponCode: validCouponCode,
        deliveryCharge: finalDelivery.deliveryCharge,
        total: finalDelivery.grandTotal,
        paymentMethod,
      });
      setConfirmedOrder({
        orderId,
        items: activeItems,
        subtotal: totals.subtotal,
        couponCode: validCouponCode,
        couponDiscount: validCouponCode ? finalCouponDiscount : 0,
        deliveryCharge: finalDelivery.deliveryCharge,
        total: finalDelivery.grandTotal,
        paymentMethod,
        customer: orderCustomer,
        whatsAppUrl,
      });
      tryOpenWhatsAppLink(whatsAppUrl);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : "Could not save your order. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDone = () => {
    setConfirmedOrder(null);
    if (mode === "cart" && onClearCartAfterOrder && items.length > 0) {
      onClearCartAfterOrder();
    }
    if (onContinueShopping) {
      onContinueShopping();
    } else {
      onClose();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={
        confirmedOrder ? "Order confirmed" : "Checkout and order confirmation"
      }
      data-testid="checkout-modal"
      data-mode={mode}
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center sm:p-4"
    >
      <div
        className="fixed inset-0 bg-[#132238]/60 backdrop-blur-xs"
        onClick={() => !submitting && onClose()}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full sm:max-w-lg max-h-[92vh] bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-[#E2E8F0] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="shrink-0 px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between bg-white">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-[#132238]">
              {confirmedOrder
                ? "Order Confirmed"
                : mode === "direct"
                  ? "Direct Checkout"
                  : "Checkout & Confirmation"}
            </h2>
            {!confirmedOrder && (
              <p className="text-xs text-slate-500 mt-0.5">
                {mode === "direct"
                  ? "Confirm this item without affecting your cart."
                  : "Review your cart, address, and payment method."}
              </p>
            )}
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close checkout dialog"
            className="w-8 h-8 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 disabled:opacity-50 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto">
          {confirmedOrder ? (
            <div
              data-testid="order-confirmed-screen"
              className="p-5 sm:p-6 space-y-5"
            >
              <div className="text-center space-y-2">
                <div className="flex justify-center pb-1">
                  <ZoodiLogo className="h-7 sm:h-8" />
                </div>
                <div className="w-12 h-12 mx-auto rounded-2xl bg-[#E6F6F6] text-[#009B9E] flex items-center justify-center">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Order ID
                </p>
                <p
                  data-testid="confirmed-order-id"
                  className="text-2xl font-extrabold text-[#132238] tabular-nums"
                >
                  {confirmedOrder.orderId}
                </p>
                <p className="text-sm text-slate-600 max-w-sm mx-auto">
                  Your order is saved. Tap below to send the confirmation message on WhatsApp.
                </p>
              </div>

              {/* Order Summary */}
              <div className="bg-[#F8FAFC] rounded-2xl border border-[#E2E8F0] p-4 space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Order Summary
                </h3>
                <div className="space-y-2">
                  {confirmedOrder.items.map((item) => {
                    const unit =
                      item.unitPriceOverride !== undefined && item.unitPriceOverride > 0
                        ? item.unitPriceOverride
                        : item.product.effectivePrice;
                    const variant = formatCartItemVariant(item);
                    return (
                      <div
                        key={getCartLineKey(item)}
                        className="flex items-start justify-between gap-3 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-[#132238] leading-snug">
                            {item.product.name}
                          </p>
                          <p className="text-xs text-slate-500 tabular-nums">
                            {item.product.id}
                            {variant ? ` • ${variant}` : ""}
                            {item.eventTitle ? ` • ${item.eventTitle}` : ""}
                            {` • Qty: ${item.quantity}`}
                          </p>
                        </div>
                        <span className="font-bold text-[#132238] tabular-nums shrink-0">
                          {unit !== null ? formatINR(unit * item.quantity) : "—"}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <div className="pt-2 border-t border-[#E2E8F0] space-y-1 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal</span>
                    <span className="tabular-nums font-semibold">
                      {formatINR(confirmedOrder.subtotal)}
                    </span>
                  </div>
                  {confirmedOrder.couponCode && confirmedOrder.couponDiscount > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Promo ({confirmedOrder.couponCode})</span>
                      <span className="tabular-nums font-bold">
                        −{formatINR(confirmedOrder.couponDiscount)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-slate-600">
                    <span>Delivery Charge</span>
                    <span className="tabular-nums font-semibold">
                      {confirmedOrder.deliveryCharge === 0
                        ? "FREE"
                        : formatINR(confirmedOrder.deliveryCharge)}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Payment Method</span>
                    <span className="font-semibold text-[#132238]">
                      {confirmedOrder.paymentMethod === "UPI"
                        ? "UPI (GPay / PhonePe / Paytm)"
                        : "Cash on Delivery (COD)"}
                    </span>
                  </div>
                </div>
                <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-sm font-bold text-[#132238]">
                  <span>Grand Total</span>
                  <span className="tabular-nums">
                    {formatINR(confirmedOrder.total)}
                  </span>
                </div>
              </div>

              {/* Customer Details Summary */}
              <div className="bg-[#F8FAFC] rounded-2xl border border-[#E2E8F0] p-4 space-y-1.5 text-xs sm:text-sm">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 pb-1">
                  Delivery Details
                </h3>
                <p className="text-[#132238]">
                  <span className="font-semibold text-slate-500">Name: </span>
                  {confirmedOrder.customer.name}
                </p>
                <p className="text-[#132238] tabular-nums">
                  <span className="font-semibold text-slate-500">Phone: </span>
                  {confirmedOrder.customer.phone}
                </p>
                {confirmedOrder.customer.email && (
                  <p className="text-[#132238] break-all">
                    <span className="font-semibold text-slate-500">Email: </span>
                    {confirmedOrder.customer.email}
                  </p>
                )}
                <p className="text-[#132238]">
                  <span className="font-semibold text-slate-500">Address: </span>
                  {confirmedOrder.customer.address}
                </p>
              </div>

              <div className="space-y-2.5 pt-1">
                <a
                  data-testid="whatsapp-order-link"
                  href={confirmedOrder.whatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full h-12 rounded-xl bg-[#009B9E] hover:bg-[#007F82] text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition shadow-md shadow-[#009B9E]/20"
                >
                  <WhatsAppIcon className="w-5 h-5" />
                  <span>Send Order on WhatsApp</span>
                </a>

                <button
                  type="button"
                  onClick={handleDone}
                  className="w-full h-10 rounded-xl text-xs font-semibold text-slate-600 hover:text-[#132238] hover:bg-slate-100 transition cursor-pointer"
                >
                  {mode === "cart"
                    ? "Clear Cart & Continue Shopping"
                    : "Done & Continue Shopping"}
                </button>
              </div>
            </div>
          ) : (
            <div className="p-5 space-y-5">
              {/* Order Summary */}
              <div className="bg-[#F8FAFC] rounded-2xl border border-[#E2E8F0] p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Order Summary
                  </h3>
                  <span className="text-xs font-semibold text-[#009B9E] tabular-nums">
                    {totals.itemCount} {totals.itemCount === 1 ? "item" : "items"}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {activeItems.map((item) => {
                    const key = getCartLineKey(item);
                    const variant = formatCartItemVariant(item);
                    const unit =
                      item.unitPriceOverride !== undefined && item.unitPriceOverride > 0
                        ? item.unitPriceOverride
                        : item.product.effectivePrice;
                    return (
                      <div key={key} className="flex gap-3 items-start">
                        <div className="w-14 h-14 rounded-xl overflow-hidden border border-[#E2E8F0] bg-white shrink-0">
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
                            compact
                          />
                        </div>
                        <div className="flex-1 min-w-0 space-y-0.5">
                          {item.eventTitle && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-50 text-[#BE123C] text-[10px] font-bold">
                              <Sparkles className="w-2.5 h-2.5" aria-hidden="true" />
                              {item.eventTitle}
                            </span>
                          )}
                          <p className="text-sm font-semibold text-[#132238] leading-snug line-clamp-2">
                            {item.product.name}
                          </p>
                          <p className="text-xs text-slate-500 tabular-nums">
                            {item.product.id}
                            {variant ? ` • ${variant}` : ""}
                          </p>
                          <div className="flex items-center justify-between gap-2 pt-1.5">
                            <span className="text-xs font-semibold text-slate-600 tabular-nums">
                              Unit: {formatINR(unit)}
                            </span>
                            <div className="inline-flex items-center gap-1 bg-white border border-[#E2E8F0] rounded-lg p-0.5">
                              <button
                                type="button"
                                disabled={item.quantity <= 1 || submitting}
                                onClick={() => handleAdjustQuantity(item, -1)}
                                aria-label={`Decrease quantity for ${item.product.name}`}
                                className="w-7 h-7 rounded-md flex items-center justify-center text-[#132238] hover:bg-slate-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span
                                data-testid={`checkout-qty-${item.product.id}`}
                                className="min-w-[22px] text-center text-xs font-bold text-[#132238] tabular-nums"
                              >
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                disabled={submitting}
                                onClick={() => handleAdjustQuantity(item, 1)}
                                aria-label={`Increase quantity for ${item.product.name}`}
                                className="w-7 h-7 rounded-md flex items-center justify-center text-[#132238] hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Inline Promo Code in Checkout */}
                <div className="pt-2.5 border-t border-[#E2E8F0] space-y-1.5">
                  <div className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <Tag className="w-3 h-3 text-[#009B9E]" aria-hidden="true" />
                    <span>Promo Code</span>
                  </div>
                  {appliedCouponCode && couponEval?.valid ? (
                    <div
                      data-testid="checkout-coupon-applied"
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs"
                    >
                      <span className="font-bold">
                        {appliedCouponCode} (−{formatINR(couponDiscount)})
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setAppliedCouponCode("");
                          setCouponInput("");
                          setCouponError("");
                        }}
                        aria-label={`Remove promo code ${appliedCouponCode}`}
                        className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        data-testid="checkout-coupon-input"
                        value={couponInput}
                        onChange={(e) => {
                          setCouponInput(e.target.value.toUpperCase());
                          if (couponError) setCouponError("");
                        }}
                        placeholder="Enter promo code"
                        aria-label="Promo code"
                        className="flex-1 min-w-0 h-8 px-2.5 rounded-lg border border-[#CBD5E1] bg-white text-xs uppercase focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
                      />
                      <button
                        type="button"
                        data-testid="checkout-coupon-apply-btn"
                        onClick={() => {
                          const code = couponInput.trim().toUpperCase();
                          const res = evaluateCoupon(
                            code,
                            coupons,
                            totals.subtotal,
                            usedCouponCodes
                          );
                          if (!res.valid) {
                            setCouponError(res.error || "Invalid promo code.");
                            return;
                          }
                          setAppliedCouponCode(code);
                          setCouponError("");
                        }}
                        className="h-8 px-3 rounded-lg bg-[#132238] hover:bg-[#1C3150] text-white text-xs font-bold cursor-pointer shrink-0"
                      >
                        Apply
                      </button>
                    </div>
                  )}
                  {(couponError || (appliedCouponCode && couponEval && !couponEval.valid)) && (
                    <p className="text-[11px] font-semibold text-[#E11D5A]">
                      {couponError || couponEval?.error}
                    </p>
                  )}
                </div>

                <div className="pt-2.5 border-t border-[#E2E8F0] space-y-1.5 text-xs">
                  <div className="flex items-center justify-between text-slate-600">
                    <span>Items Subtotal</span>
                    <span className="font-semibold text-[#132238] tabular-nums">
                      {formatINR(totals.subtotal)}
                    </span>
                  </div>
                  {couponDiscount > 0 && (
                    <div className="flex items-center justify-between text-emerald-700">
                      <span>Promo Discount ({appliedCouponCode})</span>
                      <span className="font-bold tabular-nums">
                        −{formatINR(couponDiscount)}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between text-slate-600">
                    <span>Delivery Charge</span>
                    <span
                      data-testid="checkout-delivery-charge"
                      className={`font-bold tabular-nums ${
                        delivery.isFreeDelivery
                          ? "text-[#009B9E]"
                          : "text-[#132238]"
                      }`}
                    >
                      {delivery.isFreeDelivery
                        ? "FREE"
                        : formatINR(delivery.deliveryCharge)}
                    </span>
                  </div>
                  {delivery.amountLeftForFreeDelivery > 0 && (
                    <p
                      data-testid="free-delivery-hint"
                      className="text-[11px] font-semibold text-[#007F82] bg-[#E6F6F6] rounded-lg px-2.5 py-1.5"
                    >
                      Add {formatINR(delivery.amountLeftForFreeDelivery)} more for FREE delivery
                    </p>
                  )}
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500 pt-0.5">
                    <Truck className="w-3.5 h-3.5 text-[#009B9E] shrink-0" />
                    <span>Estimated delivery: {settings.delivery_eta_text}</span>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-[#E2E8F0] flex items-center justify-between text-sm font-bold text-[#132238]">
                  <span>Grand Total</span>
                  <span
                    data-testid="checkout-total-amount"
                    className="text-base font-extrabold tabular-nums"
                  >
                    {formatINR(delivery.grandTotal)}
                  </span>
                </div>
              </div>

              {/* Saved Addresses Selector & Form */}
              <SavedAddressesManager
                addresses={savedAddresses}
                defaultName={initialCustomerDetails.name}
                defaultPhone={initialCustomerDetails.phone}
                mode="select"
                selectedAddressId={selectedAddressId}
                onSelectAddress={(addr) => {
                  setSelectedAddressId(addr.id);
                  if (formError) setFormError("");
                }}
                onSaveAddress={onSaveAddress}
                onDeleteAddress={onDeleteAddress}
                onSetDefaultAddress={onSetDefaultAddress}
                onNotify={onNotify}
              />

              {/* Order Email + Payment Method + Confirm */}
              <form
                onSubmit={(e) => void handleSubmit(e)}
                className="space-y-4"
                noValidate
              >
                <div>
                  <label
                    htmlFor="checkout-email"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Email Address{" "}
                    <span className="font-normal text-slate-400">
                      (for order matching)
                    </span>
                  </label>
                  <input
                    id="checkout-email"
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full h-10 px-3 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
                  />
                </div>

                {/* Payment Method Selector */}
                <div className="space-y-2">
                  <span className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                    Payment Method
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {codEnabled && (
                      <button
                        type="button"
                        data-testid="payment-cod-btn"
                        aria-pressed={paymentMethod === "COD"}
                        onClick={() => setPaymentMethod("COD")}
                        className={`h-11 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                          paymentMethod === "COD"
                            ? "bg-[#132238] border-[#132238] text-white"
                            : "bg-white border-[#CBD5E1] text-[#132238] hover:border-[#009B9E]"
                        }`}
                      >
                        <span>Cash on Delivery (COD)</span>
                      </button>
                    )}

                    {upiEnabled && (
                      <button
                        type="button"
                        data-testid="payment-upi-btn"
                        aria-pressed={paymentMethod === "UPI"}
                        onClick={() => setPaymentMethod("UPI")}
                        className={`h-11 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                          paymentMethod === "UPI"
                            ? "bg-[#009B9E] border-[#009B9E] text-white"
                            : "bg-white border-[#CBD5E1] text-[#132238] hover:border-[#009B9E]"
                        }`}
                      >
                        <span>UPI (GPay / PhonePe)</span>
                      </button>
                    )}
                  </div>

                  {paymentMethod === "UPI" && upiEnabled && (
                    <div
                      data-testid="upi-details-box"
                      className="rounded-xl bg-[#F2FAFA] border border-[#009B9E]/30 p-3 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold text-[#007F82]">
                            Store UPI ID
                          </p>
                          <p className="text-xs font-bold text-[#132238] truncate">
                            {upiId}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleCopyUpi()}
                          className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-white border border-[#009B9E]/40 text-[11px] font-bold text-[#007F82] hover:bg-[#E6F6F6] cursor-pointer shrink-0"
                        >
                          {copiedUpi ? (
                            <Check className="w-3 h-3" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>{copiedUpi ? "Copied" : "Copy"}</span>
                        </button>
                      </div>

                      <a
                        href={upiUrl}
                        className="w-full h-9 rounded-lg bg-[#009B9E] hover:bg-[#007F82] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>
                          Pay {formatINR(delivery.grandTotal)} via UPI App
                        </span>
                      </a>

                      <p className="text-[11px] text-slate-600 leading-snug">
                        After paying, place your order below and share the payment screenshot on WhatsApp for quick verification.
                      </p>
                    </div>
                  )}
                </div>

                {formError && (
                  <p
                    role="alert"
                    data-testid="checkout-error"
                    className="text-xs font-semibold text-[#E11D5A] bg-rose-50 border border-rose-200 rounded-lg px-3 py-2"
                  >
                    {formError}
                  </p>
                )}

                <button
                  type="submit"
                  data-testid="confirm-order-btn"
                  disabled={!selectedAddress || submitting}
                  className="w-full h-12 rounded-xl bg-[#132238] hover:bg-[#1C3150] disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <WhatsAppIcon className="w-4 h-4" />
                  )}
                  <span>
                    {submitting
                      ? "Placing order..."
                      : `Confirm Order (${formatINR(delivery.grandTotal)})`}
                  </span>
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
