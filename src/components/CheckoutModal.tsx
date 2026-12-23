import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Loader2,
  MapPin,
  Minus,
  Plus,
  X,
} from "lucide-react";
import { createOrder } from "../services/api";
import type { CartItem, CustomerDetails } from "../types";
import {
  buildWhatsAppOrderUrl,
  calculateCartTotals,
  formatINR,
  validateIndianPhone,
} from "../utils/productUtils";
import { ProductVisual } from "./ProductVisual";
import { WhatsAppIcon } from "./WhatsAppIcon";
import { ZoodiLogo } from "./ZoodiLogo";

interface CheckoutModalProps {
  open: boolean;
  mode: "direct" | "cart";
  items: CartItem[];
  initialCustomerDetails: CustomerDetails;
  userEmail?: string;
  savedAddresses?: string[];
  onClose: () => void;
  onOrderCreated: (orderId: string, customer: CustomerDetails) => void;
  onUpdateCartQty?: (
    productId: string,
    selectedOption: string | undefined,
    delta: number
  ) => void;
  onClearCartAfterOrder?: () => void;
  onContinueShopping?: () => void;
}

interface ConfirmedOrderState {
  orderId: string;
  items: CartItem[];
  total: number;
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
  initialCustomerDetails,
  userEmail = "",
  savedAddresses = [],
  onClose,
  onOrderCreated,
  onUpdateCartQty,
  onClearCartAfterOrder,
  onContinueShopping,
}: CheckoutModalProps) {
  const [directQuantity, setDirectQuantity] = useState(1);
  const [customer, setCustomer] = useState<CustomerDetails>({
    name: initialCustomerDetails.name || "",
    phone: initialCustomerDetails.phone || "",
    address: initialCustomerDetails.address || "",
    email: initialCustomerDetails.email || userEmail || "",
  });
  const [touched, setTouched] = useState({
    name: false,
    phone: false,
    address: false,
  });
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [confirmedOrder, setConfirmedOrder] =
    useState<ConfirmedOrderState | null>(null);

  const uniqueSavedAddresses = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const raw of savedAddresses) {
      const cleaned = raw.trim();
      if (!cleaned) continue;
      const key = cleaned.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      list.push(cleaned);
    }
    return list;
  }, [savedAddresses]);

  useEffect(() => {
    if (!open) return;
    setDirectQuantity(items[0]?.quantity && items[0].quantity > 0 ? items[0].quantity : 1);
    setCustomer({
      name: initialCustomerDetails.name || "",
      phone: initialCustomerDetails.phone || "",
      address: initialCustomerDetails.address || "",
      email: initialCustomerDetails.email || userEmail || "",
    });
    setTouched({ name: false, phone: false, address: false });
    setFormError("");
    setSubmitting(false);
    setConfirmedOrder(null);
    // Reset cleanly when opened for a new checkout session
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mode, userEmail]);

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
    if (mode === "direct") {
      return items.slice(0, 1).map((item) => ({
        ...item,
        quantity: directQuantity,
      }));
    }
    return items;
  }, [mode, items, directQuantity]);

  const totals = useMemo(() => calculateCartTotals(activeItems), [activeItems]);

  if (!open) return null;

  const trimmedName = customer.name.trim();
  const trimmedPhone = customer.phone.trim();
  const trimmedEmail = (customer.email ?? "").trim();
  const trimmedAddress = customer.address.trim();

  const nameError = !trimmedName ? "Full name is required." : "";
  const phoneError = !trimmedPhone
    ? "Phone number is required."
    : !validateIndianPhone(trimmedPhone)
      ? "Enter a valid 10-digit Indian mobile number."
      : "";
  const addressError = !trimmedAddress ? "Delivery address is required." : "";

  const isFormValid =
    !nameError && !phoneError && !addressError && activeItems.length > 0;

  const handleAdjustQuantity = (item: CartItem, delta: number) => {
    if (mode === "direct") {
      setDirectQuantity((prev) => Math.max(1, prev + delta));
    } else if (onUpdateCartQty) {
      if (item.quantity + delta >= 1) {
        onUpdateCartQty(item.product.id, item.selectedOption, delta);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({ name: true, phone: true, address: true });

    if (!isFormValid) {
      setFormError(
        nameError || phoneError || addressError || "Please complete all required fields."
      );
      return;
    }

    const orderCustomer: CustomerDetails = {
      name: trimmedName,
      phone: trimmedPhone,
      email: trimmedEmail,
      address: trimmedAddress,
    };

    setSubmitting(true);
    setFormError("");

    try {
      const orderId = await createOrder(orderCustomer, activeItems, totals.total);
      const whatsAppUrl = buildWhatsAppOrderUrl(
        activeItems,
        orderCustomer,
        orderId
      );
      onOrderCreated(orderId, orderCustomer);
      setConfirmedOrder({
        orderId,
        items: activeItems,
        total: totals.total,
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
    if (mode === "cart" && onClearCartAfterOrder) {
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
                  : "Review your cart and confirm delivery details."}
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
                  Your order has been saved. Use the button below to send the confirmation message on WhatsApp.
                </p>
              </div>

              {/* Order Summary */}
              <div className="bg-[#F8FAFC] rounded-2xl border border-[#E2E8F0] p-4 space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Order Summary
                </h3>
                <div className="space-y-2">
                  {confirmedOrder.items.map((item) => {
                    const unit = item.product.effectivePrice;
                    return (
                      <div
                        key={`${item.product.id}__${item.selectedOption || ""}`}
                        className="flex items-start justify-between gap-3 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-[#132238] leading-snug">
                            {item.product.name}
                          </p>
                          <p className="text-xs text-slate-500 tabular-nums">
                            {item.product.id}
                            {item.selectedOption ? ` • ${item.selectedOption}` : ""}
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
                <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-sm font-bold text-[#132238]">
                  <span>Total Amount</span>
                  <span className="tabular-nums">
                    {formatINR(confirmedOrder.total)}
                  </span>
                </div>
              </div>

              {/* Customer Details Summary */}
              <div className="bg-[#F8FAFC] rounded-2xl border border-[#E2E8F0] p-4 space-y-1.5 text-xs sm:text-sm">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 pb-1">
                  Customer Details
                </h3>
                <p className="text-[#132238]">
                  <span className="font-semibold text-slate-500">Name: </span>
                  {confirmedOrder.customer.name}
                </p>
                <p className="text-[#132238] tabular-nums">
                  <span className="font-semibold text-slate-500">Phone: </span>
                  {confirmedOrder.customer.phone}
                </p>
                <p className="text-[#132238] break-all">
                  <span className="font-semibold text-slate-500">Email: </span>
                  {confirmedOrder.customer.email?.trim() || "N/A"}
                </p>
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
            <form
              onSubmit={(e) => void handleSubmit(e)}
              className="p-5 space-y-4"
              noValidate
            >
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
                    const key = `${item.product.id}__${item.selectedOption || ""}`;
                    const unit = item.product.effectivePrice;
                    return (
                      <div key={key} className="flex gap-3 items-start">
                        <div className="w-14 h-14 rounded-xl overflow-hidden border border-[#E2E8F0] bg-white shrink-0">
                          <ProductVisual
                            product={item.product}
                            alt={item.product.name}
                            className="w-full h-full"
                            compact
                          />
                        </div>
                        <div className="flex-1 min-w-0 space-y-0.5">
                          <p className="text-sm font-semibold text-[#132238] leading-snug line-clamp-2">
                            {item.product.name}
                          </p>
                          <p className="text-xs text-slate-500 tabular-nums">
                            {item.product.id}
                            {item.selectedOption
                              ? ` • Option: ${item.selectedOption}`
                              : ""}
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

                <div className="pt-2.5 border-t border-[#E2E8F0] flex items-center justify-between text-sm font-bold text-[#132238]">
                  <span>Total Payable</span>
                  <span
                    data-testid="checkout-total-amount"
                    className="text-base font-extrabold tabular-nums"
                  >
                    {formatINR(totals.total)}
                  </span>
                </div>
              </div>

              {/* Customer Inputs */}
              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="checkout-name"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Full Name *
                  </label>
                  <input
                    id="checkout-name"
                    type="text"
                    required
                    value={customer.name}
                    onBlur={() =>
                      setTouched((prev) => ({ ...prev, name: true }))
                    }
                    onChange={(e) => {
                      setCustomer((prev) => ({ ...prev, name: e.target.value }));
                      if (formError) setFormError("");
                    }}
                    placeholder="Enter your full name"
                    className={`w-full h-10 px-3 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-[#009B9E] ${
                      touched.name && nameError
                        ? "border-[#E11D5A]"
                        : "border-[#CBD5E1]"
                    }`}
                  />
                  {touched.name && nameError && (
                    <p className="text-[11px] font-medium text-[#E11D5A] mt-1">
                      {nameError}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="checkout-phone"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Phone Number *
                  </label>
                  <input
                    id="checkout-phone"
                    type="tel"
                    inputMode="tel"
                    required
                    value={customer.phone}
                    onBlur={() =>
                      setTouched((prev) => ({ ...prev, phone: true }))
                    }
                    onChange={(e) => {
                      setCustomer((prev) => ({ ...prev, phone: e.target.value }));
                      if (formError) setFormError("");
                    }}
                    placeholder="10-digit Indian mobile number"
                    className={`w-full h-10 px-3 rounded-xl border text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#009B9E] ${
                      touched.phone && phoneError
                        ? "border-[#E11D5A]"
                        : "border-[#CBD5E1]"
                    }`}
                  />
                  {touched.phone && phoneError && (
                    <p className="text-[11px] font-medium text-[#E11D5A] mt-1">
                      {phoneError}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="checkout-email"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Customer Email{" "}
                    <span className="font-normal text-slate-400">
                      (optional)
                    </span>
                  </label>
                  <input
                    id="checkout-email"
                    type="email"
                    value={customer.email ?? ""}
                    onChange={(e) =>
                      setCustomer((prev) => ({
                        ...prev,
                        email: e.target.value,
                      }))
                    }
                    placeholder="you@example.com"
                    className="w-full h-10 px-3 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label
                      htmlFor="checkout-address"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Delivery Address *
                    </label>
                  </div>

                  {uniqueSavedAddresses.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mb-2">
                      {uniqueSavedAddresses.map((saved, idx) => {
                        const isSelected =
                          customer.address.trim() === saved;
                        return (
                          <button
                            key={`${idx}-${saved.slice(0, 20)}`}
                            type="button"
                            onClick={() => {
                              setCustomer((prev) => ({
                                ...prev,
                                address: saved,
                              }));
                              setTouched((prev) => ({
                                ...prev,
                                address: true,
                              }));
                              if (formError) setFormError("");
                            }}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition cursor-pointer max-w-full ${
                              isSelected
                                ? "bg-[#E6F6F6] border-[#009B9E] text-[#007F82]"
                                : "bg-white border-[#CBD5E1] text-slate-600 hover:border-[#009B9E]"
                            }`}
                          >
                            <MapPin className="w-3 h-3 shrink-0" />
                            <span className="truncate">
                              {uniqueSavedAddresses.length === 1
                                ? "Use saved address"
                                : `Saved address ${idx + 1}`}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <textarea
                    id="checkout-address"
                    rows={3}
                    required
                    value={customer.address}
                    onBlur={() =>
                      setTouched((prev) => ({ ...prev, address: true }))
                    }
                    onChange={(e) => {
                      setCustomer((prev) => ({
                        ...prev,
                        address: e.target.value,
                      }));
                      if (formError) setFormError("");
                    }}
                    placeholder="Full address including landmark and pincode"
                    className={`w-full px-3 py-2 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-[#009B9E] resize-none ${
                      touched.address && addressError
                        ? "border-[#E11D5A]"
                        : "border-[#CBD5E1]"
                    }`}
                  />
                  {touched.address && addressError && (
                    <p className="text-[11px] font-medium text-[#E11D5A] mt-1">
                      {addressError}
                    </p>
                  )}
                </div>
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
                disabled={!isFormValid || submitting}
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
                    : "Confirm Order & Send on WhatsApp"}
                </span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
