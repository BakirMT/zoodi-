import { useEffect, useMemo, useState } from "react";
import { Check, SlidersHorizontal, X } from "lucide-react";
import { CATEGORIES } from "../config";
import type { Product, StorefrontSettings } from "../types";
import {
  applyCatalogFilters,
  getDistinctAttributeCounts,
  getFashionSectionCounts,
  getSubCategoryCountsForSection,
  HOMEPAGE_SECTION_TAGS,
  type HomepageSectionTag,
  type ProductSortOption,
  type SubCategoryCount,
} from "../utils/productUtils";
import {
  getFashionSections,
  getSubCategoriesForSection,
  isThreeLevelCategory,
} from "../utils/settingsUtils";

export interface AppliedCatalogFilters {
  category: string;
  fashionSection: string;
  subCategories: string[];
  sleeveTypes: string[];
  fitTypes: string[];
  brands: string[];
  concentrations: string[];
  genders: string[];
  perfumeKeywords: string[];
  tags: HomepageSectionTag[];
  inStockOnly: boolean;
  sortBy: ProductSortOption;
}

interface FilterDrawerProps {
  open: boolean;
  products: Product[];
  settings: StorefrontSettings;
  searchQuery: string;
  initialFilters: AppliedCatalogFilters;
  onClose: () => void;
  onApply: (next: AppliedCatalogFilters) => void;
}

const SORT_OPTIONS: Array<{ value: ProductSortOption; label: string }> = [
  { value: "default", label: "Featured" },
  { value: "price_asc", label: "Price: Low to High" },
  { value: "price_desc", label: "Price: High to Low" },
];

function toggleStringInList(list: string[], value: string): string[] {
  const key = value.trim().toLowerCase();
  const exists = list.some((item) => item.trim().toLowerCase() === key);
  if (exists) {
    return list.filter((item) => item.trim().toLowerCase() !== key);
  }
  return [...list, value];
}

