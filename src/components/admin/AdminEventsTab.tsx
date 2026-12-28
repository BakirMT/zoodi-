import { useMemo, useState } from "react";
import {
  Check,
  Loader2,
  Percent,
  Plus,
  Search,
  Sparkles,
  Tag,
  Ticket,
  Trash2,
  X,
} from "lucide-react";
import { updateProductEvent } from "../../services/api";
import {
  deleteCouponFromFirestore,
  saveCouponToFirestore,
  toggleCouponActiveInFirestore,
} from "../../services/userFirestore";
import type {
  CouponCode,
  EventOffer,
  Product,
  StorefrontSettings,
} from "../../types";
import {
  createEventSlugId,
  isEventActiveNow,
  parseCouponsData,
  parseEventsData,
  serializeCouponsData,
  serializeEventsData,
} from "../../utils/offersUtils";
import { formatINR } from "../../utils/productUtils";

interface AdminEventsTabProps {
  products: Product[];
  settings: StorefrontSettings;
  coupons?: CouponCode[];
  onSaveSettings: (updates: Partial<StorefrontSettings>) => Promise<void>;
  onPatchProductLocal: (productId: string, patch: Partial<Product>) => void;
  onProductsChanged: () => Promise<void>;
  onNotify: (type: "success" | "error" | "info", text: string) => void;
}

