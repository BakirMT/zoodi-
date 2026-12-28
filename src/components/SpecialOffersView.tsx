import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Clock,
  Search,
  Sparkles,
  Tag,
  X,
} from "lucide-react";
import type { EventOffer, Product } from "../types";
import {
  filterSpecialOfferProducts,
  getActiveEvents,
  getEventCountdown,
  resolveProductPricing,
  type OfferSortOption,
} from "../utils/offersUtils";
import { ProductCard } from "./ProductCard";

interface SpecialOffersViewProps {
  products: Product[];
  events: EventOffer[];
  onBackToAll: () => void;
  onOpenProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
}

export function SpecialOffersView({
  products,
  events,
  onBackToAll,
  onOpenProduct,
  onQuickAdd,
}: SpecialOffersViewProps) {
  const [selectedEventId, setSelectedEventId] = useState<string>("all");
  const [scopedSearch, setScopedSearch] = useState<string>("");
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [minPrice, setMinPrice] = useState<string>("");
  const [maxPrice, setMaxPrice] = useState<string>("");
  const [sortBy, setSortBy] = useState<OfferSortOption>("highest_discount");
  const [now, setNow] = useState<number>(() => Date.now());

  const activeEvents = useMemo(() => getActiveEvents(events, now), [events, now]);

  const hasCountdownEvent = useMemo(
    () => activeEvents.some((e) => Boolean(e.endDate?.trim())),
    [activeEvents]
  );

  // Tick once per second only while at least one active event has an endDate
  useEffect(() => {
    if (!hasCountdownEvent) return;
    const id = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [hasCountdownEvent]);

  // Reset selected event if it became inactive/expired
  useEffect(() => {
    if (
      selectedEventId !== "all" &&
      !activeEvents.some(
        (ev) => ev.id.toLowerCase() === selectedEventId.toLowerCase()
      )
    ) {
      setSelectedEventId("all");
    }
  }, [activeEvents, selectedEventId]);

  const allOfferProducts = useMemo(
    () => filterSpecialOfferProducts(products, events, {}, now),
    [products, events, now]
  );

  const availableCategories = useMemo(() => {
    const set = new Set<string>();
    for (const p of allOfferProducts) {
      if (p.category.trim()) set.add(p.category.trim());
    }
    return ["All", ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [allOfferProducts]);

  const eventCounts = useMemo(() => {
    const map: Record<string, number> = { all: allOfferProducts.length };
    for (const p of allOfferProducts) {
      const pricing = resolveProductPricing(p, events, now);
      if (pricing.activeEvent) {
        const key = pricing.activeEvent.id.toLowerCase();
        map[key] = (map[key] || 0) + 1;
      }
    }
    return map;
  }, [allOfferProducts, events, now]);

  const parsedMin = minPrice.trim() ? Number(minPrice) : null;
  const parsedMax = maxPrice.trim() ? Number(maxPrice) : null;

  const filteredOffers = useMemo(
    () =>
      filterSpecialOfferProducts(
        products,
        events,
        {
          eventId: selectedEventId,
          category: categoryFilter,
          minPrice:
            parsedMin !== null && Number.isFinite(parsedMin) ? parsedMin : null,
          maxPrice:
            parsedMax !== null && Number.isFinite(parsedMax) ? parsedMax : null,
          searchQuery: scopedSearch,
          sortBy,
        },
        now
      ),
    [
      products,
      events,
      selectedEventId,
      categoryFilter,
      parsedMin,
      parsedMax,
      scopedSearch,
      sortBy,
      now,
    ]
  );

  const focusedEvent =
    selectedEventId === "all"
      ? null
      : activeEvents.find(
          (ev) => ev.id.toLowerCase() === selectedEventId.toLowerCase()
        ) ?? null;

  const bannerEvents = focusedEvent ? [focusedEvent] : activeEvents;

  const hasSubFilters =
    scopedSearch.trim() !== "" ||
    categoryFilter !== "All" ||
    minPrice.trim() !== "" ||
    maxPrice.trim() !== "" ||
    sortBy !== "highest_discount";

  const clearSubFilters = () => {
    setScopedSearch("");
    setCategoryFilter("All");
    setMinPrice("");
    setMaxPrice("");
    setSortBy("highest_discount");
  };

  return (
    <section
      aria-label="Special Offers"
      data-testid="special-offers-view"
      className="space-y-4 sm:space-y-5"
    >
      {/* Header Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-[#132238] via-[#1B314E] to-[#007F82] text-white p-5 sm:p-6 shadow-sm overflow-hidden relative">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={onBackToAll}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-200 hover:text-white transition cursor-pointer mb-0.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Back to All Products</span>
            </button>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E11D5A] text-white text-[11px] font-bold">
                <Sparkles className="w-3 h-3" aria-hidden="true" />
                Special Offers
              </span>
              <span className="text-xs font-semibold text-teal-100 tabular-nums">
                {allOfferProducts.length}{" "}
                {allOfferProducts.length === 1 ? "deal" : "deals"} live
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              {focusedEvent ? focusedEvent.title : "Festival Offers & Exclusive Deals"}
            </h1>
            <p className="text-xs sm:text-sm text-slate-200 max-w-xl">
              {focusedEvent?.bannerText
                ? focusedEvent.bannerText
                : "Shop limited-time event deals and discounted favorites across ZOODI Collection."}
            </p>
          </div>

          {focusedEvent?.endDate && (() => {
            const countdown = getEventCountdown(focusedEvent.endDate, now);
            if (!countdown || countdown.expired) return null;
            return (
              <div
                data-testid="offer-banner-countdown"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white/15 backdrop-blur-xs border border-white/20 shrink-0 self-start sm:self-center"
              >
                <Clock className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
                <div className="text-left">
                  <p className="text-[10px] uppercase tracking-wider font-semibold text-teal-100">
                    Ends in
                  </p>
                  <p className="text-sm font-extrabold tabular-nums">
                    {countdown.label}
                  </p>
                </div>
              </div>
            );
          })()}
        </div>

        {/* Highlight strip when viewing All Offers with multiple active events */}
        {!focusedEvent && bannerEvents.length > 0 && (
          <div className="relative z-10 mt-4 flex flex-wrap gap-2">
            {bannerEvents.map((ev) => {
              const countdown = getEventCountdown(ev.endDate, now);
              return (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => setSelectedEventId(ev.id)}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/12 hover:bg-white/20 border border-white/20 text-xs font-semibold text-white transition cursor-pointer"
                >
                  <Tag className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
                  <span>{ev.badge || ev.title}</span>
                  {countdown && !countdown.expired && (
                    <span className="inline-flex items-center gap-1 pl-2 border-l border-white/25 text-amber-200 tabular-nums font-bold">
                      <Clock className="w-3 h-3" aria-hidden="true" />
                      {countdown.label}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Event Filter Pills */}
      <div
        role="tablist"
        aria-label="Filter offers by event"
        className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5"
      >
        <button
          role="tab"
          type="button"
          data-testid="offer-event-pill-all"
          aria-selected={selectedEventId === "all"}
          onClick={() => setSelectedEventId("all")}
          className={`h-9 px-3.5 rounded-full text-xs font-bold whitespace-nowrap border transition cursor-pointer shrink-0 ${
            selectedEventId === "all"
              ? "bg-[#132238] border-[#132238] text-white"
              : "bg-white border-[#E2E8F0] text-slate-700 hover:border-[#009B9E]"
          }`}
        >
          All Offers ({eventCounts.all || 0})
        </button>

        {activeEvents.map((ev) => {
          const active = selectedEventId.toLowerCase() === ev.id.toLowerCase();
          const count = eventCounts[ev.id.toLowerCase()] || 0;
          return (
            <button
              key={ev.id}
              role="tab"
              type="button"
              data-testid={`offer-event-pill-${ev.id}`}
              aria-selected={active}
              onClick={() => setSelectedEventId(ev.id)}
              className={`h-9 px-3.5 rounded-full text-xs font-bold whitespace-nowrap border inline-flex items-center gap-1.5 transition cursor-pointer shrink-0 ${
                active
                  ? "bg-[#E11D5A] border-[#E11D5A] text-white"
                  : "bg-white border-[#E2E8F0] text-slate-700 hover:border-[#E11D5A]"
              }`}
            >
              <Sparkles className="w-3 h-3" aria-hidden="true" />
              <span>{ev.title}</span>
              <span className="opacity-80 tabular-nums">({count})</span>
            </button>
          );
        })}
      </div>

      {/* Scoped Search & Filters Bar */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-3 sm:p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          {/* Scoped Search */}
          <div className="sm:col-span-5 relative">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              data-testid="offer-scoped-search"
              value={scopedSearch}
              onChange={(e) => setScopedSearch(e.target.value)}
              aria-label="Search within special offers"
              placeholder="Search inside offers only..."
              className="w-full h-10 pl-9 pr-8 rounded-xl border border-[#CBD5E1] text-sm text-[#132238] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
            />
            {scopedSearch && (
              <button
                type="button"
                onClick={() => setScopedSearch("")}
                aria-label="Clear offer search"
                className="absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full flex items-center justify-center text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Category Filter */}
          <div className="sm:col-span-3">
            <select
              data-testid="offer-category-filter"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter offers by category"
              className="w-full h-10 px-3 rounded-xl border border-[#CBD5E1] text-sm text-[#132238] bg-white focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
            >
              {availableCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat === "All" ? "All Categories" : cat}
                </option>
              ))}
            </select>
          </div>

          {/* Sort */}
          <div className="sm:col-span-4">
            <select
              data-testid="offer-sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as OfferSortOption)}
              aria-label="Sort special offers"
              className="w-full h-10 px-3 rounded-xl border border-[#CBD5E1] text-sm text-[#132238] bg-white focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
            >
              <option value="highest_discount">Sort: Highest Discount %</option>
              <option value="price_asc">Sort: Price Low → High</option>
              <option value="price_desc">Sort: Price High → Low</option>
            </select>
          </div>
        </div>

        {/* Price range row */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <span className="font-semibold text-[#132238]">Price (₹):</span>
            <input
              type="number"
              min={0}
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
              placeholder="Min"
              aria-label="Minimum offer price"
              className="w-20 h-8 px-2 rounded-lg border border-[#CBD5E1] text-xs tabular-nums focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
            />
            <span className="text-slate-400">to</span>
            <input
              type="number"
              min={0}
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              placeholder="Max"
              aria-label="Maximum offer price"
              className="w-20 h-8 px-2 rounded-lg border border-[#CBD5E1] text-xs tabular-nums focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
            />
          </div>

          <div className="flex items-center gap-3 text-xs">
            <span
              data-testid="offer-results-count"
              className="font-semibold text-slate-500 tabular-nums"
            >
              {filteredOffers.length}{" "}
              {filteredOffers.length === 1 ? "offer" : "offers"} shown
            </span>
            {hasSubFilters && (
              <button
                type="button"
                onClick={clearSubFilters}
                className="font-bold text-[#009B9E] hover:text-[#007F82] underline cursor-pointer"
              >
                Reset filters
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Results Grid */}
      {filteredOffers.length === 0 ? (
        <div
          data-testid="special-offers-empty"
          className="bg-white rounded-2xl border border-[#E2E8F0] px-6 py-12 text-center space-y-3"
        >
          <p className="text-base font-bold text-[#132238]">
            No matching offer products found
          </p>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            {allOfferProducts.length === 0
              ? "There are no active offers right now. Check back soon for festival sales!"
              : "Search and filters here apply strictly to active offer items only."}
          </p>
          {hasSubFilters && (
            <button
              type="button"
              onClick={clearSubFilters}
              className="inline-flex items-center justify-center h-10 px-5 rounded-xl bg-[#009B9E] hover:bg-[#007F82] text-white text-sm font-semibold cursor-pointer"
            >
              Reset Offer Filters
            </button>
          )}
        </div>
      ) : (
        <div
          data-testid="special-offers-grid"
          className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5"
        >
          {filteredOffers.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              events={events}
              now={now}
              onOpen={onOpenProduct}
              onQuickAdd={onQuickAdd}
            />
          ))}
        </div>
      )}
    </section>
  );
}
