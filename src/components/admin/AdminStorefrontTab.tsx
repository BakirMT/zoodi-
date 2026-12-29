import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CloudUpload,
  ExternalLink,
  Footprints,
  Headphones,
  Home,
  LayoutGrid,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Shirt,
  Sparkles,
  Trash2,
  Watch,
  X,
} from "lucide-react";
import { CATEGORIES } from "../../config";
import { uploadImageToCloudinary } from "../../services/api";
import type {
  HeroBannerSlide,
  HeroSliderSettings,
  StorefrontSettings,
} from "../../types";
import {
  createEmptyHeroSlide,
  HERO_BANNER_TARGET_OPTIONS,
  HERO_INTERVAL_OPTIONS,
  isCustomHeroTarget,
  MAX_HERO_SLIDES,
  moveHeroSlide,
  parseHeroBannersData,
  parseHeroSliderSettings,
  serializeHeroBannersData,
  serializeHeroSliderSettings,
} from "../../utils/heroBannerUtils";
import {
  DEFAULT_WHATSAPP_NUMBER,
  buildWhatsAppUrl,
  validateWhatsAppNumber,
} from "../../utils/whatsappUtils";
import {
  addSubCategory,
  CATEGORY_IMAGE_KEY_MAP,
  DEFAULT_HERO_IMAGE_URL,
  formatSubCategoriesCsv,
  isSafeHttpOrRelativeUrl,
  isSettingTrue,
  mergeSubCategoriesUnion,
  parseSubCategories,
  removeSubCategory,
  renameSubCategory,
} from "../../utils/settingsUtils";
import type { AdminLockMeta } from "../../utils/adminLockUtils";
import { HeroBanner } from "../HeroBanner";
import { AdminLockSettingsCard } from "./AdminLockSettingsCard";

const CATEGORY_ICONS: Record<string, typeof LayoutGrid> = {
  All: LayoutGrid,
  Fashion: Shirt,
  Perfume: Sparkles,
  Footwear: Footprints,
  Accessories: Watch,
  Electronics: Headphones,
  "Home & Living": Home,
};

interface SaveIndicator {
  state: "idle" | "saved" | "error";
  message: string;
}

interface AdminStorefrontTabProps {
  settings: StorefrontSettings;
  lockMeta: AdminLockMeta | null;
  lockMetaLoading: boolean;
  onRefreshLockMeta: () => Promise<void>;
  onLockUpdated: (next: AdminLockMeta) => void;
  onSaveSettings: (
    updates: Partial<StorefrontSettings>
  ) => Promise<void>;
  onNotify: (type: "success" | "error" | "info", text: string) => void;
}