export function AdminEventsTab({
  products,
  settings,
  coupons: couponsProp,
  onSaveSettings,
  onPatchProductLocal,
  onProductsChanged,
  onNotify,
}: AdminEventsTabProps) {
  const events = useMemo(
    () => parseEventsData(settings.EVENTS_DATA),
    [settings.EVENTS_DATA]
  );
  const sheetCoupons = useMemo(
    () => parseCouponsData(settings.COUPONS_DATA),
    [settings.COUPONS_DATA]
  );
  const coupons = couponsProp ?? sheetCoupons;

  // Event create/edit form state
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [evTitle, setEvTitle] = useState("");
  const [evBadge, setEvBadge] = useState("");
  const [evBannerText, setEvBannerText] = useState("");
  const [evEndDate, setEvEndDate] = useState("");
  const [evActive, setEvActive] = useState(true);
  const [savingEvent, setSavingEvent] = useState(false);

  // Product assignment state
  const [selectedEventId, setSelectedEventId] = useState<string>(
    () => events[0]?.id ?? ""
  );
  const [productSearch, setProductSearch] = useState("");
  const [productCategoryFilter, setProductCategoryFilter] = useState("All");
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [bulkPercent, setBulkPercent] = useState("15");
  const [offerPriceDrafts, setOfferPriceDrafts] = useState<
    Record<string, string>
  >({});
  const [assigning, setAssigning] = useState(false);
  const [removingProductId, setRemovingProductId] = useState<string | null>(
    null
  );
  const [deletingEventId, setDeletingEventId] = useState<string | null>(null);

  // Coupon form state
  const [editingCouponCode, setEditingCouponCode] = useState<string | null>(
    null
  );
  const [couponCode, setCouponCode] = useState("");
  const [couponType, setCouponType] = useState<"percent" | "flat">("percent");
  const [couponValue, setCouponValue] = useState("");
  const [couponMinOrder, setCouponMinOrder] = useState("0");
  const [couponMaxUses, setCouponMaxUses] = useState("1");
  const [savingCoupon, setSavingCoupon] = useState(false);
  const [busyCouponCode, setBusyCouponCode] = useState<string | null>(null);

  const activeEvent = useMemo(
    () =>
      events.find((e) => e.id === selectedEventId) ?? events[0] ?? null,
    [events, selectedEventId]
  );

  const categories = useMemo(() => {
    const set = new Set<string>(["All"]);
    products.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set);
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (
        productCategoryFilter !== "All" &&
        p.category.toLowerCase() !== productCategoryFilter.toLowerCase()
      ) {
        return false;
      }
      if (!q) return true;
      return `${p.id} ${p.name} ${p.category} ${p.subCategory} ${p.brand}`
        .toLowerCase()
        .includes(q);
    });
  }, [products, productSearch, productCategoryFilter]);

  const linkedProducts = useMemo(() => {
    if (!activeEvent) return [];
    return products.filter(
      (p) => p.eventId.trim().toLowerCase() === activeEvent.id.toLowerCase()
    );
  }, [products, activeEvent]);

  const resetEventForm = () => {
    setEditingEventId(null);
    setEvTitle("");
    setEvBadge("");
    setEvBannerText("");
    setEvEndDate("");
    setEvActive(true);
  };

  const handleEditEvent = (ev: EventOffer) => {
    setEditingEventId(ev.id);
    setEvTitle(ev.title);
    setEvBadge(ev.badge);
    setEvBannerText(ev.bannerText);
    setEvEndDate(ev.endDate ?? "");
    setEvActive(ev.active);
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = evTitle.trim();
    if (!title) {
      onNotify("error", "Enter an event title.");
      return;
    }
    setSavingEvent(true);
    try {
      const id = editingEventId || createEventSlugId(title);
      const nextEvent: EventOffer = {
        id,
        title,
        badge: evBadge.trim() || title,
        bannerText: evBannerText.trim(),
        ...(evEndDate.trim() ? { endDate: evEndDate.trim() } : {}),
        active: evActive,
      };
      const nextList = editingEventId
        ? events.map((ev) => (ev.id === editingEventId ? nextEvent : ev))
        : [...events, nextEvent];
      await onSaveSettings({ EVENTS_DATA: serializeEventsData(nextList) });
      setSelectedEventId(id);
      resetEventForm();
      onNotify(
        "success",
        editingEventId ? "Event updated." : `Created event "${title}".`
      );
    } catch (err) {
      onNotify(
        "error",
        err instanceof Error ? err.message : "Could not save event."
      );
    } finally {
      setSavingEvent(false);
    }
  };

  const handleToggleEventActive = async (ev: EventOffer) => {
    try {
      const nextList = events.map((item) =>
        item.id === ev.id ? { ...item, active: !item.active } : item
      );
      await onSaveSettings({ EVENTS_DATA: serializeEventsData(nextList) });
      onNotify(
        "info",
        `${ev.title} ${!ev.active ? "activated" : "paused"}.`
      );
    } catch (err) {
      onNotify(
        "error",
        err instanceof Error ? err.message : "Could not update event status."
      );
    }
  };

  const handleDeleteEvent = async (ev: EventOffer) => {
    setDeletingEventId(ev.id);
    try {
      const affected = products.filter(
        (p) => p.eventId.trim().toLowerCase() === ev.id.toLowerCase()
      );
      for (const product of affected) {
        await updateProductEvent(product.id, "", "");
        onPatchProductLocal(product.id, { eventId: "", eventPrice: null });
      }
      const nextList = events.filter((item) => item.id !== ev.id);
      await onSaveSettings({ EVENTS_DATA: serializeEventsData(nextList) });
      if (selectedEventId === ev.id) {
        setSelectedEventId(nextList[0]?.id ?? "");
      }
      await onProductsChanged();
      onNotify(
        "success",
        `Deleted "${ev.title}" and cleared ${affected.length} linked product(s).`
      );
    } catch (err) {
      onNotify(
        "error",
        err instanceof Error ? err.message : "Could not delete event."
      );
    } finally {
      setDeletingEventId(null);
    }
  };

  const toggleProductSelect = (productId: string) => {
    setSelectedProductIds((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId]
    );
  };

  const handleApplyBulkPercent = () => {
    const pct = Number(bulkPercent);
    if (!Number.isFinite(pct) || pct <= 0 || pct >= 100) {
      onNotify("error", "Enter a discount percent between 1 and 99.");
      return;
    }
    if (selectedProductIds.length === 0) {
      onNotify("info", "Select one or more products first.");
      return;
    }
    const nextDrafts = { ...offerPriceDrafts };
    for (const pid of selectedProductIds) {
      const prod = products.find((p) => p.id === pid);
      const base = prod?.price ?? prod?.effectivePrice ?? null;
      if (base !== null && base > 0) {
        nextDrafts[pid] = String(Math.max(1, Math.round(base * (1 - pct / 100))));
      }
    }
    setOfferPriceDrafts(nextDrafts);
    onNotify(
      "success",
      `Calculated ${pct}% off offer prices for ${selectedProductIds.length} product(s).`
    );
  };

  const handleSaveSelectedToEvent = async () => {
    if (!activeEvent) {
      onNotify("error", "Create or select an event first.");
      return;
    }
    if (selectedProductIds.length === 0) {
      onNotify("error", "Check at least one product to assign.");
      return;
    }
    setAssigning(true);
    let savedCount = 0;
    try {
      for (const pid of selectedProductIds) {
        const prod = products.find((p) => p.id === pid);
        const draftRaw = offerPriceDrafts[pid];
        const fallbackPrice =
          prod?.eventPrice ?? prod?.discountPrice ?? prod?.price ?? null;
        const parsedPrice =
          draftRaw !== undefined && draftRaw.trim() !== ""
            ? Number(draftRaw)
            : fallbackPrice;
        if (!parsedPrice || !Number.isFinite(parsedPrice) || parsedPrice <= 0) {
          continue;
        }
        await updateProductEvent(pid, activeEvent.id, Math.round(parsedPrice));
        onPatchProductLocal(pid, {
          eventId: activeEvent.id,
          eventPrice: Math.round(parsedPrice),
        });
        savedCount += 1;
      }
      await onProductsChanged();
      setSelectedProductIds([]);
      onNotify(
        "success",
        `Assigned ${savedCount} product(s) to "${activeEvent.title}".`
      );
    } catch (err) {
      onNotify(
        "error",
        err instanceof Error ? err.message : "Failed to assign event prices."
      );
    } finally {
      setAssigning(false);
    }
  };

  const handleRemoveFromEvent = async (product: Product) => {
    setRemovingProductId(product.id);
    try {
      await updateProductEvent(product.id, "", "");
      onPatchProductLocal(product.id, { eventId: "", eventPrice: null });
      await onProductsChanged();
      onNotify(
        "info",
        `Removed "${product.name}" from event and restored regular price.`
      );
    } catch (err) {
      onNotify(
        "error",
        err instanceof Error
          ? err.message
          : "Could not remove product from event."
      );
    } finally {
      setRemovingProductId(null);
    }
  };

  // Coupon handlers (Firestore primary with legacy Sheet fallback support)
  const resetCouponForm = () => {
    setEditingCouponCode(null);
    setCouponCode("");
    setCouponType("percent");
    setCouponValue("");
    setCouponMinOrder("0");
    setCouponMaxUses("1");
  };

  const handleEditCoupon = (c: CouponCode) => {
    setEditingCouponCode(c.code);
    setCouponCode(c.code);
    setCouponType(c.discountType);
    setCouponValue(String(c.value));
    setCouponMinOrder(String(c.minOrder || 0));
    setCouponMaxUses(
      c.maxUsesPerUser !== undefined ? String(c.maxUsesPerUser) : "1"
    );
  };

  const handleAddCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = couponCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
    const val = Number(couponValue);
    const min = Math.max(0, Number(couponMinOrder) || 0);
    const maxUses = Math.max(0, Math.floor(Number(couponMaxUses) || 0));
    if (!code) {
      onNotify("error", "Enter a valid coupon code (letters/numbers).");
      return;
    }
    if (!Number.isFinite(val) || val <= 0) {
      onNotify("error", "Enter a valid discount value.");
      return;
    }
    if (couponType === "percent" && val >= 100) {
      onNotify("error", "Percentage discount must be under 100%.");
      return;
    }
    const existing = coupons.find((c) => c.code === code);
    setSavingCoupon(true);
    try {
      await saveCouponToFirestore({
        code,
        discountType: couponType,
        value: val,
        minOrder: min,
        maxUsesPerUser: maxUses,
        active: existing ? existing.active : true,
      });
      resetCouponForm();
      onNotify(
        "success",
        editingCouponCode
          ? `Updated coupon "${code}" in Firestore.`
          : `Saved coupon "${code}" to Firestore.`
      );
    } catch (err) {
      onNotify(
        "error",
        err instanceof Error ? err.message : "Could not save coupon."
      );
    } finally {
      setSavingCoupon(false);
    }
  };

  const handleToggleCoupon = async (coupon: CouponCode) => {
    setBusyCouponCode(coupon.code);
    try {
      if (coupon.source === "sheet") {
        await saveCouponToFirestore({
          code: coupon.code,
          discountType: coupon.discountType,
          value: coupon.value,
          minOrder: coupon.minOrder,
          maxUsesPerUser: coupon.maxUsesPerUser ?? 1,
          active: !coupon.active,
        });
      } else {
        await toggleCouponActiveInFirestore(coupon.code, !coupon.active);
      }
      onNotify(
        "info",
        `Coupon "${coupon.code}" ${!coupon.active ? "enabled" : "disabled"}.`
      );
    } catch (err) {
      onNotify(
        "error",
        err instanceof Error ? err.message : "Could not update coupon."
      );
    } finally {
      setBusyCouponCode(null);
    }
  };

  const handleDeleteCoupon = async (coupon: CouponCode) => {
    setBusyCouponCode(coupon.code);
    try {
      if (coupon.source !== "sheet") {
        await deleteCouponFromFirestore(coupon.code);
      }
      if (sheetCoupons.some((c) => c.code === coupon.code)) {
        const nextSheet = sheetCoupons.filter((c) => c.code !== coupon.code);
        await onSaveSettings({ COUPONS_DATA: serializeCouponsData(nextSheet) });
      }
      if (editingCouponCode === coupon.code) {
        resetCouponForm();
      }
      onNotify("info", `Deleted coupon "${coupon.code}".`);
    } catch (err) {
      onNotify(
        "error",
        err instanceof Error ? err.message : "Could not delete coupon."
      );
    } finally {
      setBusyCouponCode(null);
    }
  };

  return (
    <div className="space-y-6" data-testid="admin-events-tab">
      {/* 1. Create / Edit Event Form */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4.5 h-4.5 text-[#009B9E]" />
            <h2 className="text-sm sm:text-base font-bold text-[#132238]">
              {editingEventId ? "Edit Sale Event" : "Create Festival / Sale Event"}
            </h2>
          </div>
          {editingEventId && (
            <button
              type="button"
              onClick={resetEventForm}
              className="text-xs font-semibold text-slate-500 hover:text-[#132238] cursor-pointer"
            >
              Cancel edit
            </button>
          )}
        </div>

        <form onSubmit={handleSaveEvent} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-600">
              Event Title *
            </label>
            <input
              type="text"
              data-testid="event-title-input"
              value={evTitle}
              onChange={(e) => setEvTitle(e.target.value)}
              placeholder="e.g., Onam Mega Sale"
              className="w-full h-10 px-3 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-600">
              Badge Label
            </label>
            <input
              type="text"
              value={evBadge}
              onChange={(e) => setEvBadge(e.target.value)}
              placeholder="e.g., Onam Sale"
              className="w-full h-10 px-3 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
            />
          </div>

          <div className="space-y-1 sm:col-span-2">
            <label className="text-xs font-semibold text-slate-600">
              Banner Text
            </label>
            <input
              type="text"
              value={evBannerText}
              onChange={(e) => setEvBannerText(e.target.value)}
              placeholder="e.g., Festive styles up to 40% off for a limited time!"
              className="w-full h-10 px-3 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-600">
              End Date (optional countdown)
            </label>
            <input
              type="date"
              value={evEndDate}
              onChange={(e) => setEvEndDate(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
            />
          </div>

          <div className="flex items-end justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#132238] h-10 cursor-pointer">
              <input
                type="checkbox"
                checked={evActive}
                onChange={(e) => setEvActive(e.target.checked)}
                className="w-4 h-4 accent-[#009B9E]"
              />
              Active immediately
            </label>

            <button
              type="submit"
              data-testid="save-event-btn"
              disabled={savingEvent}
              className="inline-flex items-center justify-center gap-1.5 h-10 px-5 rounded-xl bg-[#009B9E] hover:bg-[#007F82] text-white text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-60"
            >
              {savingEvent ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Plus className="w-4 h-4" />
              )}
              <span>{editingEventId ? "Update Event" : "Save Event"}</span>
            </button>
          </div>
        </form>

        {/* Events List */}
        {events.length === 0 ? (
          <p className="text-xs text-slate-500 pt-2">
            No events created yet. Add your first festival or clearance sale above.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
            {events.map((ev) => {
              const live = isEventActiveNow(ev);
              const count = products.filter(
                (p) => p.eventId.trim().toLowerCase() === ev.id.toLowerCase()
              ).length;
              const isSelected = activeEvent?.id === ev.id;
              return (
                <div
                  key={ev.id}
                  className={`rounded-2xl border p-3.5 space-y-2.5 transition ${
                    isSelected
                      ? "border-[#009B9E] bg-[#F2FAFA]"
                      : "border-[#E2E8F0] bg-[#F8FAFC]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedEventId(ev.id)}
                      className="text-left min-w-0 flex-1 cursor-pointer"
                    >
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-[#132238] truncate">
                          {ev.title}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                            live
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-slate-200 text-slate-600"
                          }`}
                        >
                          {live ? "Active" : ev.active ? "Expired" : "Paused"}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Badge: {ev.badge} &bull; {count} product
                        {count === 1 ? "" : "s"}
                        {ev.endDate ? ` &bull; Ends ${ev.endDate}` : ""}
                      </p>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleToggleEventActive(ev)}
                        className="h-7 px-2 rounded-lg border border-[#CBD5E1] bg-white text-[11px] font-semibold text-[#132238] hover:border-[#009B9E] cursor-pointer"
                      >
                        {ev.active ? "Pause" : "Activate"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleEditEvent(ev)}
                        className="h-7 px-2 rounded-lg border border-[#CBD5E1] bg-white text-[11px] font-semibold text-[#132238] hover:border-[#009B9E] cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={deletingEventId === ev.id}
                        onClick={() => void handleDeleteEvent(ev)}
                        aria-label={`Delete ${ev.title}`}
                        className="w-7 h-7 rounded-lg border border-rose-200 bg-rose-50 text-[#E11D5A] flex items-center justify-center hover:bg-rose-100 cursor-pointer disabled:opacity-50"
                      >
                        {deletingEventId === ev.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 2. Assign Products & Offer Prices */}
      {activeEvent && (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-[#132238] flex items-center gap-2">
                <Tag className="w-4 h-4 text-[#E11D5A]" />
                Assign Products to &ldquo;{activeEvent.title}&rdquo;
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Check products below, apply a bulk % off or set custom offer prices, then save.
              </p>
            </div>
            <span className="text-xs font-bold text-[#007F82] bg-[#E6F6F6] px-2.5 py-1 rounded-lg">
              {linkedProducts.length} currently in event
            </span>
          </div>

          {/* Linked products quick removal list */}
          {linkedProducts.length > 0 && (
            <div className="space-y-2 border-b border-[#E2E8F0] pb-4">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Linked Products
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {linkedProducts.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#132238] truncate">
                        {p.name}
                      </p>
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        {p.id} &bull; Event Price:{" "}
                        <strong className="text-[#007F82]">
                          {formatINR(p.eventPrice)}
                        </strong>{" "}
                        {p.price ? (
                          <span className="line-through">{formatINR(p.price)}</span>
                        ) : null}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={removingProductId === p.id}
                      onClick={() => void handleRemoveFromEvent(p)}
                      className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border border-rose-200 bg-white text-[11px] font-semibold text-[#E11D5A] hover:bg-rose-50 cursor-pointer shrink-0 disabled:opacity-50"
                    >
                      <X className="w-3 h-3" />
                      <span>Remove</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Search, Category Filter & Bulk % Controls */}
          <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder="Search products by name, ID, brand..."
                className="w-full h-9 pl-9 pr-3 rounded-xl border border-[#CBD5E1] text-xs focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
              />
            </div>

            <select
              value={productCategoryFilter}
              onChange={(e) => setProductCategoryFilter(e.target.value)}
              className="h-9 px-3 rounded-xl border border-[#CBD5E1] text-xs bg-white focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1.5">
              <div className="relative w-20">
                <input
                  type="number"
                  min={1}
                  max={99}
                  value={bulkPercent}
                  onChange={(e) => setBulkPercent(e.target.value)}
                  aria-label="Bulk discount percent"
                  className="w-full h-9 pl-2.5 pr-6 rounded-xl border border-[#CBD5E1] text-xs tabular-nums focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
                />
                <Percent className="w-3 h-3 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
              <button
                type="button"
                onClick={handleApplyBulkPercent}
                className="h-9 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-[#132238] cursor-pointer whitespace-nowrap"
              >
                Apply % Off
              </button>
            </div>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-[#E2E8F0] rounded-xl border border-[#E2E8F0]">
            {filteredProducts.map((product) => {
              const checked = selectedProductIds.includes(product.id);
              const draftVal =
                offerPriceDrafts[product.id] ??
                (product.eventId === activeEvent.id && product.eventPrice
                  ? String(product.eventPrice)
                  : "");
              return (
                <div
                  key={product.id}
                  className={`flex items-center gap-3 px-3 py-2.5 text-xs ${
                    checked ? "bg-[#F2FAFA]" : "bg-white"
                  }`}
                >
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    onClick={() => toggleProductSelect(product.id)}
                    className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 cursor-pointer ${
                      checked
                        ? "bg-[#009B9E] border-[#009B9E] text-white"
                        : "border-[#CBD5E1] bg-white"
                    }`}
                  >
                    {checked && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                  </button>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-[#132238] truncate">
                      {product.name}
                    </p>
                    <p className="text-[11px] text-slate-500 tabular-nums">
                      {product.id} &bull; {product.category} &bull; Regular:{" "}
                      {formatINR(product.price)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[11px] text-slate-400">₹</span>
                    <input
                      type="number"
                      min={1}
                      value={draftVal}
                      onChange={(e) => {
                        setOfferPriceDrafts((prev) => ({
                          ...prev,
                          [product.id]: e.target.value,
                        }));
                        if (!checked && e.target.value.trim()) {
                          setSelectedProductIds((prev) => [...prev, product.id]);
                        }
                      }}
                      placeholder={
                        product.price ? String(Math.round(product.price * 0.85)) : "Offer ₹"
                      }
                      aria-label={`Event price for ${product.name}`}
                      className="w-24 h-8 px-2 rounded-lg border border-[#CBD5E1] text-xs font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={assigning || selectedProductIds.length === 0}
              onClick={() => void handleSaveSelectedToEvent()}
              className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-[#132238] hover:bg-[#1C3150] text-white text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-50"
            >
              {assigning && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>
                Save {selectedProductIds.length || ""} Product
                {selectedProductIds.length === 1 ? "" : "s"} to Event
              </span>
            </button>
          </div>
        </div>
      )}

      {/* 3. Promo / Coupon Codes Manager (Cloud Firestore) */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <Ticket className="w-4.5 h-4.5 text-[#009B9E]" />
            <h2 className="text-sm sm:text-base font-bold text-[#132238]">
              Promo &amp; Coupon Codes
            </h2>
          </div>
          {editingCouponCode && (
            <button
              type="button"
              onClick={resetCouponForm}
              className="text-xs font-semibold text-slate-500 hover:text-[#132238] cursor-pointer"
            >
              Cancel edit
            </button>
          )}
        </div>

        <form
          onSubmit={handleAddCoupon}
          className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 items-end"
        >
          <div className="space-y-1 col-span-2 sm:col-span-1">
            <label className="text-xs font-semibold text-slate-600">Code</label>
            <input
              type="text"
              data-testid="coupon-code-input"
              value={couponCode}
              disabled={Boolean(editingCouponCode)}
              onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
              placeholder="ZOODI10"
              className="w-full h-9 px-3 rounded-xl border border-[#CBD5E1] text-xs font-bold uppercase disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-600">Type</label>
            <select
              value={couponType}
              onChange={(e) =>
                setCouponType(e.target.value === "flat" ? "flat" : "percent")
              }
              className="w-full h-9 px-2.5 rounded-xl border border-[#CBD5E1] text-xs bg-white focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
            >
              <option value="percent">% Percent</option>
              <option value="flat">₹ Flat</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-600">
              Value
            </label>
            <input
              type="number"
              min={1}
              value={couponValue}
              onChange={(e) => setCouponValue(e.target.value)}
              placeholder="10"
              className="w-full h-9 px-3 rounded-xl border border-[#CBD5E1] text-xs tabular-nums focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-600">
              Min Order ₹
            </label>
            <input
              type="number"
              min={0}
              value={couponMinOrder}
              onChange={(e) => setCouponMinOrder(e.target.value)}
              placeholder="500"
              className="w-full h-9 px-3 rounded-xl border border-[#CBD5E1] text-xs tabular-nums focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-600">
              Max Uses / User
            </label>
            <input
              type="number"
              min={0}
              value={couponMaxUses}
              onChange={(e) => setCouponMaxUses(e.target.value)}
              title="Use 1 for one-time coupons, 0 for unlimited"
              placeholder="1"
              className="w-full h-9 px-3 rounded-xl border border-[#CBD5E1] text-xs tabular-nums focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
            />
          </div>
          <button
            type="submit"
            disabled={savingCoupon}
            data-testid="save-coupon-btn"
            className="h-9 px-4 rounded-xl bg-[#009B9E] hover:bg-[#007F82] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            {savingCoupon
              ? "Saving..."
              : editingCouponCode
                ? "Update Coupon"
                : "Add Coupon"}
          </button>
        </form>

        <p className="text-[11px] text-slate-500">
          Set Max Uses / User to <strong>1</strong> for one-time coupons per account, or <strong>0</strong> for unlimited reuse.
        </p>

        {coupons.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {coupons.map((c) => {
              const busy = busyCouponCode === c.code;
              return (
                <div
                  key={c.code}
                  className={`inline-flex flex-wrap items-center gap-2 rounded-xl border px-3 py-1.5 text-xs ${
                    c.active
                      ? "border-[#009B9E]/30 bg-[#E6F6F6] text-[#007F82]"
                      : "border-[#E2E8F0] bg-slate-100 text-slate-500"
                  }`}
                >
                  <span className="font-bold">{c.code}</span>
                  <span className="tabular-nums">
                    {c.discountType === "percent"
                      ? `${c.value}% off`
                      : `₹${c.value} off`}
                    {c.minOrder > 0 ? ` • min ₹${c.minOrder}` : ""}
                    {c.maxUsesPerUser === 0
                      ? " • multi-use"
                      : " • 1 use/user"}
                  </span>
                  {c.source === "sheet" && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-semibold">
                      Sheet fallback
                    </span>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleEditCoupon(c)}
                    className="underline font-semibold cursor-pointer disabled:opacity-50"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleToggleCoupon(c)}
                    className="underline font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {c.active ? "Disable" : "Enable"}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleDeleteCoupon(c)}
                    aria-label={`Delete coupon ${c.code}`}
                    className="text-[#E11D5A] hover:opacity-75 cursor-pointer disabled:opacity-50"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
