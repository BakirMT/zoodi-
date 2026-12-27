import { useMemo, useState } from "react";
import { ArrowLeft, ChevronRight, SlidersHorizontal, Sparkles } from "lucide-react";
import type { Product, StorefrontSettings } from "../types";
import {
  getDistinctAttributeCounts,
  getFashionSectionCounts,
  getPerfumeKeywordChips,
  getSubCategoryCountsForSection,
  type SubCategoryCount,
} from "../utils/productUtils";
import {
  getFashionSections,
  getSubCategoriesForSection,
  isThreeLevelCategory,
} from "../utils/settingsUtils";

interface CategoryDrillDownProps {
  selectedCategory: string;
  selectedFashionSection: string;
  selectedSubCategories: string[];
  selectedBrands: string[];
  selectedConcentrations: string[];
  selectedGenders: string[];
  selectedPerfumeKeywords: string[];
  products: Product[];
  settings: StorefrontSettings;
  onResetCategory: () => void;
  onSelectFashionSection: (section: string) => void;
  onToggleSubCategory: (name: string) => void;
  onClearSubCategories: () => void;
  onToggleBrand: (name: string) => void;
  onToggleConcentration: (name: string) => void;
  onToggleGender: (name: string) => void;
  onTogglePerfumeKeyword: (name: string) => void;
  onOpenFilterDrawer: () => void;
}

