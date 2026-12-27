import { useState } from "react";
import { ChevronLeft, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import type {
  CartItem,
  CustomerDetails,
  SavedAddress,
  StorefrontSettings,
} from "../types";
import { calculateDeliverySummary } from "../utils/addressUtils";
import {
  calculateCartTotals,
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
  initialCustomerDetails: CustomerDetails;
  userEmail?: string;
  savedAddresses: SavedAddress[];
  onSaveAddress: (
    address: Omit<SavedAddress, "id" | "updatedAt"> & { id?: string }
  ) => Promise<void>;
  onDeleteAddress: (id: string) => Promise<void>;
  onSetDefaultAddress: (id: string) => Promise<void>;
  onOrderCreated: (orderId: string, customer: CustomerDetails) => void;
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

  const totals = calculateCartTotals(items);
  const delivery = calculateDeliverySummary(totals.subtotal, settings);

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
          {/* Cart Item List */}
          <div className="space-y-3">
            {items.map((item) => {
              const key = getCartLineKey(item);
              const variant = formatCartItemVariant(item);
              return (
                <div
                  key={key}
                  data-testid={`cart-line-${key}`}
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
                      {variant && (
                        <>
                          <span aria-hidden="true">&bull;</span>
                          <span className="font-semibold text-[#132238]">
                            {variant}
                          </span>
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
            {delivery.amountLeftForFreeDelivery > 0 && (
              <p className="text-xs font-semibold text-[#007F82] bg-[#E6F6F6] rounded-lg px-3 py-1.5">
                Add {formatINR(delivery.amountLeftForFreeDelivery)} more for FREE delivery
              </p>
            )}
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