export function AdminStorefrontTab({
  settings,
  lockMeta,
  lockMetaLoading,
  onRefreshLockMeta,
  onLockUpdated,
  onSaveSettings,
  onNotify,
}: AdminStorefrontTabProps) {
  const [draft, setDraft] = useState<StorefrontSettings>(settings);
  const [slidesDraft, setSlidesDraft] = useState<HeroBannerSlide[]>(() =>
    parseHeroBannersData(settings)
  );
  const [sliderDraft, setSliderDraft] = useState<HeroSliderSettings>(() =>
    parseHeroSliderSettings(settings.HERO_SLIDER_SETTINGS)
  );
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [previewAutoPlay, setPreviewAutoPlay] = useState(false);
  const [heroUploading, setHeroUploading] = useState(false);
  const [heroUploadPct, setHeroUploadPct] = useState(0);
  const [catUploadingKey, setCatUploadingKey] = useState<string | null>(null);
  const [savingBanner, setSavingBanner] = useState(false);
  const [savingCategories, setSavingCategories] = useState(false);
  const [savingHierarchy, setSavingHierarchy] = useState(false);
  const [bannerStatus, setBannerStatus] = useState<SaveIndicator>({
    state: "idle",
    message: "",
  });
  const [categoriesStatus, setCategoriesStatus] = useState<SaveIndicator>({
    state: "idle",
    message: "",
  });
  const [hierarchyStatus, setHierarchyStatus] = useState<SaveIndicator>({
    state: "idle",
    message: "",
  });
  const [savingStoreSettings, setSavingStoreSettings] = useState(false);
  const [storeSettingsStatus, setStoreSettingsStatus] = useState<SaveIndicator>({
    state: "idle",
    message: "",
  });

  // Category Hierarchy drafts
  const [threeLevelDraft, setThreeLevelDraft] = useState<string[]>(() =>
    parseSubCategories(settings.three_level_categories)
  );
  const [sectionsDraft, setSectionsDraft] = useState<string[]>(() =>
    parseSubCategories(settings.fashion_sections)
  );
  const [newSectionName, setNewSectionName] = useState("");
  const [sectionError, setSectionError] = useState("");
  const [editingSectionIdx, setEditingSectionIdx] = useState<number | null>(
    null
  );
  const [editingSectionValue, setEditingSectionValue] = useState("");

  type SubCatTab = "men" | "women" | "kids";
  const [activeSubCatTab, setActiveSubCatTab] = useState<SubCatTab>("men");
  const [menSubCats, setMenSubCats] = useState<string[]>(() =>
    parseSubCategories(settings.subcategories_men)
  );
  const [womenSubCats, setWomenSubCats] = useState<string[]>(() =>
    parseSubCategories(settings.subcategories_women)
  );
  const [kidsSubCats, setKidsSubCats] = useState<string[]>(() =>
    parseSubCategories(settings.subcategories_kids)
  );
  const [newSubCatName, setNewSubCatName] = useState("");
  const [subCatError, setSubCatError] = useState("");
  const [editingSubCatIdx, setEditingSubCatIdx] = useState<number | null>(null);
  const [editingSubCatValue, setEditingSubCatValue] = useState("");

  const heroFileRef = useRef<HTMLInputElement | null>(null);
  const catFileRefs = useRef<Record<string, HTMLInputElement | null>>({});

  // Sync draft when fresh settings finish loading from Sheet
  useEffect(() => {
    setDraft(settings);
    const nextSlides = parseHeroBannersData(settings);
    setSlidesDraft(nextSlides);
    setActiveSlideIdx((prev) => Math.min(prev, Math.max(0, nextSlides.length - 1)));
    setSliderDraft(parseHeroSliderSettings(settings.HERO_SLIDER_SETTINGS));
    setThreeLevelDraft(parseSubCategories(settings.three_level_categories));
    setSectionsDraft(parseSubCategories(settings.fashion_sections));
    setMenSubCats(parseSubCategories(settings.subcategories_men));
    setWomenSubCats(parseSubCategories(settings.subcategories_women));
    setKidsSubCats(parseSubCategories(settings.subcategories_kids));
  }, [settings]);

  const safeSlideIdx =
    slidesDraft.length > 0
      ? Math.min(Math.max(0, activeSlideIdx), slidesDraft.length - 1)
      : 0;
  const activeSlide = slidesDraft[safeSlideIdx] ?? createEmptyHeroSlide();

  const updateSlideAt = (
    idx: number,
    patch: Partial<HeroBannerSlide>
  ) => {
    setSlidesDraft((prev) =>
      prev.map((slide, i) => (i === idx ? { ...slide, ...patch } : slide))
    );
  };

  const handleAddSlide = () => {
    if (slidesDraft.length >= MAX_HERO_SLIDES) return;
    const nextSlide = createEmptyHeroSlide({
      heading: `Slide ${slidesDraft.length + 1}`,
      subtitle: "",
      buttonText: "Shop Now",
      target: "All",
      active: true,
    });
    const nextList = [...slidesDraft, nextSlide];
    setSlidesDraft(nextList);
    setActiveSlideIdx(nextList.length - 1);
  };

  const handleMoveSlide = (direction: "left" | "right") => {
    const targetIdx =
      direction === "left" ? safeSlideIdx - 1 : safeSlideIdx + 1;
    if (targetIdx < 0 || targetIdx >= slidesDraft.length) return;
    setSlidesDraft((prev) => moveHeroSlide(prev, safeSlideIdx, direction));
    setActiveSlideIdx(targetIdx);
  };

  const handleDeleteSlide = (idx: number) => {
    if (slidesDraft.length <= 1) return;
    const nextList = slidesDraft.filter((_, i) => i !== idx);
    setSlidesDraft(nextList);
    setActiveSlideIdx(Math.min(idx, nextList.length - 1));
  };

  const updateField = <K extends keyof StorefrontSettings>(
    key: K,
    value: StorefrontSettings[K]
  ) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleHeroFileUpload = async (fileList: FileList | null) => {
    const file = fileList?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      onNotify("error", "Please select a valid image file.");
      return;
    }

    const targetSlideId = activeSlide.id;
    setHeroUploading(true);
    setHeroUploadPct(0);
    try {
      const url = await uploadImageToCloudinary(file, setHeroUploadPct);
      setSlidesDraft((prev) =>
        prev.map((s) => (s.id === targetSlideId ? { ...s, imageUrl: url } : s))
      );
      onNotify(
        "success",
        `Uploaded image for Slide ${safeSlideIdx + 1} — remember to save.`
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Banner image upload failed.";
      onNotify("error", msg);
    } finally {
      setHeroUploading(false);
      setHeroUploadPct(0);
      if (heroFileRef.current) heroFileRef.current.value = "";
    }
  };

  const handleCategoryFileUpload = async (
    category: string,
    fileList: FileList | null
  ) => {
    const file = fileList?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      onNotify("error", "Please select a valid image file.");
      return;
    }

    const key = CATEGORY_IMAGE_KEY_MAP[category];
    if (!key) return;

    setCatUploadingKey(key);
    try {
      const url = await uploadImageToCloudinary(file);
      updateField(key, url);
      onNotify("success", `Uploaded image for ${category} — remember to save.`);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : `Upload failed for ${category}.`;
      onNotify("error", msg);
    } finally {
      setCatUploadingKey(null);
      const input = catFileRefs.current[category];
      if (input) input.value = "";
    }
  };

  const handleSaveBanner = async () => {
    const emptyActiveSlides = slidesDraft
      .map((s, idx) => ({ slide: s, num: idx + 1 }))
      .filter(({ slide }) => slide.active && !slide.imageUrl.trim());
    const hasMultiOrEmptyExtra =
      slidesDraft.length > 1 && emptyActiveSlides.length > 0;

    setSavingBanner(true);
    setBannerStatus({ state: "idle", message: "" });
    try {
      await onSaveSettings({
        HERO_BANNERS_DATA: serializeHeroBannersData(slidesDraft),
        HERO_SLIDER_SETTINGS: serializeHeroSliderSettings(sliderDraft),
      });
      if (hasMultiOrEmptyExtra) {
        const listLabel = emptyActiveSlides
          .map(({ num }) => `Slide ${num}`)
          .join(", ");
        setBannerStatus({
          state: "saved",
          message: `Saved (${listLabel} hidden until image URL is added)`,
        });
        onNotify(
          "info",
          `Banner carousel saved. ${listLabel} won't show on storefront until an image URL is added.`
        );
      } else {
        setBannerStatus({
          state: "saved",
          message: "Saved to Google Sheets",
        });
        onNotify("success", "Hero banner carousel settings saved");
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to save banner settings.";
      setBannerStatus({ state: "error", message: msg });
      onNotify("error", msg);
    } finally {
      setSavingBanner(false);
    }
  };

  const handleSaveCategories = async () => {
    setSavingCategories(true);
    setCategoriesStatus({ state: "idle", message: "" });
    try {
      await onSaveSettings({
        cat_img_all: draft.cat_img_all.trim(),
        cat_img_fashion: draft.cat_img_fashion.trim(),
        cat_img_perfume: draft.cat_img_perfume.trim(),
        cat_img_footwear: draft.cat_img_footwear.trim(),
        cat_img_accessories: draft.cat_img_accessories.trim(),
        cat_img_electronics: draft.cat_img_electronics.trim(),
        cat_img_home_living: draft.cat_img_home_living.trim(),
      });
      setCategoriesStatus({
        state: "saved",
        message: "Saved to Google Sheets",
      });
      onNotify("success", "Category circle images saved");
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to save category images.";
      setCategoriesStatus({ state: "error", message: msg });
      onNotify("error", msg);
    } finally {
      setSavingCategories(false);
    }
  };

  const mainCategories = CATEGORIES.filter((c) => c !== "All");

  const activeSubCatDraft =
    activeSubCatTab === "men"
      ? menSubCats
      : activeSubCatTab === "women"
        ? womenSubCats
        : kidsSubCats;

  const setActiveSubCatDraft = (updater: string[]) => {
    if (activeSubCatTab === "men") setMenSubCats(updater);
    else if (activeSubCatTab === "women") setWomenSubCats(updater);
    else setKidsSubCats(updater);
  };

  const handleToggleThreeLevelCategory = (category: string) => {
    const key = category.trim().toLowerCase();
    setThreeLevelDraft((prev) => {
      const exists = prev.some((c) => c.trim().toLowerCase() === key);
      if (exists) {
        return prev.filter((c) => c.trim().toLowerCase() !== key);
      }
      return [...prev, category];
    });
    setHierarchyStatus({ state: "idle", message: "" });
  };

  const handleAddSection = () => {
    const result = addSubCategory(sectionsDraft, newSectionName);
    if (result.error) {
      setSectionError(result.error.replace(/sub-category/i, "section"));
      return;
    }
    setSectionsDraft(result.next);
    setNewSectionName("");
    setSectionError("");
    setHierarchyStatus({ state: "idle", message: "" });
  };

  const handleConfirmRenameSection = (index: number) => {
    const result = renameSubCategory(
      sectionsDraft,
      index,
      editingSectionValue
    );
    if (result.error) {
      setSectionError(result.error.replace(/sub-category/i, "section"));
      return;
    }
    setSectionsDraft(result.next);
    setEditingSectionIdx(null);
    setEditingSectionValue("");
    setSectionError("");
    setHierarchyStatus({ state: "idle", message: "" });
  };

  const handleDeleteSection = (index: number) => {
    setSectionsDraft((prev) => removeSubCategory(prev, index));
    if (editingSectionIdx === index) {
      setEditingSectionIdx(null);
      setEditingSectionValue("");
    }
    setSectionError("");
    setHierarchyStatus({ state: "idle", message: "" });
  };

  const handleSwitchSubCatTab = (tab: SubCatTab) => {
    setActiveSubCatTab(tab);
    setEditingSubCatIdx(null);
    setEditingSubCatValue("");
    setNewSubCatName("");
    setSubCatError("");
  };

  const handleAddSubCat = () => {
    const result = addSubCategory(activeSubCatDraft, newSubCatName);
    if (result.error) {
      setSubCatError(result.error);
      return;
    }
    setActiveSubCatDraft(result.next);
    setNewSubCatName("");
    setSubCatError("");
    setHierarchyStatus({ state: "idle", message: "" });
  };

  const handleStartRenameSubCat = (index: number, currentName: string) => {
    setEditingSubCatIdx(index);
    setEditingSubCatValue(currentName);
    setSubCatError("");
  };

  const handleConfirmRenameSubCat = (index: number) => {
    const result = renameSubCategory(
      activeSubCatDraft,
      index,
      editingSubCatValue
    );
    if (result.error) {
      setSubCatError(result.error);
      return;
    }
    setActiveSubCatDraft(result.next);
    setEditingSubCatIdx(null);
    setEditingSubCatValue("");
    setSubCatError("");
    setHierarchyStatus({ state: "idle", message: "" });
  };

  const handleDeleteSubCat = (index: number) => {
    setActiveSubCatDraft(removeSubCategory(activeSubCatDraft, index));
    if (editingSubCatIdx === index) {
      setEditingSubCatIdx(null);
      setEditingSubCatValue("");
    }
    setSubCatError("");
    setHierarchyStatus({ state: "idle", message: "" });
  };

  const handleSaveCategorySettings = async () => {
    setSavingHierarchy(true);
    setHierarchyStatus({ state: "idle", message: "" });
    try {
      const existingFallback = parseSubCategories(
        settings.subcategories_fashion
      );
      const unionFashion = mergeSubCategoriesUnion(
        menSubCats,
        womenSubCats,
        kidsSubCats,
        existingFallback
      );
      await onSaveSettings({
        three_level_categories: formatSubCategoriesCsv(threeLevelDraft),
        fashion_sections: formatSubCategoriesCsv(sectionsDraft),
        subcategories_men: formatSubCategoriesCsv(menSubCats),
        subcategories_women: formatSubCategoriesCsv(womenSubCats),
        subcategories_kids: formatSubCategoriesCsv(kidsSubCats),
        subcategories_fashion: formatSubCategoriesCsv(unionFashion),
      });
      setHierarchyStatus({
        state: "saved",
        message: "Saved to Google Sheets",
      });
      onNotify("success", "Category hierarchy settings saved");
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Failed to save category settings.";
      setHierarchyStatus({ state: "error", message: msg });
      onNotify("error", msg);
    } finally {
      setSavingHierarchy(false);
    }
  };

  const handleSaveStoreSettings = async () => {
    setStoreSettingsStatus({ state: "idle", message: "" });
    const rawWa = draft.support_whatsapp.trim() || DEFAULT_WHATSAPP_NUMBER;
    const waCheck = validateWhatsAppNumber(rawWa);
    if (!waCheck.valid) {
      setStoreSettingsStatus({
        state: "error",
        message: waCheck.error || "Invalid WhatsApp number.",
      });
      onNotify("error", waCheck.error || "Invalid WhatsApp number.");
      return;
    }

    setSavingStoreSettings(true);
    try {
      await onSaveSettings({
        delivery_charge_inr: draft.delivery_charge_inr.trim(),
        free_delivery_above_inr: draft.free_delivery_above_inr.trim(),
        delivery_eta_text: draft.delivery_eta_text.trim(),
        cod_enabled: draft.cod_enabled,
        upi_enabled: draft.upi_enabled,
        upi_id: draft.upi_id.trim(),
        support_whatsapp: waCheck.cleaned,
        support_email: draft.support_email.trim(),
        return_policy_days: draft.return_policy_days.trim(),
        store_location: draft.store_location.trim(),
        color_palette: draft.color_palette.trim(),
      });
      setDraft((prev) => ({ ...prev, support_whatsapp: waCheck.cleaned }));
      setStoreSettingsStatus({
        state: "saved",
        message: "Saved to Google Sheets",
      });
      onNotify("success", "Store delivery, payment & policy settings saved");
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Failed to save store settings.";
      setStoreSettingsStatus({ state: "error", message: msg });
      onNotify("error", msg);
    } finally {
      setSavingStoreSettings(false);
    }
  };

  const showText = Boolean(activeSlide.showText);
  const showButton = Boolean(activeSlide.showButton);
  const activeTargetIsCustom = isCustomHeroTarget(activeSlide.target);
  const selectTargetValue = activeTargetIsCustom
    ? "Custom URL"
    : activeSlide.target || "All";
  const customUrlDraft =
    activeSlide.target === "Custom URL" ? "" : activeSlide.target;
  const activeSlidesCount = slidesDraft.filter(
    (s) => s.active && Boolean(s.imageUrl.trim())
  ).length;
  const codEnabled = isSettingTrue(draft.cod_enabled);
  const upiEnabled = isSettingTrue(draft.upi_enabled);

  return (
    <div className="space-y-6">
      {/* SECTION 1: Multi-Slide Hero Banner Carousel Manager */}
      <div
        data-testid="admin-hero-settings"
        className="bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-6 space-y-5"
      >
        <div className="flex items-start justify-between flex-wrap gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[#132238]">
              Hero Banner Settings
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Manage up to {MAX_HERO_SLIDES} homepage banner slides with auto-sliding carousel controls.
            </p>
          </div>
          {bannerStatus.state === "saved" && (
            <span
              data-testid="banner-save-status"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#E6F6F6] text-[#007F82] text-xs font-semibold"
            >
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{bannerStatus.message}</span>
            </span>
          )}
          {bannerStatus.state === "error" && (
            <span
              data-testid="banner-save-status"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-50 text-[#E11D5A] text-xs font-semibold"
            >
              <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{bannerStatus.message}</span>
            </span>
          )}
        </div>

        {/* Live Carousel Preview */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Live Preview ({slidesDraft.length}{" "}
              {slidesDraft.length === 1 ? "slide" : "slides"} &bull;{" "}
              {activeSlidesCount} live)
            </span>
            {slidesDraft.length > 1 && (
              <button
                type="button"
                role="switch"
                aria-checked={previewAutoPlay}
                onClick={() => setPreviewAutoPlay((prev) => !prev)}
                className="inline-flex items-center gap-2 text-[11px] font-semibold text-slate-600 cursor-pointer"
              >
                <span>Preview Auto-Slide</span>
                <span
                  className={`relative w-8 h-4.5 rounded-full transition-colors ${
                    previewAutoPlay ? "bg-[#009B9E]" : "bg-slate-300"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 w-3.5 h-3.5 rounded-full bg-white shadow-xs transition-transform ${
                      previewAutoPlay ? "translate-x-3.5" : "translate-x-0"
                    }`}
                  />
                </span>
              </button>
            )}
          </div>
          <HeroBanner
            settings={draft}
            slidesOverride={slidesDraft}
            sliderOverride={{ ...sliderDraft, autoPlay: previewAutoPlay }}
            activeSlideIndex={safeSlideIdx}
            onSlideChange={setActiveSlideIdx}
            onTargetAction={() => {}}
            previewMode
          />
        </div>

        {/* Slide Management Bar */}
        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-3">
          <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
            {slidesDraft.map((slide, idx) => {
              const isSelected = idx === safeSlideIdx;
              const thumbSrc =
                slide.imageUrl.trim() && isSafeHttpOrRelativeUrl(slide.imageUrl)
                  ? slide.imageUrl.trim()
                  : idx === 0
                    ? DEFAULT_HERO_IMAGE_URL
                    : "";
              return (
                <button
                  key={slide.id}
                  type="button"
                  data-testid={`hero-slide-tab-${idx}`}
                  onClick={() => setActiveSlideIdx(idx)}
                  className={`inline-flex items-center gap-2 h-11 pl-1.5 pr-3 rounded-xl border shrink-0 transition cursor-pointer ${
                    isSelected
                      ? "bg-[#132238] border-[#132238] text-white shadow-xs"
                      : "bg-white border-[#E2E8F0] text-[#132238] hover:border-[#009B9E]"
                  }`}
                >
                  <span className="w-9 h-7 rounded-lg overflow-hidden bg-slate-200 shrink-0 border border-black/10">
                    {thumbSrc ? (
                      <img
                        src={thumbSrc}
                        alt={`Slide ${idx + 1} thumbnail`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : null}
                  </span>
                  <span className="text-xs font-bold whitespace-nowrap">
                    Slide {idx + 1}
                  </span>
                  <span
                    aria-label={slide.active ? "Active" : "Inactive"}
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      slide.active ? "bg-emerald-400" : "bg-slate-400"
                    }`}
                  />
                </button>
              );
            })}

            {slidesDraft.length < MAX_HERO_SLIDES && (
              <button
                type="button"
                data-testid="hero-add-slide"
                onClick={handleAddSlide}
                className="inline-flex items-center gap-1.5 h-11 px-3.5 rounded-xl border border-dashed border-[#009B9E] bg-[#E6F6F6]/60 hover:bg-[#E6F6F6] text-[#007F82] text-xs font-bold shrink-0 cursor-pointer transition"
              >
                <Plus className="w-4 h-4" />
                <span>Add Slide</span>
              </button>
            )}
          </div>

          {/* Per-Slide Actions */}
          <div className="flex items-center justify-between gap-2 flex-wrap pt-2 border-t border-[#E2E8F0]">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-[#132238]">
                Editing Slide {safeSlideIdx + 1}
              </span>
              <button
                type="button"
                data-testid="hero-slide-active-toggle"
                onClick={() =>
                  updateSlideAt(safeSlideIdx, { active: !activeSlide.active })
                }
                className={`h-7 px-2.5 rounded-lg border text-[11px] font-bold transition cursor-pointer ${
                  activeSlide.active
                    ? "bg-[#E6F6F6] border-[#009B9E]/30 text-[#007F82]"
                    : "bg-slate-100 border-slate-300 text-slate-600"
                }`}
              >
                {activeSlide.active ? "Active" : "Inactive"}
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safeSlideIdx === 0}
                onClick={() => handleMoveSlide("left")}
                aria-label="Move slide left"
                title="Move left"
                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-slate-50 disabled:opacity-40 text-[11px] font-semibold text-[#132238] cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Left</span>
              </button>
              <button
                type="button"
                disabled={safeSlideIdx === slidesDraft.length - 1}
                onClick={() => handleMoveSlide("right")}
                aria-label="Move slide right"
                title="Move right"
                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-slate-50 disabled:opacity-40 text-[11px] font-semibold text-[#132238] cursor-pointer disabled:cursor-not-allowed"
              >
                <span className="hidden sm:inline">Right</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                data-testid="hero-delete-slide"
                disabled={slidesDraft.length <= 1}
                onClick={() => handleDeleteSlide(safeSlideIdx)}
                aria-label={`Delete Slide ${safeSlideIdx + 1}`}
                title={
                  slidesDraft.length <= 1
                    ? "At least one slide is required"
                    : "Delete slide"
                }
                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 disabled:opacity-40 text-[11px] font-semibold text-[#E11D5A] cursor-pointer disabled:cursor-not-allowed"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Delete</span>
              </button>
            </div>
          </div>
        </div>

        {/* Selected Slide Image Upload / URL */}
        <div className="space-y-2">
          <label
            htmlFor="hero-image-url"
            className="block text-xs font-semibold text-slate-700"
          >
            Slide {safeSlideIdx + 1} Banner Image URL
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              id="hero-image-url"
              type="url"
              value={activeSlide.imageUrl}
              onChange={(e) =>
                updateSlideAt(safeSlideIdx, { imageUrl: e.target.value })
              }
              placeholder="Paste image URL or upload to Cloudinary"
              className="flex-1 h-10 px-3 rounded-xl border border-[#CBD5E1] text-sm text-[#132238] focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
            />

            <input
              ref={heroFileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => void handleHeroFileUpload(e.target.files)}
            />

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={heroUploading}
                onClick={() => heroFileRef.current?.click()}
                className="inline-flex items-center justify-center gap-1.5 h-10 px-3.5 rounded-xl bg-[#009B9E] hover:bg-[#007F82] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer transition"
              >
                {heroUploading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CloudUpload className="w-3.5 h-3.5" />
                )}
                <span>
                  {heroUploading ? `${heroUploadPct}%` : "Upload Image"}
                </span>
              </button>

              {activeSlide.imageUrl && (
                <button
                  type="button"
                  onClick={() =>
                    updateSlideAt(safeSlideIdx, { imageUrl: "" })
                  }
                  title="Clear image URL"
                  className="inline-flex items-center justify-center gap-1 h-10 px-3 rounded-xl border border-[#E2E8F0] hover:bg-slate-50 text-xs font-semibold text-slate-600 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
              )}
            </div>
          </div>
          {!activeSlide.imageUrl.trim() && slidesDraft.length > 1 && (
            <p className="text-[11px] font-medium text-amber-700">
              Add an image URL for Slide {safeSlideIdx + 1} so it appears on the storefront carousel.
            </p>
          )}
        </div>

        {/* Toggle Switches */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            role="switch"
            aria-checked={showText}
            data-testid="toggle-hero-show-text"
            onClick={() =>
              updateSlideAt(safeSlideIdx, { showText: !showText })
            }
            className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#009B9E] transition cursor-pointer text-left"
          >
            <div>
              <p className="text-xs font-bold text-[#132238]">
                Show Banner Text
              </p>
              <p className="text-[11px] text-slate-500">
                Off hides heading, subtitle, and scrim overlay
              </p>
            </div>
            <span
              className={`relative w-10 h-6 rounded-full shrink-0 transition-colors ${
                showText ? "bg-[#009B9E]" : "bg-slate-300"
              }`}
            >
              <span
                className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
                  showText ? "translate-x-4" : "translate-x-0"
                }`}
              />
            </span>
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={showButton}
            data-testid="toggle-hero-show-button"
            onClick={() =>
              updateSlideAt(safeSlideIdx, { showButton: !showButton })
            }
            className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#009B9E] transition cursor-pointer text-left"
          >
            <div>
              <p className="text-xs font-bold text-[#132238]">Show Button</p>
              <p className="text-[11px] text-slate-500">
                Off makes the entire banner image clickable
              </p>
            </div>
            <span
              className={`relative w-10 h-6 rounded-full shrink-0 transition-colors ${
                showButton ? "bg-[#009B9E]" : "bg-slate-300"
              }`}
            >
              <span
                className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
                  showButton ? "translate-x-4" : "translate-x-0"
                }`}
              />
            </span>
          </button>
        </div>

        {/* Heading & Subtitle (when text ON) */}
        {showText && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="hero-heading"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Heading
              </label>
              <input
                id="hero-heading"
                type="text"
                value={activeSlide.heading}
                onChange={(e) =>
                  updateSlideAt(safeSlideIdx, { heading: e.target.value })
                }
                placeholder="ZOODI Streetwear Collection"
                className="w-full h-10 px-3 rounded-xl border border-[#CBD5E1] text-sm text-[#132238] focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
              />
            </div>

            <div>
              <label
                htmlFor="hero-subtitle"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Subtitle
              </label>
              <input
                id="hero-subtitle"
                type="text"
                value={activeSlide.subtitle}
                onChange={(e) =>
                  updateSlideAt(safeSlideIdx, { subtitle: e.target.value })
                }
                placeholder="Flat 20% Off | Heavyweight Tees & Joggers"
                className="w-full h-10 px-3 rounded-xl border border-[#CBD5E1] text-sm text-[#132238] focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
              />
            </div>
          </div>
        )}

        {/* Button Text & Target Selector */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {showButton && (
            <div>
              <label
                htmlFor="hero-button-label"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Button Text
              </label>
              <input
                id="hero-button-label"
                type="text"
                value={activeSlide.buttonText}
                onChange={(e) =>
                  updateSlideAt(safeSlideIdx, { buttonText: e.target.value })
                }
                placeholder="Shop Now"
                className="w-full h-10 px-3 rounded-xl border border-[#CBD5E1] text-sm text-[#132238] focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="hero-target"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Target Category / Link
            </label>
            <select
              id="hero-target"
              value={selectTargetValue}
              onChange={(e) => {
                const nextVal = e.target.value;
                updateSlideAt(safeSlideIdx, { target: nextVal });
              }}
              className="w-full h-10 px-3 rounded-xl border border-[#CBD5E1] bg-white text-sm font-medium text-[#132238] focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
            >
              {HERO_BANNER_TARGET_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          {activeTargetIsCustom && (
            <div className="sm:col-span-2">
              <label
                htmlFor="hero-custom-url"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Custom URL / Path
              </label>
              <input
                id="hero-custom-url"
                type="text"
                value={customUrlDraft}
                onChange={(e) => {
                  const val = e.target.value;
                  updateSlideAt(safeSlideIdx, {
                    target: val.trim() ? val : "Custom URL",
                  });
                }}
                placeholder="https://example.com/offer or /collections"
                className="w-full h-10 px-3 rounded-xl border border-[#CBD5E1] text-sm text-[#132238] focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
              />
            </div>
          )}
        </div>

        {/* Auto-Slide Settings Row */}
        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <button
            type="button"
            role="switch"
            aria-checked={sliderDraft.autoPlay}
            data-testid="toggle-hero-autoplay"
            onClick={() =>
              setSliderDraft((prev) => ({
                ...prev,
                autoPlay: !prev.autoPlay,
              }))
            }
            className="flex items-center gap-3 cursor-pointer text-left"
          >
            <span
              className={`relative w-10 h-6 rounded-full shrink-0 transition-colors ${
                sliderDraft.autoPlay ? "bg-[#009B9E]" : "bg-slate-300"
              }`}
            >
              <span
                className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
                  sliderDraft.autoPlay ? "translate-x-4" : "translate-x-0"
                }`}
              />
            </span>
            <div>
              <p className="text-xs font-bold text-[#132238]">
                Auto-Slide Carousel
              </p>
              <p className="text-[11px] text-slate-500">
                Pauses on hover, touch, or when tab is hidden
              </p>
            </div>
          </button>

          <div className="flex items-center gap-2">
            <label
              htmlFor="hero-interval-select"
              className="text-xs font-semibold text-slate-600 shrink-0"
            >
              Interval
            </label>
            <select
              id="hero-interval-select"
              data-testid="hero-interval-select"
              value={sliderDraft.intervalSec}
              onChange={(e) =>
                setSliderDraft((prev) => ({
                  ...prev,
                  intervalSec: Number(e.target.value) || 4,
                }))
              }
              className="h-9 px-3 rounded-lg border border-[#CBD5E1] bg-white text-xs font-bold text-[#132238] focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
            >
              {HERO_INTERVAL_OPTIONS.map((sec) => (
                <option key={sec} value={sec}>
                  {sec}s
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="button"
          data-testid="save-banner-settings"
          disabled={savingBanner || heroUploading}
          onClick={() => void handleSaveBanner()}
          className="w-full sm:w-auto h-11 px-6 rounded-xl bg-[#132238] hover:bg-[#1C3150] disabled:opacity-60 text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition"
        >
          {savingBanner ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          <span>
            {savingBanner ? "Saving Banner..." : "Save Banner Settings"}
          </span>
        </button>
      </div>

      {/* SECTION 2: Category Circle Images Manager */}
      <div
        data-testid="admin-category-images"
        className="bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-6 space-y-5"
      >
        <div className="flex items-start justify-between flex-wrap gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[#132238]">
              Category Circle Images
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Upload photos or paste URLs for the circular category strip on the homepage.
            </p>
          </div>
          {categoriesStatus.state === "saved" && (
            <span
              data-testid="categories-save-status"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#E6F6F6] text-[#007F82] text-xs font-semibold"
            >
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{categoriesStatus.message}</span>
            </span>
          )}
          {categoriesStatus.state === "error" && (
            <span
              data-testid="categories-save-status"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-50 text-[#E11D5A] text-xs font-semibold"
            >
              <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{categoriesStatus.message}</span>
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {CATEGORIES.map((category) => {
            const key = CATEGORY_IMAGE_KEY_MAP[category];
            const Icon = CATEGORY_ICONS[category] ?? LayoutGrid;
            const currentUrl = draft[key] ?? "";
            const hasValidImg = isSafeHttpOrRelativeUrl(currentUrl);
            const uploadingThis = catUploadingKey === key;

            return (
              <div
                key={category}
                className="flex items-center gap-3.5 p-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]"
              >
                <div className="w-16 h-16 rounded-full overflow-hidden border border-[#E2E8F0] bg-white flex items-center justify-center shrink-0">
                  {hasValidImg ? (
                    <img
                      src={currentUrl}
                      alt={category}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Icon
                      className="w-6 h-6 text-slate-400"
                      aria-hidden="true"
                    />
                  )}
                </div>

                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#132238]">
                      {category}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <input
                        ref={(el) => {
                          catFileRefs.current[category] = el;
                        }}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) =>
                          void handleCategoryFileUpload(category, e.target.files)
                        }
                      />
                      <button
                        type="button"
                        disabled={uploadingThis}
                        onClick={() => catFileRefs.current[category]?.click()}
                        className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg bg-[#009B9E] hover:bg-[#007F82] disabled:opacity-60 text-white text-[11px] font-semibold cursor-pointer"
                      >
                        {uploadingThis ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <CloudUpload className="w-3 h-3" />
                        )}
                        <span>Upload</span>
                      </button>
                      {currentUrl && (
                        <button
                          type="button"
                          onClick={() => updateField(key, "")}
                          aria-label={`Clear ${category} image`}
                          className="w-7 h-7 rounded-lg border border-[#E2E8F0] bg-white hover:bg-rose-50 hover:text-[#E11D5A] text-slate-500 flex items-center justify-center cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <input
                    type="url"
                    aria-label={`${category} image URL`}
                    value={currentUrl}
                    onChange={(e) => updateField(key, e.target.value)}
                    placeholder="Paste image URL or upload"
                    className="w-full h-9 px-2.5 rounded-lg border border-[#CBD5E1] bg-white text-xs text-[#132238] focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
                  />
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          data-testid="save-category-images"
          disabled={savingCategories || Boolean(catUploadingKey)}
          onClick={() => void handleSaveCategories()}
          className="w-full sm:w-auto h-11 px-6 rounded-xl bg-[#132238] hover:bg-[#1C3150] disabled:opacity-60 text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition"
        >
          {savingCategories ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          <span>
            {savingCategories ? "Saving Images..." : "Save Category Images"}
          </span>
        </button>
      </div>

      {/* SECTION 3: Category Hierarchy Manager */}
      <div
        data-testid="admin-category-hierarchy"
        className="bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-6 space-y-6"
      >
        <div className="flex items-start justify-between flex-wrap gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[#132238]">
              Category Hierarchy
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Choose which categories use 3-level drill-down navigation and manage sections and item styles synced with Google Sheets.
            </p>
          </div>
          {hierarchyStatus.state === "saved" && (
            <span
              data-testid="hierarchy-save-status"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#E6F6F6] text-[#007F82] text-xs font-semibold"
            >
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{hierarchyStatus.message}</span>
            </span>
          )}
          {hierarchyStatus.state === "error" && (
            <span
              data-testid="hierarchy-save-status"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-50 text-[#E11D5A] text-xs font-semibold"
            >
              <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{hierarchyStatus.message}</span>
            </span>
          )}
        </div>

        {/* 3A: 3-Level Categories Toggle List */}
        <div className="space-y-2.5">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              3-Level Categories
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Checked categories use Section &rarr; Sub-Category drill-down. Unchecked categories (like Perfume) stay flat.
            </p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {mainCategories.map((category) => {
              const checked = threeLevelDraft.some(
                (c) => c.trim().toLowerCase() === category.toLowerCase()
              );
              return (
                <label
                  key={category}
                  data-testid={`toggle-3level-${category.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl border text-xs font-bold cursor-pointer transition ${
                    checked
                      ? "bg-[#E6F6F6] border-[#009B9E] text-[#007F82]"
                      : "bg-[#F8FAFC] border-[#E2E8F0] text-slate-600 hover:border-[#CBD5E1]"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => handleToggleThreeLevelCategory(category)}
                    className="w-4 h-4 accent-[#009B9E] rounded cursor-pointer"
                  />
                  <span>{category}</span>
                </label>
              );
            })}
          </div>
        </div>

        {/* 3B: Level 2 Fashion Sections Editor */}
        <div className="space-y-3 pt-4 border-t border-[#E2E8F0]">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Level 2: Fashion Sections
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Controls the section pills shown inside Fashion (e.g., Men, Women, Kids, Unisex).
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAddSection();
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              aria-label="New Fashion section"
              data-testid="new-section-input"
              value={newSectionName}
              onChange={(e) => {
                setNewSectionName(e.target.value);
                if (sectionError) setSectionError("");
              }}
              placeholder="e.g., Men, Women, Kids, Unisex"
              className="flex-1 min-w-0 h-10 px-3 rounded-xl border border-[#CBD5E1] text-sm text-[#132238] focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
            />
            <button
              type="submit"
              data-testid="add-section-button"
              className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl bg-[#009B9E] hover:bg-[#007F82] text-white text-xs sm:text-sm font-semibold shrink-0 cursor-pointer transition"
            >
              <Plus className="w-4 h-4" />
              <span>Add</span>
            </button>
          </form>

          {sectionError && (
            <p
              role="alert"
              data-testid="section-error"
              className="text-xs font-semibold text-[#E11D5A] bg-rose-50 border border-rose-200 rounded-xl px-3 py-2"
            >
              {sectionError}
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            {sectionsDraft.map((item, idx) => {
              if (editingSectionIdx === idx) {
                return (
                  <div
                    key={`sec-edit-${idx}`}
                    className="inline-flex items-center gap-1 p-1 rounded-xl border border-[#009B9E] bg-[#F2FAFA]"
                  >
                    <input
                      type="text"
                      aria-label={`Rename section ${item}`}
                      autoFocus
                      value={editingSectionValue}
                      onChange={(e) => {
                        setEditingSectionValue(e.target.value);
                        if (sectionError) setSectionError("");
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleConfirmRenameSection(idx);
                        } else if (e.key === "Escape") {
                          setEditingSectionIdx(null);
                          setSectionError("");
                        }
                      }}
                      className="w-28 sm:w-36 h-7 px-2 rounded-lg border border-[#CBD5E1] bg-white text-xs font-semibold text-[#132238] focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
                    />
                    <button
                      type="button"
                      onClick={() => handleConfirmRenameSection(idx)}
                      aria-label="Confirm section rename"
                      className="w-7 h-7 rounded-lg bg-[#009B9E] text-white flex items-center justify-center hover:bg-[#007F82] cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingSectionIdx(null);
                        setSectionError("");
                      }}
                      aria-label="Cancel section rename"
                      className="w-7 h-7 rounded-lg bg-white border border-[#E2E8F0] text-slate-500 flex items-center justify-center hover:bg-slate-100 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              }

              return (
                <div
                  key={`sec-${item}-${idx}`}
                  data-testid={`admin-section-chip-${item.toLowerCase().replace(/\s+/g, "-")}`}
                  className="inline-flex items-center gap-1.5 h-9 pl-3 pr-1.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-xs font-semibold text-[#132238]"
                >
                  <span>{item}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingSectionIdx(idx);
                      setEditingSectionValue(item);
                      setSectionError("");
                    }}
                    aria-label={`Rename section ${item}`}
                    className="w-6 h-6 rounded-lg text-slate-500 hover:bg-white hover:text-[#009B9E] flex items-center justify-center transition cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteSection(idx)}
                    aria-label={`Delete section ${item}`}
                    className="w-6 h-6 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-[#E11D5A] flex items-center justify-center transition cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* 3C: Tabbed Level 3 Sub-Category Editor (Men / Women / Kids) */}
        <div className="space-y-3 pt-4 border-t border-[#E2E8F0]">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Level 3: Sub-Categories by Section
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Unisex automatically combines Men, Women, and legacy fashion items when saved.
              </p>
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Select section for sub-categories"
            className="flex items-center gap-2"
          >
            {(
              [
                { id: "men", label: "Men", count: menSubCats.length },
                { id: "women", label: "Women", count: womenSubCats.length },
                { id: "kids", label: "Kids", count: kidsSubCats.length },
              ] as const
            ).map((tab) => {
              const active = activeSubCatTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`hierarchy-tab-${tab.id}`}
                  onClick={() => handleSwitchSubCatTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border text-xs font-bold transition cursor-pointer ${
                    active
                      ? "bg-[#132238] border-[#132238] text-white"
                      : "bg-[#F8FAFC] border-[#E2E8F0] text-slate-600 hover:border-[#009B9E]"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold tabular-nums leading-none ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-white text-slate-500"
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Add new sub-category for active tab */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAddSubCat();
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              aria-label={`New ${activeSubCatTab} sub-category`}
              data-testid="new-subcategory-input"
              value={newSubCatName}
              onChange={(e) => {
                setNewSubCatName(e.target.value);
                if (subCatError) setSubCatError("");
              }}
              placeholder={
                activeSubCatTab === "men"
                  ? "e.g., Shirt, T-Shirt, Track Pant, Kurta"
                  : activeSubCatTab === "women"
                    ? "e.g., Maxi, Kurti, Saree, Top"
                    : "e.g., Romper, Kids Tee, Shorts"
              }
              className="flex-1 min-w-0 h-10 px-3 rounded-xl border border-[#CBD5E1] text-sm text-[#132238] focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
            />
            <button
              type="submit"
              data-testid="add-subcategory-button"
              className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl bg-[#009B9E] hover:bg-[#007F82] text-white text-xs sm:text-sm font-semibold shrink-0 cursor-pointer transition"
            >
              <Plus className="w-4 h-4" />
              <span>Add</span>
            </button>
          </form>

          {subCatError && (
            <p
              role="alert"
              data-testid="subcategory-error"
              className="text-xs font-semibold text-[#E11D5A] bg-rose-50 border border-rose-200 rounded-xl px-3 py-2"
            >
              {subCatError}
            </p>
          )}

          {activeSubCatDraft.length === 0 ? (
            <p className="text-xs text-slate-500 bg-[#F8FAFC] border border-dashed border-[#CBD5E1] rounded-xl px-4 py-6 text-center">
              No {activeSubCatTab} sub-categories yet. Add items above and click Save Category Settings.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {activeSubCatDraft.map((item, idx) => {
                if (editingSubCatIdx === idx) {
                  return (
                    <div
                      key={`edit-${idx}`}
                      className="inline-flex items-center gap-1 p-1 rounded-xl border border-[#009B9E] bg-[#F2FAFA]"
                    >
                      <input
                        type="text"
                        aria-label={`Rename ${item}`}
                        data-testid="rename-subcategory-input"
                        autoFocus
                        value={editingSubCatValue}
                        onChange={(e) => {
                          setEditingSubCatValue(e.target.value);
                          if (subCatError) setSubCatError("");
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleConfirmRenameSubCat(idx);
                          } else if (e.key === "Escape") {
                            setEditingSubCatIdx(null);
                            setSubCatError("");
                          }
                        }}
                        className="w-32 sm:w-40 h-7 px-2 rounded-lg border border-[#CBD5E1] bg-white text-xs font-semibold text-[#132238] focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
                      />
                      <button
                        type="button"
                        onClick={() => handleConfirmRenameSubCat(idx)}
                        aria-label="Confirm rename"
                        className="w-7 h-7 rounded-lg bg-[#009B9E] text-white flex items-center justify-center hover:bg-[#007F82] cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSubCatIdx(null);
                          setSubCatError("");
                        }}
                        aria-label="Cancel rename"
                        className="w-7 h-7 rounded-lg bg-white border border-[#E2E8F0] text-slate-500 flex items-center justify-center hover:bg-slate-100 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                }

                return (
                  <div
                    key={`${activeSubCatTab}-${item}-${idx}`}
                    data-testid={`admin-subcat-chip-${item.toLowerCase().replace(/\s+/g, "-")}`}
                    className="inline-flex items-center gap-1.5 h-9 pl-3 pr-1.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-xs font-semibold text-[#132238]"
                  >
                    <span>{item}</span>
                    <button
                      type="button"
                      onClick={() => handleStartRenameSubCat(idx, item)}
                      aria-label={`Rename ${item}`}
                      className="w-6 h-6 rounded-lg text-slate-500 hover:bg-white hover:text-[#009B9E] flex items-center justify-center transition cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSubCat(idx)}
                      aria-label={`Delete ${item}`}
                      className="w-6 h-6 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-[#E11D5A] flex items-center justify-center transition cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center flex-wrap gap-3 pt-2 border-t border-[#F1F5F9]">
          <button
            type="button"
            data-testid="save-category-settings"
            disabled={savingHierarchy}
            onClick={() => void handleSaveCategorySettings()}
            className="w-full sm:w-auto h-11 px-6 rounded-xl bg-[#132238] hover:bg-[#1C3150] disabled:opacity-60 text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition"
          >
            {savingHierarchy ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            <span>
              {savingHierarchy
                ? "Saving Category Settings..."
                : "Save Category Settings"}
            </span>
          </button>
          <span className="text-[11px] text-slate-500 tabular-nums">
            {menSubCats.length} Men &middot; {womenSubCats.length} Women &middot;{" "}
            {kidsSubCats.length} Kids
          </span>
        </div>
      </div>

      {/* SECTION 4: Delivery & Payment + Support & Policies */}
      <div
        data-testid="admin-store-settings"
        className="bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-6 space-y-6"
      >
        <div className="flex items-start justify-between flex-wrap gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[#132238]">
              Delivery, Payment & Store Policies
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Synced live with Checkout, Policy Modals, and WhatsApp order links.
            </p>
          </div>
          {storeSettingsStatus.state === "saved" && (
            <span
              data-testid="store-settings-save-status"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#E6F6F6] text-[#007F82] text-xs font-semibold"
            >
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{storeSettingsStatus.message}</span>
            </span>
          )}
          {storeSettingsStatus.state === "error" && (
            <span
              data-testid="store-settings-save-status"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-50 text-[#E11D5A] text-xs font-semibold"
            >
              <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{storeSettingsStatus.message}</span>
            </span>
          )}
        </div>

        {/* Delivery & Payment Grid */}
        <div className="space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Delivery & Payment
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label
                htmlFor="setting-delivery-charge"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Delivery Charge (INR)
              </label>
              <input
                id="setting-delivery-charge"
                type="number"
                min="0"
                value={draft.delivery_charge_inr}
                onChange={(e) =>
                  updateField("delivery_charge_inr", e.target.value)
                }
                placeholder="60"
                className="w-full h-10 px-3 rounded-xl border border-[#CBD5E1] text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
              />
            </div>

            <div>
              <label
                htmlFor="setting-free-delivery"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Free Delivery Above (INR)
              </label>
              <input
                id="setting-free-delivery"
                type="number"
                min="0"
                value={draft.free_delivery_above_inr}
                onChange={(e) =>
                  updateField("free_delivery_above_inr", e.target.value)
                }
                placeholder="999 (0 disables)"
                className="w-full h-10 px-3 rounded-xl border border-[#CBD5E1] text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
              />
            </div>

            <div>
              <label
                htmlFor="setting-delivery-eta"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Estimated Delivery Text
              </label>
              <input
                id="setting-delivery-eta"
                type="text"
                value={draft.delivery_eta_text}
                onChange={(e) =>
                  updateField("delivery_eta_text", e.target.value)
                }
                placeholder="3-5 business days"
                className="w-full h-10 px-3 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              role="switch"
              aria-checked={codEnabled}
              onClick={() =>
                updateField("cod_enabled", codEnabled ? "false" : "true")
              }
              className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#009B9E] transition cursor-pointer text-left"
            >
              <div>
                <p className="text-xs font-bold text-[#132238]">
                  Cash on Delivery (COD)
                </p>
                <p className="text-[11px] text-slate-500">
                  Show COD option at checkout
                </p>
              </div>
              <span
                className={`relative w-10 h-6 rounded-full shrink-0 transition-colors ${
                  codEnabled ? "bg-[#009B9E]" : "bg-slate-300"
                }`}
              >
                <span
                  className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
                    codEnabled ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </span>
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={upiEnabled}
              onClick={() =>
                updateField("upi_enabled", upiEnabled ? "false" : "true")
              }
              className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#009B9E] transition cursor-pointer text-left"
            >
              <div>
                <p className="text-xs font-bold text-[#132238]">
                  UPI (GPay / PhonePe / Paytm)
                </p>
                <p className="text-[11px] text-slate-500">
                  Requires a non-empty UPI ID below
                </p>
              </div>
              <span
                className={`relative w-10 h-6 rounded-full shrink-0 transition-colors ${
                  upiEnabled ? "bg-[#009B9E]" : "bg-slate-300"
                }`}
              >
                <span
                  className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
                    upiEnabled ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </span>
            </button>
          </div>

          <div>
            <label
              htmlFor="setting-upi-id"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Store UPI ID
            </label>
            <input
              id="setting-upi-id"
              type="text"
              value={draft.upi_id}
              onChange={(e) => updateField("upi_id", e.target.value)}
              placeholder="e.g., zoodicollection@okaxis"
              className="w-full h-10 px-3 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
            />
          </div>
        </div>

        {/* Support & Policies Grid */}
        <div className="space-y-3 pt-4 border-t border-[#E2E8F0]">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Support & Policies
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="setting-support-wa"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                WhatsApp Number (Direct Messages)
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="setting-support-wa"
                  data-testid="admin-whatsapp-number-input"
                  type="tel"
                  value={draft.support_whatsapp || DEFAULT_WHATSAPP_NUMBER}
                  onChange={(e) =>
                    updateField("support_whatsapp", e.target.value)
                  }
                  placeholder="8943182858 or 918943182858"
                  className="flex-1 min-w-0 h-10 px-3 rounded-xl border border-[#CBD5E1] text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
                />
                <a
                  data-testid="admin-whatsapp-test-chat"
                  href={buildWhatsAppUrl(
                    draft.support_whatsapp || DEFAULT_WHATSAPP_NUMBER,
                    "Hi! Testing ZOODI Collection direct WhatsApp chat."
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 h-10 px-3 rounded-xl border border-[#009B9E]/40 bg-[#E6F6F6] hover:bg-[#d5f0f0] text-[#007F82] text-xs font-bold whitespace-nowrap transition shrink-0"
                >
                  <span>Test Chat</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                10-digit Indian mobile (auto-adds 91) or 11–15 digits with country code. Spaces, +, dashes, and brackets are stripped automatically.
              </p>
            </div>

            <div>
              <label
                htmlFor="setting-support-email"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Support Email
              </label>
              <input
                id="setting-support-email"
                type="email"
                value={draft.support_email}
                onChange={(e) => updateField("support_email", e.target.value)}
                placeholder="support@zoodicollection.com"
                className="w-full h-10 px-3 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
              />
            </div>

            <div>
              <label
                htmlFor="setting-return-days"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Return / Exchange Window (days)
              </label>
              <input
                id="setting-return-days"
                type="number"
                min="0"
                value={draft.return_policy_days}
                onChange={(e) =>
                  updateField("return_policy_days", e.target.value)
                }
                placeholder="7"
                className="w-full h-10 px-3 rounded-xl border border-[#CBD5E1] text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
              />
            </div>

            <div>
              <label
                htmlFor="setting-store-location"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Store Location
              </label>
              <input
                id="setting-store-location"
                type="text"
                value={draft.store_location}
                onChange={(e) => updateField("store_location", e.target.value)}
                placeholder="Mannarkkad, Kerala"
                className="w-full h-10 px-3 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
              />
            </div>
          </div>
        </div>

        <button
          type="button"
          data-testid="save-store-settings"
          disabled={savingStoreSettings}
          onClick={() => void handleSaveStoreSettings()}
          className="w-full sm:w-auto h-11 px-6 rounded-xl bg-[#132238] hover:bg-[#1C3150] disabled:opacity-60 text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition"
        >
          {savingStoreSettings ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          <span>
            {savingStoreSettings
              ? "Saving Store Settings..."
              : "Save Store Settings"}
          </span>
        </button>
      </div>

      {/* SECTION 5: Admin Access Lock (Password / PIN) */}
      <AdminLockSettingsCard
        lockMeta={lockMeta}
        lockMetaLoading={lockMetaLoading}
        onRefreshLockMeta={onRefreshLockMeta}
        onLockUpdated={onLockUpdated}
        onNotify={onNotify}
      />
    </div>
  );
}