export function FilterDrawer({
  open,
  products,
  settings,
  searchQuery,
  initialFilters,
  onClose,
  onApply,
}: FilterDrawerProps) {
  const [draftCategory, setDraftCategory] = useState(initialFilters.category);
  const [draftFashionSection, setDraftFashionSection] = useState(
    initialFilters.fashionSection
  );
  const [draftSubCategories, setDraftSubCategories] = useState<string[]>(
    initialFilters.subCategories
  );
  const [draftSleeveTypes, setDraftSleeveTypes] = useState<string[]>(
    initialFilters.sleeveTypes
  );
  const [draftFitTypes, setDraftFitTypes] = useState<string[]>(
    initialFilters.fitTypes
  );
  const [draftBrands, setDraftBrands] = useState<string[]>(
    initialFilters.brands
  );
  const [draftConcentrations, setDraftConcentrations] = useState<string[]>(
    initialFilters.concentrations
  );
  const [draftGenders, setDraftGenders] = useState<string[]>(
    initialFilters.genders
  );
  const [draftPerfumeKeywords, setDraftPerfumeKeywords] = useState<string[]>(
    initialFilters.perfumeKeywords
  );
  const [draftTags, setDraftTags] = useState<HomepageSectionTag[]>(
    initialFilters.tags
  );
  const [draftInStockOnly, setDraftInStockOnly] = useState(
    initialFilters.inStockOnly
  );
  const [draftSortBy, setDraftSortBy] = useState<ProductSortOption>(
    initialFilters.sortBy
  );

  useEffect(() => {
    if (!open) return;
    setDraftCategory(initialFilters.category);
    setDraftFashionSection(initialFilters.fashionSection);
    setDraftSubCategories(initialFilters.subCategories);
    setDraftSleeveTypes(initialFilters.sleeveTypes);
    setDraftFitTypes(initialFilters.fitTypes);
    setDraftBrands(initialFilters.brands);
    setDraftConcentrations(initialFilters.concentrations);
    setDraftGenders(initialFilters.genders);
    setDraftPerfumeKeywords(initialFilters.perfumeKeywords);
    setDraftTags(initialFilters.tags);
    setDraftInStockOnly(initialFilters.inStockOnly);
    setDraftSortBy(initialFilters.sortBy);
  }, [open, initialFilters]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  const showThreeLevelFashion =
    draftCategory === "All" || isThreeLevelCategory(settings, draftCategory);
  const showPerfumeFilters =
    draftCategory.trim().toLowerCase() === "perfume" &&
    !isThreeLevelCategory(settings, draftCategory);

  const fashionScopeCategory =
    draftCategory === "All" ? "Fashion" : draftCategory;

  const fashionSections = useMemo(
    () => getFashionSections(settings),
    [settings]
  );

  const sectionCounts = useMemo(
    () =>
      showThreeLevelFashion
        ? getFashionSectionCounts(
            products,
            fashionScopeCategory,
            fashionSections
          )
        : [],
    [showThreeLevelFashion, products, fashionScopeCategory, fashionSections]
  );

  const allowedSubCatsForSection = useMemo(
    () => getSubCategoriesForSection(settings, draftFashionSection),
    [settings, draftFashionSection]
  );

  const subCategoryCounts = useMemo(
    () =>
      showThreeLevelFashion
        ? getSubCategoryCountsForSection(
            products,
            fashionScopeCategory,
            draftFashionSection,
            allowedSubCatsForSection
          )
        : [],
    [
      showThreeLevelFashion,
      products,
      fashionScopeCategory,
      draftFashionSection,
      allowedSubCatsForSection,
    ]
  );

  const sleeveTypeCounts = useMemo(
    () =>
      showThreeLevelFashion
        ? getDistinctAttributeCounts(
            products,
            fashionScopeCategory,
            (p) => p.sleeveType,
            draftFashionSection
          )
        : [],
    [showThreeLevelFashion, products, fashionScopeCategory, draftFashionSection]
  );

  const fitTypeCounts = useMemo(
    () =>
      showThreeLevelFashion
        ? getDistinctAttributeCounts(
            products,
            fashionScopeCategory,
            (p) => p.fitType,
            draftFashionSection
          )
        : [],
    [showThreeLevelFashion, products, fashionScopeCategory, draftFashionSection]
  );

  const perfumeBrandCounts = useMemo(
    () =>
      showPerfumeFilters
        ? getDistinctAttributeCounts(products, "Perfume", (p) => p.brand)
        : [],
    [showPerfumeFilters, products]
  );

  const perfumeConcCounts = useMemo(
    () =>
      showPerfumeFilters
        ? getDistinctAttributeCounts(
            products,
            "Perfume",
            (p) => p.concentration
          )
        : [],
    [showPerfumeFilters, products]
  );

  const perfumeGenderCounts = useMemo(
    () =>
      showPerfumeFilters
        ? getDistinctAttributeCounts(products, "Perfume", (p) => p.gender)
        : [],
    [showPerfumeFilters, products]
  );

  const previewCount = useMemo(
    () =>
      applyCatalogFilters(products, {
        category: draftCategory,
        fashionSection: showThreeLevelFashion ? draftFashionSection : "",
        subCategories: showThreeLevelFashion ? draftSubCategories : [],
        sleeveTypes: showThreeLevelFashion ? draftSleeveTypes : [],
        fitTypes: showThreeLevelFashion ? draftFitTypes : [],
        brands: showPerfumeFilters ? draftBrands : [],
        concentrations: showPerfumeFilters ? draftConcentrations : [],
        genders: showPerfumeFilters ? draftGenders : [],
        perfumeKeywords: showPerfumeFilters ? draftPerfumeKeywords : [],
        tags: draftTags,
        inStockOnly: draftInStockOnly,
        sortBy: draftSortBy,
        searchQuery,
      }).length,
    [
      products,
      draftCategory,
      showThreeLevelFashion,
      draftFashionSection,
      draftSubCategories,
      draftSleeveTypes,
      draftFitTypes,
      showPerfumeFilters,
      draftBrands,
      draftConcentrations,
      draftGenders,
      draftPerfumeKeywords,
      draftTags,
      draftInStockOnly,
      draftSortBy,
      searchQuery,
    ]
  );

  if (!open) return null;

  const handleSelectCategory = (category: string) => {
    setDraftCategory(category);
    const nextIsThreeLevel =
      category === "All" || isThreeLevelCategory(settings, category);
    const nextIsPerfume =
      category.trim().toLowerCase() === "perfume" &&
      !isThreeLevelCategory(settings, category);

    if (!nextIsThreeLevel) {
      setDraftFashionSection("");
      setDraftSubCategories([]);
      setDraftSleeveTypes([]);
      setDraftFitTypes([]);
    }
    if (!nextIsPerfume) {
      setDraftBrands([]);
      setDraftConcentrations([]);
      setDraftGenders([]);
      setDraftPerfumeKeywords([]);
    }
  };

  const handleSelectSection = (section: string) => {
    const nextSection =
      draftFashionSection.trim().toLowerCase() === section.trim().toLowerCase()
        ? ""
        : section;
    setDraftFashionSection(nextSection);
    // Keep only sub-categories valid for the newly selected section
    if (nextSection) {
      const allowed = new Set(
        getSubCategoriesForSection(settings, nextSection).map((s) =>
          s.trim().toLowerCase()
        )
      );
      if (allowed.size > 0) {
        setDraftSubCategories((prev) =>
          prev.filter((item) => allowed.has(item.trim().toLowerCase()))
        );
      }
    }
  };

  const toggleTag = (tag: HomepageSectionTag) => {
    setDraftTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleClearDraft = () => {
    setDraftCategory("All");
    setDraftFashionSection("");
    setDraftSubCategories([]);
    setDraftSleeveTypes([]);
    setDraftFitTypes([]);
    setDraftBrands([]);
    setDraftConcentrations([]);
    setDraftGenders([]);
    setDraftPerfumeKeywords([]);
    setDraftTags([]);
    setDraftInStockOnly(false);
    setDraftSortBy("default");
  };

  const handleApply = () => {
    onApply({
      category: draftCategory,
      fashionSection: showThreeLevelFashion ? draftFashionSection : "",
      subCategories: showThreeLevelFashion ? draftSubCategories : [],
      sleeveTypes: showThreeLevelFashion ? draftSleeveTypes : [],
      fitTypes: showThreeLevelFashion ? draftFitTypes : [],
      brands: showPerfumeFilters ? draftBrands : [],
      concentrations: showPerfumeFilters ? draftConcentrations : [],
      genders: showPerfumeFilters ? draftGenders : [],
      perfumeKeywords: showPerfumeFilters ? draftPerfumeKeywords : [],
      tags: draftTags,
      inStockOnly: draftInStockOnly,
      sortBy: draftSortBy,
    });
  };

  const renderMultiSelectGroup = (
    title: string,
    items: SubCategoryCount[],
    selected: string[],
    onToggle: (name: string) => void,
    onReset: () => void,
    testIdPrefix: string
  ) => {
    if (items.length === 0) return null;
    return (
      <section
        aria-label={title}
        data-testid={`filter-group-${testIdPrefix}`}
        className="space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {title}
          </h3>
          {selected.length > 0 && (
            <button
              type="button"
              onClick={onReset}
              className="text-[11px] font-semibold text-[#009B9E] hover:underline cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {items.map(({ name, count }) => {
            const active = selected.some(
              (item) => item.trim().toLowerCase() === name.trim().toLowerCase()
            );
            return (
              <button
                key={name}
                type="button"
                aria-pressed={active}
                data-testid={`filter-${testIdPrefix}-${name.toLowerCase().replace(/\s+/g, "-")}`}
                onClick={() => onToggle(name)}
                className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                  active
                    ? "bg-[#009B9E] border-[#009B9E] text-white shadow-2xs"
                    : count === 0
                      ? "bg-slate-50 border-[#E2E8F0] text-slate-400 hover:border-[#009B9E] hover:text-slate-700"
                      : "bg-white border-[#CBD5E1] text-[#132238] hover:border-[#009B9E]"
                }`}
              >
                {active && (
                  <Check
                    className="w-3.5 h-3.5 stroke-[2.5]"
                    aria-hidden="true"
                  />
                )}
                <span>{name}</span>
                <span
                  className={`text-[10px] font-bold tabular-nums px-1.5 py-0.5 rounded-md leading-none ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#132238]/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="filter-drawer-title"
      data-testid="filter-drawer"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-[#E2E8F0] flex flex-col max-h-[88vh] overflow-hidden">
        {/* Sticky Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E2E8F0] shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-[#E6F6F6] text-[#009B9E] flex items-center justify-center">
              <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
            </span>
            <h2
              id="filter-drawer-title"
              className="text-base sm:text-lg font-bold text-[#132238]"
            >
              Filter &amp; Sort
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close filters"
            className="w-9 h-9 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-[#132238] transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Filter Sections */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
          {/* Main Category Filter */}
          <section aria-label="Category filter" className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Category
            </h3>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((category) => {
                const active = draftCategory === category;
                return (
                  <button
                    key={category}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleSelectCategory(category)}
                    className={`h-9 px-3.5 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                      active
                        ? "bg-[#132238] border-[#132238] text-white shadow-2xs"
                        : "bg-white border-[#E2E8F0] text-slate-700 hover:border-[#009B9E]"
                    }`}
                  >
                    {category}
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3-Level Category Section + Dependent Sub-Category + Fashion Attributes */}
          {showThreeLevelFashion && (
            <>
              {sectionCounts.length > 0 && (
                <section
                  aria-label="Fashion section filter"
                  data-testid="filter-fashion-sections"
                  className="space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Section ({fashionScopeCategory})
                    </h3>
                    {draftFashionSection && (
                      <button
                        type="button"
                        onClick={() => setDraftFashionSection("")}
                        className="text-[11px] font-semibold text-[#009B9E] hover:underline cursor-pointer"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {sectionCounts.map(({ name, count }) => {
                      const active =
                        draftFashionSection.trim().toLowerCase() ===
                        name.trim().toLowerCase();
                      return (
                        <button
                          key={name}
                          type="button"
                          aria-pressed={active}
                          data-testid={`filter-section-${name.toLowerCase().replace(/\s+/g, "-")}`}
                          onClick={() => handleSelectSection(name)}
                          className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                            active
                              ? "bg-[#132238] border-[#132238] text-white shadow-2xs"
                              : count === 0
                                ? "bg-slate-50 border-[#E2E8F0] text-slate-400 hover:border-[#009B9E] hover:text-slate-700"
                                : "bg-white border-[#CBD5E1] text-[#132238] hover:border-[#009B9E]"
                          }`}
                        >
                          <span>{name}</span>
                          <span
                            className={`text-[10px] font-bold tabular-nums px-1.5 py-0.5 rounded-md leading-none ${
                              active
                                ? "bg-white/20 text-white"
                                : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              <section
                aria-label="Fashion sub-categories"
                data-testid="filter-subcategories-section"
                className="space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    {draftFashionSection
                      ? `${draftFashionSection} Sub-Category`
                      : "Sub-Category"}
                  </h3>
                  {draftSubCategories.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setDraftSubCategories([])}
                      className="text-[11px] font-semibold text-[#009B9E] hover:underline cursor-pointer"
                    >
                      Reset
                    </button>
                  )}
                </div>

                {subCategoryCounts.length === 0 ? (
                  <p className="text-xs text-slate-500 bg-[#F8FAFC] border border-dashed border-[#CBD5E1] rounded-xl px-3.5 py-3">
                    No sub-categories configured for{" "}
                    {draftFashionSection || fashionScopeCategory} yet.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {subCategoryCounts.map(({ name, count }) => {
                      const active = draftSubCategories.some(
                        (item) =>
                          item.trim().toLowerCase() ===
                          name.trim().toLowerCase()
                      );
                      return (
                        <button
                          key={name}
                          type="button"
                          aria-pressed={active}
                          data-testid={`filter-subcat-${name.toLowerCase().replace(/\s+/g, "-")}`}
                          onClick={() =>
                            setDraftSubCategories((prev) =>
                              toggleStringInList(prev, name)
                            )
                          }
                          className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                            active
                              ? "bg-[#009B9E] border-[#009B9E] text-white shadow-2xs"
                              : count === 0
                                ? "bg-slate-50 border-[#E2E8F0] text-slate-400 hover:border-[#009B9E] hover:text-slate-700"
                                : "bg-white border-[#CBD5E1] text-[#132238] hover:border-[#009B9E]"
                          }`}
                        >
                          {active && (
                            <Check
                              className="w-3.5 h-3.5 stroke-[2.5]"
                              aria-hidden="true"
                            />
                          )}
                          <span>{name}</span>
                          <span
                            className={`text-[10px] font-bold tabular-nums px-1.5 py-0.5 rounded-md leading-none ${
                              active
                                ? "bg-white/20 text-white"
                                : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>

              {renderMultiSelectGroup(
                "Sleeve Type",
                sleeveTypeCounts,
                draftSleeveTypes,
                (name) =>
                  setDraftSleeveTypes((prev) => toggleStringInList(prev, name)),
                () => setDraftSleeveTypes([]),
                "sleeve"
              )}

              {renderMultiSelectGroup(
                "Fit Type",
                fitTypeCounts,
                draftFitTypes,
                (name) =>
                  setDraftFitTypes((prev) => toggleStringInList(prev, name)),
                () => setDraftFitTypes([]),
                "fit"
              )}
            </>
          )}

          {/* Flat Perfume Attributes */}
          {showPerfumeFilters && (
            <>
              {renderMultiSelectGroup(
                "Brand",
                perfumeBrandCounts,
                draftBrands,
                (name) =>
                  setDraftBrands((prev) => toggleStringInList(prev, name)),
                () => setDraftBrands([]),
                "brand"
              )}

              {renderMultiSelectGroup(
                "Concentration (EDP/EDT/Attar)",
                perfumeConcCounts,
                draftConcentrations,
                (name) =>
                  setDraftConcentrations((prev) =>
                    toggleStringInList(prev, name)
                  ),
                () => setDraftConcentrations([]),
                "concentration"
              )}

              {renderMultiSelectGroup(
                "Gender",
                perfumeGenderCounts,
                draftGenders,
                (name) =>
                  setDraftGenders((prev) => toggleStringInList(prev, name)),
                () => setDraftGenders([]),
                "gender"
              )}
            </>
          )}

          {/* Section / Tag Filter */}
          <section aria-label="Section tags filter" className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Collection &amp; Tags
            </h3>
            <div className="flex flex-wrap gap-2">
              {HOMEPAGE_SECTION_TAGS.map((tag) => {
                const active = draftTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleTag(tag)}
                    className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                      active
                        ? "bg-[#009B9E] border-[#009B9E] text-white shadow-2xs"
                        : "bg-white border-[#E2E8F0] text-slate-700 hover:border-[#009B9E]"
                    }`}
                  >
                    {active && (
                      <Check
                        className="w-3.5 h-3.5 stroke-[2.5]"
                        aria-hidden="true"
                      />
                    )}
                    <span>{tag}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Sort & Stock Availability */}
          <section aria-label="Sort and availability" className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Sort By
            </h3>
            <div className="grid grid-cols-3 gap-2">
              {SORT_OPTIONS.map((opt) => {
                const active = draftSortBy === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setDraftSortBy(opt.value)}
                    className={`h-9 px-2 rounded-xl border text-[11px] sm:text-xs font-semibold transition cursor-pointer ${
                      active
                        ? "bg-[#132238] border-[#132238] text-white"
                        : "bg-white border-[#E2E8F0] text-slate-700 hover:border-[#009B9E]"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={draftInStockOnly}
              data-testid="filter-in-stock-toggle"
              onClick={() => setDraftInStockOnly((prev) => !prev)}
              className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#009B9E] transition cursor-pointer text-left"
            >
              <div>
                <p className="text-xs font-bold text-[#132238]">
                  In Stock Only
                </p>
                <p className="text-[11px] text-slate-500">
                  Hide sold out and unavailable products
                </p>
              </div>
              <span
                className={`relative w-10 h-6 rounded-full shrink-0 transition-colors ${
                  draftInStockOnly ? "bg-[#009B9E]" : "bg-slate-300"
                }`}
              >
                <span
                  className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
                    draftInStockOnly ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </span>
            </button>
          </section>
        </div>

        {/* Sticky Footer Actions */}
        <div className="px-5 py-4 border-t border-[#E2E8F0] bg-white flex items-center gap-3 shrink-0">
          <button
            type="button"
            data-testid="filter-clear-all"
            onClick={handleClearDraft}
            className="h-11 px-4 rounded-xl border border-[#CBD5E1] bg-white hover:bg-slate-50 text-sm font-semibold text-[#132238] transition cursor-pointer shrink-0"
          >
            Clear All
          </button>
          <button
            type="button"
            data-testid="filter-show-results"
            onClick={handleApply}
            className="flex-1 h-11 px-5 rounded-xl bg-[#009B9E] hover:bg-[#007F82] text-white text-sm font-bold transition active:scale-[0.99] cursor-pointer tabular-nums"
          >
            Show Results ({previewCount})
          </button>
        </div>
      </div>
    </div>
  );
}