export function CategoryDrillDown({
  selectedCategory,
  selectedFashionSection,
  selectedSubCategories,
  selectedBrands,
  selectedConcentrations,
  selectedGenders,
  selectedPerfumeKeywords,
  products,
  settings,
  onResetCategory,
  onSelectFashionSection,
  onToggleSubCategory,
  onClearSubCategories,
  onToggleBrand,
  onToggleConcentration,
  onToggleGender,
  onTogglePerfumeKeyword,
  onOpenFilterDrawer,
}: CategoryDrillDownProps) {
  const [showAllSubCats, setShowAllSubCats] = useState(false);

  const isThreeLevel = isThreeLevelCategory(settings, selectedCategory);
  const isPerfumeFlat =
    !isThreeLevel && selectedCategory.trim().toLowerCase() === "perfume";

  const fashionSections = useMemo(
    () => getFashionSections(settings),
    [settings]
  );

  const categoryPublishedCount = useMemo(
    () =>
      products.filter(
        (p) =>
          p.isPublished &&
          p.category.trim().toLowerCase() ===
            selectedCategory.trim().toLowerCase()
      ).length,
    [products, selectedCategory]
  );

  const sectionCounts = useMemo(
    () => getFashionSectionCounts(products, selectedCategory, fashionSections),
    [products, selectedCategory, fashionSections]
  );

  const allowedSubCatsForSection = useMemo(
    () => getSubCategoriesForSection(settings, selectedFashionSection),
    [settings, selectedFashionSection]
  );

  const allSubCatCounts = useMemo(
    () =>
      getSubCategoryCountsForSection(
        products,
        selectedCategory,
        selectedFashionSection,
        allowedSubCatsForSection
      ),
    [
      products,
      selectedCategory,
      selectedFashionSection,
      allowedSubCatsForSection,
    ]
  );

  const populatedSubCatCounts = useMemo(
    () => allSubCatCounts.filter((entry) => entry.count > 0),
    [allSubCatCounts]
  );

  const hasEmptySubCats = allSubCatCounts.length > populatedSubCatCounts.length;
  const visibleSubCats =
    showAllSubCats || populatedSubCatCounts.length === 0
      ? allSubCatCounts
      : populatedSubCatCounts;

  // Flat Perfume chip groups
  const perfumeBrands = useMemo(
    () =>
      isPerfumeFlat
        ? getDistinctAttributeCounts(products, "Perfume", (p) => p.brand)
        : [],
    [isPerfumeFlat, products]
  );
  const perfumeConcentrations = useMemo(
    () =>
      isPerfumeFlat
        ? getDistinctAttributeCounts(products, "Perfume", (p) => p.concentration)
        : [],
    [isPerfumeFlat, products]
  );
  const perfumeGenders = useMemo(
    () =>
      isPerfumeFlat
        ? getDistinctAttributeCounts(products, "Perfume", (p) => p.gender)
        : [],
    [isPerfumeFlat, products]
  );
  const perfumeKeywords = useMemo(
    () => (isPerfumeFlat ? getPerfumeKeywordChips(products) : []),
    [isPerfumeFlat, products]
  );

  if (!isThreeLevel && !isPerfumeFlat) {
    return null;
  }

  // 3-Level Category Hierarchy Drill-Down (e.g., Fashion -> Men / Women / Kids / Unisex -> Sub-Category)
  if (isThreeLevel) {
    const hasSection = Boolean(selectedFashionSection);
    const hasSubCat = selectedSubCategories.length > 0;

    const handleStepBack = () => {
      if (hasSubCat) {
        onClearSubCategories();
      } else if (hasSection) {
        onSelectFashionSection("");
        setShowAllSubCats(false);
      } else {
        onResetCategory();
      }
    };

    return (
      <section
        data-testid="three-level-drilldown"
        aria-label={`${selectedCategory} category navigation`}
        className="bg-white rounded-2xl border border-[#E2E8F0] p-3.5 sm:p-4 space-y-3 shadow-2xs"
      >
        {/* Breadcrumb Header */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div
            data-testid="drilldown-breadcrumb"
            className="flex items-center gap-1.5 flex-wrap text-xs sm:text-sm min-w-0"
          >
            <button
              type="button"
              onClick={handleStepBack}
              aria-label="Go back one level"
              className="inline-flex items-center gap-1 h-7 px-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#009B9E] text-slate-600 hover:text-[#132238] text-xs font-semibold transition cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Back</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onSelectFashionSection("");
                onClearSubCategories();
                setShowAllSubCats(false);
              }}
              className={`font-bold transition cursor-pointer ${
                !hasSection ? "text-[#132238]" : "text-slate-500 hover:text-[#009B9E]"
              }`}
            >
              {selectedCategory}
            </button>

            {hasSection && (
              <>
                <ChevronRight
                  className="w-3.5 h-3.5 text-slate-300 shrink-0"
                  aria-hidden="true"
                />
                <button
                  type="button"
                  onClick={() => onClearSubCategories()}
                  className={`font-bold transition cursor-pointer ${
                    !hasSubCat ? "text-[#007F82]" : "text-slate-500 hover:text-[#009B9E]"
                  }`}
                >
                  {selectedFashionSection}
                </button>
              </>
            )}

            {hasSubCat && (
              <>
                <ChevronRight
                  className="w-3.5 h-3.5 text-slate-300 shrink-0"
                  aria-hidden="true"
                />
                <span className="font-bold text-[#007F82]">
                  {selectedSubCategories.join(", ")}
                </span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenFilterDrawer}
            className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg border border-[#CBD5E1] bg-slate-50 hover:border-[#009B9E] text-[11px] font-semibold text-[#132238] transition cursor-pointer shrink-0"
          >
            <SlidersHorizontal
              className="w-3 h-3 text-[#009B9E]"
              aria-hidden="true"
            />
            <span>More Filters</span>
          </button>
        </div>

        {/* Level 2: Fashion Section cards */}
        <div
          data-testid="level2-sections"
          className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5"
        >
          <button
            type="button"
            aria-pressed={!hasSection}
            data-testid="section-chip-all"
            onClick={() => {
              onSelectFashionSection("");
              setShowAllSubCats(false);
            }}
            className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border text-xs font-bold whitespace-nowrap shrink-0 transition cursor-pointer ${
              !hasSection
                ? "bg-[#132238] border-[#132238] text-white shadow-2xs"
                : "bg-[#F8FAFC] border-[#E2E8F0] text-[#132238] hover:border-[#009B9E]"
            }`}
          >
            <span>All</span>
            <span
              className={`text-[10px] font-bold tabular-nums px-1.5 py-0.5 rounded-md leading-none ${
                !hasSection ? "bg-white/20 text-white" : "bg-white text-slate-500"
              }`}
            >
              {categoryPublishedCount}
            </span>
          </button>

          {sectionCounts.map(({ name, count }) => {
            const active =
              selectedFashionSection.trim().toLowerCase() ===
              name.trim().toLowerCase();
            return (
              <button
                key={name}
                type="button"
                aria-pressed={active}
                data-testid={`section-chip-${name.toLowerCase().replace(/\s+/g, "-")}`}
                onClick={() => {
                  onSelectFashionSection(active ? "" : name);
                  setShowAllSubCats(false);
                }}
                className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border text-xs font-bold whitespace-nowrap shrink-0 transition cursor-pointer ${
                  active
                    ? "bg-[#009B9E] border-[#009B9E] text-white shadow-2xs"
                    : "bg-[#F8FAFC] border-[#E2E8F0] text-[#132238] hover:border-[#009B9E]"
                }`}
              >
                <span>{name}</span>
                <span
                  className={`text-[10px] font-bold tabular-nums px-1.5 py-0.5 rounded-md leading-none ${
                    active ? "bg-white/20 text-white" : "bg-white text-slate-500"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Level 3: Sub-Category chips revealed when a Section is tapped */}
        {hasSection && (
          <div
            data-testid="level3-subcategories"
            className="pt-2.5 border-t border-[#F1F5F9] space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {selectedFashionSection} Styles
              </span>
              {hasEmptySubCats && populatedSubCatCounts.length > 0 && (
                <button
                  type="button"
                  data-testid="toggle-show-all-subcats"
                  onClick={() => setShowAllSubCats((prev) => !prev)}
                  className="text-[11px] font-semibold text-[#009B9E] hover:underline cursor-pointer"
                >
                  {showAllSubCats
                    ? "Hide empty"
                    : `Show all (${allSubCatCounts.length})`}
                </button>
              )}
            </div>

            {visibleSubCats.length === 0 ? (
              <p className="text-xs text-slate-500">
                No sub-categories configured for {selectedFashionSection} yet.
              </p>
            ) : (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                <button
                  type="button"
                  aria-pressed={!hasSubCat}
                  onClick={onClearSubCategories}
                  className={`h-8 px-3 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 transition cursor-pointer ${
                    !hasSubCat
                      ? "bg-[#132238] border-[#132238] text-white"
                      : "bg-white border-[#E2E8F0] text-slate-600 hover:border-[#009B9E]"
                  }`}
                >
                  All {selectedFashionSection}
                </button>

                {visibleSubCats.map(({ name, count }) => {
                  const active = selectedSubCategories.some(
                    (s) => s.trim().toLowerCase() === name.trim().toLowerCase()
                  );
                  return (
                    <button
                      key={name}
                      type="button"
                      aria-pressed={active}
                      data-testid={`level3-subcat-${name.toLowerCase().replace(/\s+/g, "-")}`}
                      onClick={() => onToggleSubCategory(name)}
                      className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 transition cursor-pointer ${
                        active
                          ? "bg-[#009B9E] border-[#009B9E] text-white"
                          : count === 0
                            ? "bg-slate-50 border-[#E2E8F0] text-slate-400 hover:border-[#009B9E] hover:text-slate-700"
                            : "bg-white border-[#CBD5E1] text-[#132238] hover:border-[#009B9E]"
                      }`}
                    >
                      <span>{name}</span>
                      <span
                        className={`text-[10px] font-bold tabular-nums leading-none ${
                          active ? "text-white/85" : "text-slate-400"
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>
    );
  }

  // Flat Perfume Filter Chips (no Men/Women/Kids drill-down)
  const hasAnyPerfumeChips =
    perfumeBrands.length > 0 ||
    perfumeConcentrations.length > 0 ||
    perfumeGenders.length > 0 ||
    perfumeKeywords.length > 0;

  if (!hasAnyPerfumeChips) return null;

  const renderChipGroup = (
    label: string,
    items: SubCategoryCount[],
    selectedList: string[],
    onToggle: (name: string) => void,
    testPrefix: string,
    hasDivider: boolean
  ) => {
    if (items.length === 0) return null;
    return (
      <div
        className={`flex items-center gap-1.5 shrink-0 ${
          hasDivider ? "border-l border-[#E2E8F0] pl-3" : ""
        }`}
      >
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-0.5 shrink-0">
          {label}
        </span>
        {items.map(({ name, count }) => {
          const active = selectedList.some(
            (v) => v.trim().toLowerCase() === name.trim().toLowerCase()
          );
          return (
            <button
              key={`${testPrefix}-${name}`}
              type="button"
              aria-pressed={active}
              data-testid={`perfume-${testPrefix}-${name.toLowerCase().replace(/\s+/g, "-")}`}
              onClick={() => onToggle(name)}
              className={`inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors duration-75 cursor-pointer ${
                active
                  ? "bg-[#009B9E] border-[#009B9E] text-white"
                  : "bg-[#F8FAFC] border-[#E2E8F0] text-[#132238] hover:border-[#009B9E]"
              }`}
            >
              <span>{name}</span>
              <span
                className={`text-[10px] font-bold tabular-nums leading-none ${
                  active ? "text-white/85" : "text-slate-400"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <section
      data-testid="perfume-flat-filters"
      aria-label="Perfume quick filters"
      className="bg-white rounded-2xl border border-[#E2E8F0] p-3.5 space-y-2.5 shadow-2xs"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#132238]">
          <Sparkles className="w-3.5 h-3.5 text-[#009B9E]" aria-hidden="true" />
          <span>Filter Perfumes</span>
        </span>
        <button
          type="button"
          onClick={onOpenFilterDrawer}
          className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg border border-[#CBD5E1] bg-slate-50 hover:border-[#009B9E] text-[11px] font-semibold text-[#132238] transition cursor-pointer"
        >
          <SlidersHorizontal
            className="w-3 h-3 text-[#009B9E]"
            aria-hidden="true"
          />
          <span>More Filters</span>
        </button>
      </div>

      <div className="flex items-center gap-3 overflow-x-auto no-scrollbar pb-0.5">
        {renderChipGroup(
          "Brand",
          perfumeBrands,
          selectedBrands,
          onToggleBrand,
          "brand",
          false
        )}
        {renderChipGroup(
          "Type",
          perfumeConcentrations,
          selectedConcentrations,
          onToggleConcentration,
          "conc",
          perfumeBrands.length > 0
        )}
        {renderChipGroup(
          "For",
          perfumeGenders,
          selectedGenders,
          onToggleGender,
          "gender",
          perfumeBrands.length > 0 || perfumeConcentrations.length > 0
        )}
        {renderChipGroup(
          "Notes",
          perfumeKeywords,
          selectedPerfumeKeywords,
          onTogglePerfumeKeyword,
          "note",
          perfumeBrands.length > 0 ||
            perfumeConcentrations.length > 0 ||
            perfumeGenders.length > 0
        )}
      </div>
    </section>
  );
}
