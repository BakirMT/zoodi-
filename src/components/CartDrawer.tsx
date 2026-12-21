import { useEffect, useState } from "react";
import {
  CheckCircle2,
  ChevronLeft,
  Loader2,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from "lucide-react";
import { createOrder } from "../services/api";
import type { CartItem, CustomerDetails } from "../types";
import {
  buildWhatsAppOrderUrl,
  calculateCartTotals,
  formatINR,
} from "../utils/productUtils";
import { ProductVisual } from "./ProductVisual";
import { WhatsAppIcon } from "./WhatsAppIcon";

interface CartDrawerProps {
  items: CartItem[];
  initialCustomerDetails: CustomerDetails;
  onOrderCreated: (orderId: string, customer: CustomerDetails) => void;
  onBack: () => void;
  onUpdateQty: (productId: string, selectedOption: string | undefined, delta: number) => void;
  onRemoveItem: (productId: string, selectedOption: string | undefined) => void;
  onClearAll: () => void;
  onContinueShopping: () => void;
}

export function CartDrawer({
  items,
  initialCustomerDetails,
  onOrderCreated,
  onBack,
  onUpdateQty,
  onRemoveItem,
  onClearAll,
  onContinueShopping,
}: CartDrawerProps) {
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [createdOrder, setCreatedOrder] = useState<{
    orderId: string;
    whatsAppUrl: string;
  } | null>(null);

  const [customer, setCustomer] = useState<CustomerDetails>(
    initialCustomerDetails
  );

  useEffect(() => {
    setCustomer((prev) => ({
      name: prev.name || initialCustomerDetails.name,
      phone: prev.phone || initialCustomerDetails.phone,
      address: prev.address || initialCustomerDetails.address,
    }));
  }, [initialCustomerDetails]);

  const totals = calculateCartTotals(items);

  const openCheckoutModal = () => {
    setFormError("");
    setCreatedOrder(null);
    setCheckoutOpen(true);
  };

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = customer.name.trim();
    const phone = customer.phone.trim();
    const address = customer.address.trim();

    if (!name) {
      setFormError("Please enter your full name.");
      return;
    }
    if (phone.replace(/\D/g, "").length < 10) {
      setFormError("Please enter a valid 10-digit phone number.");
      return;
    }
    if (!address) {
      setFormError("Please enter your delivery address.");
      return;
    }

    setSubmitting(true);
    setFormError("");

    try {
      const orderId = await createOrder(
        { name, phone, address },
        items,
        totals.total
      );
      onOrderCreated(orderId, { name, phone, address });
      const whatsAppUrl = buildWhatsAppOrderUrl(
        items,
        { name, phone, address },
        orderId
      );
      setCreatedOrder({ orderId, whatsAppUrl });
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

  const handleFinishOrder = () => {
    setCheckoutOpen(false);
    setCreatedOrder(null);
    onClearAll();
    onContinueShopping();
  };

  return (
    <section
      aria-label="Shopping cart"
      className="max-w-3xl mx-auto px-3 sm:px-6 pt-3 pb-28 md:pb-12"
    >
      {/* Header matching Screen 03 */}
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
          {/* Cart Item List */}
          <div className="space-y-3">
            {items.map((item) => {
              const key = `${item.product.id}__${item.selectedOption || ""}`;
              return (
                <div
                  key={key}
                  className="bg-white rounded-2xl border border-[#E2E8F0] p-3 sm:p-4 flex gap-3.5 items-start"
                >
                  <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl overflow-hidden shrink-0 border border-[#E2E8F0]">
                    <ProductVisual
                      product={item.product}
                      alt={item.product.name}
                      className="w-full h-full"
                    />
                  </div>

                  <div className="flex-1 min-w-0 space-y-1">
                    <h3 className="text-sm sm:text-base font-semibold text-[#132238] leading-snug line-clamp-2">
                      {item.product.name}
                    </h3>
                    <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 text-xs text-slate-500">
                      <span className="tabular-nums font-medium">{item.product.id}</span>
                      {item.selectedOption && (
                        <>
                          <span aria-hidden="true">&bull;</span>
                          <span>Option: {item.selectedOption}</span>
                        </>
                      )}
                    </div>
                    <p className="text-sm sm:text-base font-bold text-[#132238] tabular-nums pt-0.5">
                      {formatINR(item.product.effectivePrice)}
                    </p>

                    <div className="flex items-center justify-between pt-2">
                      <div className="inline-flex items-center gap-1 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-0.5">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateQty(item.product.id, item.selectedOption, -1)
                          }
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
                          onClick={() =>
                            onUpdateQty(item.product.id, item.selectedOption, 1)
                          }
                          aria-label={`Increase quantity for ${item.product.name}`}
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-[#132238] hover:bg-white transition cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          onRemoveItem(item.product.id, item.selectedOption)
                        }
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

          {/* Summary Box */}
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between text-sm text-slate-600">
              <span>Subtotal</span>
              <span className="font-semibold text-[#132238] tabular-nums">
                {formatINR(totals.subtotal)}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm text-slate-600">
              <span>Delivery</span>
              <span className="font-bold text-[#009B9E]">FREE</span>
            </div>
            <div className="border-t border-[#E2E8F0] pt-3 flex items-center justify-between">
              <span className="text-base font-bold text-[#132238]">
                Total Amount
              </span>
              <span
                data-testid="cart-total-amount"
                className="text-lg font-extrabold text-[#132238] tabular-nums"
              >
                {formatINR(totals.total)}
              </span>
            </div>
            {totals.hasUnpricedItems && (
              <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                Some items are priced on request — final total will be confirmed on WhatsApp.
              </p>
            )}
          </div>

          {/* Primary WhatsApp Order Button -> opens Checkout Modal */}
          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              data-testid="open-checkout-modal-btn"
              onClick={openCheckoutModal}
              className="w-full h-13 rounded-xl bg-[#009B9E] hover:bg-[#007F82] active:scale-[0.99] text-white text-sm sm:text-base font-bold inline-flex items-center justify-center gap-2 shadow-md shadow-[#009B9E]/20 transition cursor-pointer"
            >
              <WhatsAppIcon className="w-5 h-5" />
              <span>Order via WhatsApp</span>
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

      {/* Quick Checkout Modal */}
      {checkoutOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Customer checkout details"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-[#132238]/55 backdrop-blur-xs"
            onClick={() => !submitting && setCheckoutOpen(false)}
            aria-hidden="true"
          />

          <div className="relative z-10 w-full max-w-md bg-white rounded-3xl shadow-2xl border border-[#E2E8F0] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
              <h2 className="text-base font-bold text-[#132238]">
                {createdOrder ? "Order Logged!" : "Delivery Details"}
              </h2>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setCheckoutOpen(false)}
                aria-label="Close checkout dialog"
                className="w-8 h-8 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {createdOrder ? (
              <div className="p-6 text-center space-y-4">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-[#E6F6F6] text-[#009B9E] flex items-center justify-center">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Order ID
                  </p>
                  <p className="text-xl font-extrabold text-[#132238] tabular-nums">
                    {createdOrder.orderId}
                  </p>
                  <p className="text-sm text-slate-600 pt-1">
                    Your order has been saved. Tap below to send it directly to ZOODI on WhatsApp.
                  </p>
                </div>

                <a
                  data-testid="whatsapp-order-link"
                  href={createdOrder.whatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full h-12 rounded-xl bg-[#009B9E] hover:bg-[#007F82] text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition"
                >
                  <WhatsAppIcon className="w-5 h-5" />
                  <span>Send Order on WhatsApp</span>
                </a>

                <button
                  type="button"
                  onClick={handleFinishOrder}
                  className="w-full h-10 text-xs font-semibold text-slate-600 hover:text-[#132238] cursor-pointer"
                >
                  Clear Cart &amp; Continue Shopping
                </button>
              </div>
            ) : (
              <form onSubmit={(e) => void handleCheckoutSubmit(e)} className="p-5 space-y-3.5">
                <p className="text-xs text-slate-500">
                  Enter your delivery information to log your order and generate your Order ID for WhatsApp confirmation.
                </p>

                <div>
                  <label
                    htmlFor="checkout-name"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Customer Name *
                  </label>
                  <input
                    id="checkout-name"
                    type="text"
                    required
                    value={customer.name}
                    onChange={(e) =>
                      setCustomer((prev) => ({ ...prev, name: e.target.value }))
                    }
                    placeholder="Enter your full name"
                    className="w-full h-10 px-3 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
                  />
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
                    required
                    value={customer.phone}
                    onChange={(e) =>
                      setCustomer((prev) => ({ ...prev, phone: e.target.value }))
                    }
                    placeholder="+91 XXXXX XXXXX"
                    className="w-full h-10 px-3 rounded-xl border border-[#CBD5E1] text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="checkout-address"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Delivery Address *
                  </label>
                  <textarea
                    id="checkout-address"
                    rows={3}
                    required
                    value={customer.address}
                    onChange={(e) =>
                      setCustomer((prev) => ({
                        ...prev,
                        address: e.target.value,
                      }))
                    }
                    placeholder="House / Street, City, State, Pincode"
                    className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:ring-2 focus:ring-[#009B9E] resize-none"
                  />
                </div>

                {formError && (
                  <p
                    role="alert"
                    className="text-xs font-semibold text-[#E11D5A] bg-rose-50 border border-rose-200 rounded-lg px-3 py-2"
                  >
                    {formError}
                  </p>
                )}

                <div className="flex items-center justify-between text-sm font-bold text-[#132238] pt-1 border-t border-[#E2E8F0]">
                  <span>Total Payable</span>
                  <span className="tabular-nums">{formatINR(totals.total)}</span>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-12 rounded-xl bg-[#132238] hover:bg-[#1C3150] disabled:opacity-60 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <WhatsAppIcon className="w-4 h-4" />
                  )}
                  <span>
                    {submitting
                      ? "Logging Order..."
                      : "Confirm Order & Continue to WhatsApp"}
                  </span>
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
