import { useState } from "react";
import {
  Loader2,
  MapPin,
  Phone,
  RefreshCw,
  ShoppingBag,
} from "lucide-react";
import { updateOrderStatus } from "../../services/api";
import type { OrderRecord, OrderStatus } from "../../types";
import {
  buildCustomerWhatsAppHref,
  ORDER_STATUSES,
} from "../../utils/adminUtils";
import { formatINR } from "../../utils/productUtils";
import { WhatsAppIcon } from "../WhatsAppIcon";

interface AdminOrdersTabProps {
  orders: OrderRecord[];
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  onOrderStatusUpdated: (orderId: string, status: OrderStatus) => void;
  onNotify: (type: "success" | "error" | "info", text: string) => void;
}

const STATUS_STYLE: Record<OrderStatus, string> = {
  Pending: "bg-amber-50 text-amber-800 border-amber-200",
  Confirmed: "bg-[#E6F6F6] text-[#007F82] border-[#009B9E]/30",
  Shipped: "bg-sky-50 text-sky-800 border-sky-200",
  Delivered: "bg-emerald-50 text-emerald-800 border-emerald-200",
  Cancelled: "bg-rose-50 text-[#E11D5A] border-rose-200",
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

  const handleStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    setUpdatingId(orderId);
    try {
      await updateOrderStatus(orderId, nextStatus);
      onOrderStatusUpdated(orderId, nextStatus);
      onNotify("success", `Order ${orderId} marked as ${nextStatus}`);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Could not update order status.";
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
            Track incoming WhatsApp orders and update fulfillment status.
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
            Customer orders placed through the Cart Checkout modal will appear here automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((order) => {
            const isUpdating = updatingId === order.orderId;
            return (
              <article
                key={order.orderId}
                className="bg-white rounded-2xl border border-[#E2E8F0] p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-[#132238] tabular-nums">
                        {order.orderId}
                      </span>
                      <span className="text-xs text-slate-400">
                        {order.date}
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-[#132238] mt-0.5">
                      {order.customerName}
                    </h3>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isUpdating && (
                      <Loader2 className="w-4 h-4 animate-spin text-[#009B9E]" />
                    )}
                    <label
                      htmlFor={`status-${order.orderId}`}
                      className="sr-only"
                    >
                      Status for order {order.orderId}
                    </label>
                    <select
                      id={`status-${order.orderId}`}
                      value={order.status}
                      disabled={isUpdating}
                      onChange={(e) =>
                        void handleStatusChange(
                          order.orderId,
                          e.target.value as OrderStatus
                        )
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
                  </div>
                </div>

                <div className="text-xs text-slate-600 space-y-1.5">
                  <p className="font-medium text-[#132238]">
                    {order.itemsSummary}
                  </p>
                  {order.address && (
                    <p className="flex items-start gap-1.5 text-slate-500">
                      <MapPin
                        className="w-3.5 h-3.5 mt-0.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{order.address}</span>
                    </p>
                  )}
                </div>

                <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-base font-extrabold text-[#132238] tabular-nums">
                    {formatINR(order.total)}
                  </span>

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
