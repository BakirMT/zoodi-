import {
  AlertTriangle,
  ArrowRight,
  ImageOff,
  IndianRupee,
  Package,
  RefreshCw,
  ShoppingBag,
  Tag,
} from "lucide-react";
import type { OrderRecord, Product } from "../../types";
import { computeAdminAnalytics } from "../../utils/adminUtils";
import { formatINR } from "../../utils/productUtils";
import { ProductVisual } from "../ProductVisual";

interface AdminAnalyticsTabProps {
  products: Product[];
  orders: OrderRecord[];
  ordersLoading: boolean;
  onRefreshAll: () => void;
  onEditProduct: (productId: string) => void;
}

const BAR_COLORS = [
  "bg-[#009B9E]",
  "bg-[#132238]",
  "bg-[#F59E0B]",
  "bg-[#E11D5A]",
  "bg-[#F96B3A]",
  "bg-[#0EA5E9]",
];

export function AdminAnalyticsTab({
  products,
  orders,
  ordersLoading,
  onRefreshAll,
  onEditProduct,
}: AdminAnalyticsTabProps) {
  const stats = computeAdminAnalytics(products, orders);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-[#132238]">
            Store Overview
          </h2>
          <p className="text-xs text-slate-500">
            Live metrics calculated from your Google Sheet catalog and orders.
          </p>
        </div>
        <button
          type="button"
          onClick={onRefreshAll}
          disabled={ordersLoading}
          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-[#E2E8F0] bg-white hover:border-[#009B9E] text-xs font-semibold text-[#132238] transition cursor-pointer shrink-0 disabled:opacity-60"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${ordersLoading ? "animate-spin" : ""}`}
          />
          <span>Refresh</span>
        </button>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* KPI 1: Total Products */}
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Total Products
            </span>
            <Package className="w-4 h-4 text-[#009B9E]" aria-hidden="true" />
          </div>
          <p className="text-2xl font-extrabold text-[#132238] tabular-nums">
            {stats.totalProducts}
          </p>
          <p className="text-[11px] font-medium tabular-nums">
            <span className="text-[#007F82]">
              {stats.publishedCount} published
            </span>
            <span className="text-slate-300 mx-1">&middot;</span>
            <span className="text-[#D97706]">{stats.draftCount} draft</span>
          </p>
        </div>

        {/* KPI 2: Stock Health */}
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Stock Status
            </span>
            <AlertTriangle
              className="w-4 h-4 text-[#F59E0B]"
              aria-hidden="true"
            />
          </div>
          <p className="text-2xl font-extrabold text-[#132238] tabular-nums">
            {stats.inStockCount}
            <span className="text-sm font-semibold text-slate-400">
              {" "}
              in stock
            </span>
          </p>
          <p className="text-[11px] font-medium tabular-nums">
            <span className="text-[#D97706]">{stats.lowStockCount} low</span>
            <span className="text-slate-300 mx-1">&middot;</span>
            <span className="text-[#E11D5A]">
              {stats.outOfStockCount} out
            </span>
          </p>
        </div>

        {/* KPI 3: Total Orders & Revenue */}
        <div className="bg-[#132238] text-white rounded-2xl border border-[#132238] p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-300">
              Orders &amp; Revenue
            </span>
            <IndianRupee
              className="w-4 h-4 text-[#00D4D8]"
              aria-hidden="true"
            />
          </div>
          <p className="text-2xl font-extrabold text-white tabular-nums">
            {ordersLoading ? "…" : formatINR(stats.totalRevenue)}
          </p>
          <p className="text-[11px] text-slate-300 flex items-center gap-1 tabular-nums">
            <ShoppingBag className="w-3 h-3" aria-hidden="true" />
            <span>
              {stats.totalOrders}{" "}
              {stats.totalOrders === 1 ? "order" : "orders"} recorded
            </span>
          </p>
        </div>

        {/* KPI 4: Missing Photos / Price */}
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Needs Attention
            </span>
            <ImageOff className="w-4 h-4 text-[#E11D5A]" aria-hidden="true" />
          </div>
          <p className="text-2xl font-extrabold text-[#132238] tabular-nums">
            {stats.needsAttentionProducts.length}
          </p>
          <p className="text-[11px] font-medium tabular-nums">
            <span className="text-[#E11D5A]">
              {stats.missingPhotoProducts.length} no photo
            </span>
            <span className="text-slate-300 mx-1">&middot;</span>
            <span className="text-[#D97706]">
              {stats.missingPriceProducts.length} no price
            </span>
          </p>
        </div>
      </div>

      {/* Category Breakdown + Needs Attention Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Category Breakdown */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-5 space-y-4">
          <h3 className="text-sm font-bold text-[#132238]">
            Category Breakdown
          </h3>
          {stats.categoryBreakdown.length === 0 ? (
            <p className="text-xs text-slate-500">No products loaded yet.</p>
          ) : (
            <ul className="space-y-3">
              {stats.categoryBreakdown.map((item, idx) => (
                <li key={item.category} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#132238]">
                      {item.category}
                    </span>
                    <span className="text-slate-500 tabular-nums font-medium">
                      {item.count} ({item.percentage}%)
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        BAR_COLORS[idx % BAR_COLORS.length]
                      }`}
                      style={{ width: `${Math.max(item.percentage, 6)}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Missing Photos / Price Quick-Fix List */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#132238]">
              Missing Photos or Price
            </h3>
            <span className="text-xs font-medium text-slate-500 tabular-nums">
              {stats.needsAttentionProducts.length} items
            </span>
          </div>

          {stats.needsAttentionProducts.length === 0 ? (
            <p className="text-sm text-[#007F82] bg-[#E6F6F6] rounded-xl px-4 py-5 text-center font-medium">
              Every product has real photos and pricing configured.
            </p>
          ) : (
            <div className="divide-y divide-[#E2E8F0] max-h-[340px] overflow-y-auto pr-1">
              {stats.needsAttentionProducts.map(
                ({ product, missingPhoto, missingPrice }) => (
                  <div
                    key={product.id}
                    className="py-2.5 flex items-center gap-3"
                  >
                    <div className="w-11 h-11 rounded-lg overflow-hidden border border-[#E2E8F0] shrink-0">
                      <ProductVisual
                        product={product}
                        alt={product.name}
                        className="w-full h-full"
                        compact
                      />
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className="text-xs sm:text-sm font-semibold text-[#132238] truncate">
                        {product.name}
                      </p>
                      <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                        <span className="tabular-nums font-medium">
                          {product.id}
                        </span>
                        {missingPhoto && (
                          <span className="inline-flex items-center gap-1 text-[#E11D5A] font-medium">
                            <ImageOff className="w-3 h-3" aria-hidden="true" />
                            No sheet photo
                          </span>
                        )}
                        {missingPrice && (
                          <span className="inline-flex items-center gap-1 text-[#D97706] font-medium">
                            <Tag className="w-3 h-3" aria-hidden="true" />
                            Missing price
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onEditProduct(product.id)}
                      className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-[#E6F6F6] hover:bg-[#009B9E] text-[#007F82] hover:text-white text-xs font-semibold transition cursor-pointer shrink-0"
                    >
                      <span>Fix</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                )
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
