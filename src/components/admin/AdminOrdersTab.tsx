import { useState } from "react";
import {
  Loader2,
  MapPin,
  Phone,
  RefreshCw,
  Save,
  ShoppingBag,
  Truck,
} from "lucide-react";
import { updateOrderStatus } from "../../services/api";
import { updateOrderInFirestore } from "../../services/userFirestore";
import type { OrderRecord, OrderStatus, PaymentStatus } from "../../types";
import {
  buildCustomerWhatsAppHref,
  ORDER_STATUSES,
  PAYMENT_STATUSES,
} from "../../utils/adminUtils";
import { formatINR } from "../../utils/productUtils";
import { WhatsAppIcon } from "../WhatsAppIcon";

interface AdminOrdersTabProps {
  orders: OrderRecord[];
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  onOrderStatusUpdated: (
    orderId: string,
    status: OrderStatus,
    extras?: { paymentStatus?: PaymentStatus; trackingId?: string }
  ) => void;
  onNotify: (type: "success" | "error" | "info", text: string) => void;
}

const STATUS_STYLE: Record<OrderStatus, string> = {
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

export function AdminOrdersTab({
  orders,
  loading,
  error,
  onRefresh,
  onOrderStatusUpdated,
  onNotify,
}: AdminOrdersTabProps) {
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [trackingDrafts, setTrackingDrafts] = useState<Record<string, string>>(
    {}
  );

  const handleSaveOrderMeta = async (
    order: OrderRecord,
    updates: {
      status?: OrderStatus;
      paymentStatus?: PaymentStatus;
      trackingId?: string;
    }
  ) => {
    const nextStatus = updates.status ?? order.status;
    const nextPaymentStatus = updates.paymentStatus ?? order.paymentStatus;
    const nextTrackingId =
      updates.trackingId !== undefined
        ? updates.trackingId
        : trackingDrafts[order.orderId] ?? order.trackingId;

    setUpdatingId(order.orderId);
    try {
      await updateOrderStatus(order.orderId, nextStatus, {
        paymentStatus: nextPaymentStatus,
        trackingId: nextTrackingId,
      });
      await updateOrderInFirestore(order.orderId, {
        status: nextStatus,
        paymentStatus: nextPaymentStatus,
        trackingId: nextTrackingId,
      });
      onOrderStatusUpdated(order.orderId, nextStatus, {
        paymentStatus: nextPaymentStatus,
        trackingId: nextTrackingId,
      });
      onNotify("success", `Updated order ${order.orderId}`);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Could not update order.";
      onNotify("error", msg);
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-[#132238]">
            Orders ({orders.length})
          </h2>
          <p className="text-xs text-slate-500">
            Manage fulfillment status, payment status, courier tracking, and WhatsApp follow-ups.
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-[#E2E8F0] bg-white hover:border-[#009B9E] text-xs font-semibold text-[#132238] transition cursor-pointer shrink-0 disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <p
          role="alert"
          className="text-xs font-semibold text-[#E11D5A] bg-rose-50 border border-rose-200 rounded-xl px-4 py-3"
        >
          {error}
        </p>
      )}

      {loading && orders.length === 0 ? (
        <div className="space-y-3">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="bg-white rounded-2xl border border-[#E2E8F0] p-4 animate-pulse space-y-2.5"
            >
              <div className="h-4 bg-slate-200 rounded w-1/3" />
              <div className="h-3 bg-slate-100 rounded w-2/3" />
              <div className="h-8 bg-slate-100 rounded w-1/2" />
            </div>
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-[#CBD5E1] px-6 py-12 text-center space-y-2.5">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[#E6F6F6] text-[#009B9E] flex items-center justify-center">
            <ShoppingBag className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-[#132238]">No orders yet</h3>
          <p className="text-xs text-slate-500 max-w-xs mx-auto">
            Customer orders placed through checkout will appear here automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((order) => {
            const isUpdating = updatingId === order.orderId;
            const trackingValue =
              trackingDrafts[order.orderId] ?? order.trackingId;
            return (
              <article
                key={order.orderId}
                data-testid={`admin-order-card-${order.orderId}`}
                className="bg-white rounded-2xl border border-[#E2E8F0] p-4 space-y-3"
              >
                {/* Header row */}
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-[#132238] tabular-nums">
                        {order.orderId}
                      </span>
                      <span className="text-xs text-slate-400">
                        {order.date}
                      </span>
                      {order.addressType && (
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-semibold">
                          {order.addressType}
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-semibold text-[#132238] mt-0.5">
                      {order.customerName}
                      {order.customerEmail && (
                        <span className="text-xs font-normal text-slate-400 ml-2">
                          {order.customerEmail}
                        </span>
                      )}
                    </h3>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap shrink-0">
                    {isUpdating && (
                      <Loader2 className="w-4 h-4 animate-spin text-[#009B9E]" />
                    )}
                    <label
                      htmlFor={`status-${order.orderId}`}
                      className="sr-only"
                    >
                      Order status for {order.orderId}
                    </label>
                    <select
                      id={`status-${order.orderId}`}
                      data-testid={`order-status-select-${order.orderId}`}
                      value={order.status}
                      disabled={isUpdating}
                      onChange={(e) =>
                        void handleSaveOrderMeta(order, {
                          status: e.target.value as OrderStatus,
                        })
                      }
                      className={`h-8 px-2.5 rounded-lg border text-xs font-bold cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#009B9E] ${
                        STATUS_STYLE[order.status]
                      }`}
                    >
                      {ORDER_STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>

                    <label
                      htmlFor={`pay-status-${order.orderId}`}
                      className="sr-only"
                    >
                      Payment status for {order.orderId}
                    </label>
                    <select
                      id={`pay-status-${order.orderId}`}
                      data-testid={`order-payment-status-${order.orderId}`}
                      value={order.paymentStatus}
                      disabled={isUpdating}
                      onChange={(e) =>
                        void handleSaveOrderMeta(order, {
                          paymentStatus: e.target.value as PaymentStatus,
                        })
                      }
                      className="h-8 px-2 rounded-lg border border-[#CBD5E1] bg-white text-xs font-semibold text-[#132238] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
                    >
                      {PAYMENT_STATUSES.map((ps) => (
                        <option key={ps} value={ps}>
                          Pay: {ps}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Items + full structured address */}
                <div className="text-xs text-slate-600 space-y-1.5 bg-[#F8FAFC] rounded-xl border border-[#E2E8F0] p-3">
                  <p className="font-semibold text-[#132238]">
                    {order.itemsSummary}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600">
                    <span>
                      Method:{" "}
                      <strong className="text-[#132238]">
                        {order.paymentMethod || "COD"}
                      </strong>
                    </span>
                    <span className="tabular-nums">
                      Delivery Charge:{" "}
                      <strong className="text-[#132238]">
                        {order.deliveryCharge > 0
                          ? formatINR(order.deliveryCharge)
                          : "FREE"}
                      </strong>
                    </span>
                    {order.alternatePhone && (
                      <span className="tabular-nums">
                        Alt Phone: <strong>{order.alternatePhone}</strong>
                      </span>
                    )}
                  </div>
                  {order.address && (
                    <p className="flex items-start gap-1.5 text-slate-600 pt-0.5">
                      <MapPin
                        className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#009B9E]"
                        aria-hidden="true"
                      />
                      <span>
                        {order.address}
                        {order.pinCode && !order.address.includes(order.pinCode)
                          ? ` - ${order.pinCode}`
                          : ""}
                      </span>
                    </p>
                  )}
                  {(order.cityDistrict || order.state || order.landmark) && (
                    <p className="text-[11px] text-slate-500 pl-5">
                      {[
                        order.cityDistrict,
                        order.state,
                        order.landmark ? `Landmark: ${order.landmark}` : "",
                      ]
                        .filter(Boolean)
                        .join(" • ")}
                    </p>
                  )}
                  {order.deliveryNote && (
                    <p className="text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200/70 rounded-lg px-2 py-1">
                      Note: {order.deliveryNote}
                    </p>
                  )}
                </div>

                {/* Tracking ID / Courier editor */}
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1 min-w-0">
                    <Truck
                      className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      aria-label={`Tracking ID or courier for ${order.orderId}`}
                      data-testid={`order-tracking-input-${order.orderId}`}
                      value={trackingValue}
                      onChange={(e) =>
                        setTrackingDrafts((prev) => ({
                          ...prev,
                          [order.orderId]: e.target.value,
                        }))
                      }
                      placeholder="Tracking ID / Courier (e.g., DTDC - D12345678)"
                      className="w-full h-9 pl-8 pr-3 rounded-lg border border-[#CBD5E1] text-xs text-[#132238] focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
                    />
                  </div>
                  <button
                    type="button"
                    data-testid={`order-tracking-save-${order.orderId}`}
                    disabled={isUpdating}
                    onClick={() =>
                      void handleSaveOrderMeta(order, {
                        trackingId: trackingValue,
                      })
                    }
                    className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#132238] hover:bg-[#1C3150] disabled:opacity-60 text-white text-xs font-bold shrink-0 cursor-pointer transition"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Save Tracking</span>
                  </button>
                </div>

                {/* Footer: total + contact */}
                <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 block">
                      Grand Total
                    </span>
                    <span className="text-base font-extrabold text-[#132238] tabular-nums">
                      {formatINR(order.total)}
                    </span>
                  </div>

                  {order.phone && (
                    <div className="flex items-center gap-2">
                      <a
                        href={`tel:${order.phone.replace(/\s+/g, "")}`}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[#E2E8F0] bg-white hover:bg-slate-50 text-xs font-semibold text-[#132238] transition tabular-nums"
                      >
                        <Phone className="w-3.5 h-3.5 text-[#009B9E]" />
                        <span>Call</span>
                      </a>
                      <a
                        href={buildCustomerWhatsAppHref(
                          order.phone,
                          order.orderId
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#009B9E] hover:bg-[#007F82] text-xs font-semibold text-white transition"
                      >
                        <WhatsAppIcon className="w-3.5 h-3.5" />
                        <span>WhatsApp</span>
                      </a>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
