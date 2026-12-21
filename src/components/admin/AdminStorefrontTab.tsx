import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  CloudUpload,
  Footprints,
  Headphones,
  Home,
  LayoutGrid,
  Loader2,
  RotateCcw,
  Save,
  Shirt,
  Sparkles,
  Watch,
  X,
} from "lucide-react";
import { CATEGORIES } from "../../config";
import { uploadImageToCloudinary } from "../../services/api";
import type { StorefrontSettings } from "../../types";
import {
  CATEGORY_IMAGE_KEY_MAP,
  HERO_TARGET_OPTIONS,
  isSafeHttpOrRelativeUrl,
  isSettingTrue,
} from "../../utils/settingsUtils";
import { HeroBanner } from "../HeroBanner";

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
  onSaveSettings: (
    updates: Partial<StorefrontSettings>
  ) => Promise<void>;
  onNotify: (type: "success" | "error" | "info", text: string) => void;
}

export function AdminStorefrontTab({
  settings,
  onSaveSettings,
  onNotify,
}: AdminStorefrontTabProps) {
  const [draft, setDraft] = useState<StorefrontSettings>(settings);
  const [heroUploading, setHeroUploading] = useState(false);
  const [heroUploadPct, setHeroUploadPct] = useState(0);
  const [catUploadingKey, setCatUploadingKey] = useState<string | null>(null);
  const [savingBanner, setSavingBanner] = useState(false);
  const [savingCategories, setSavingCategories] = useState(false);
  const [bannerStatus, setBannerStatus] = useState<SaveIndicator>({
    state: "idle",
    message: "",
  });
  const [categoriesStatus, setCategoriesStatus] = useState<SaveIndicator>({
    state: "idle",
    message: "",
  });

  const heroFileRef = useRef<HTMLInputElement | null>(null);
  const catFileRefs = useRef<Record<string, HTMLInputElement | null>>({});

  // Sync draft when fresh settings finish loading from Sheet
  useEffect(() => {
    setDraft(settings);
  }, [settings]);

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

    setHeroUploading(true);
    setHeroUploadPct(0);
    try {
      const url = await uploadImageToCloudinary(file, setHeroUploadPct);
      updateField("hero_image_url", url);
      onNotify("success", "Banner image uploaded to Cloudinary — remember to save.");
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
    setSavingBanner(true);
    setBannerStatus({ state: "idle", message: "" });
    try {
      await onSaveSettings({
        hero_image_url: draft.hero_image_url.trim(),
        hero_show_text: draft.hero_show_text,
        hero_heading: draft.hero_heading,
        hero_subtitle: draft.hero_subtitle,
        hero_show_button: draft.hero_show_button,
        hero_button_label: draft.hero_button_label,
        hero_target: draft.hero_target,
        hero_custom_url: draft.hero_custom_url.trim(),
      });
      setBannerStatus({
        state: "saved",
        message: "Saved to Google Sheets",
      });
      onNotify("success", "Hero banner settings saved");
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

  const showText = isSettingTrue(draft.hero_show_text);
  const showButton = isSettingTrue(draft.hero_show_button);

  return (
    <div className="space-y-6">
      {/* SECTION 1: Hero Banner Manager */}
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
              Customize the main homepage banner image, overlay text, button, and click target.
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

        {/* Live Preview */}
        <div className="space-y-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Live Preview
          </span>
          <HeroBanner
            settings={draft}
            onTargetAction={() => {}}
            previewMode
          />
        </div>

        {/* Banner Image Upload / URL */}
        <div className="space-y-2">
          <label
            htmlFor="hero-image-url"
            className="block text-xs font-semibold text-slate-700"
          >
            Banner Image URL
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              id="hero-image-url"
              type="url"
              value={draft.hero_image_url}
              onChange={(e) => updateField("hero_image_url", e.target.value)}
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

              {draft.hero_image_url && (
                <button
                  type="button"
                  onClick={() => updateField("hero_image_url", "")}
                  title="Reset to default campaign photo"
                  className="inline-flex items-center justify-center gap-1 h-10 px-3 rounded-xl border border-[#E2E8F0] hover:bg-slate-50 text-xs font-semibold text-slate-600 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Toggle Switches */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            role="switch"
            aria-checked={showText}
            data-testid="toggle-hero-show-text"
            onClick={() =>
              updateField("hero_show_text", showText ? "false" : "true")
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
              updateField("hero_show_button", showButton ? "false" : "true")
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
                value={draft.hero_heading}
                onChange={(e) => updateField("hero_heading", e.target.value)}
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
                value={draft.hero_subtitle}
                onChange={(e) => updateField("hero_subtitle", e.target.value)}
                placeholder="Flat 20% Off | Heavyweight Tees & Joggers"
                className="w-full h-10 px-3 rounded-xl border border-[#CBD5E1] text-sm text-[#132238] focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
              />
            </div>
          </div>
        )}

        {/* Button Label & Target Selector */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {showButton && (
            <div>
              <label
                htmlFor="hero-button-label"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Button Label
              </label>
              <input
                id="hero-button-label"
                type="text"
                value={draft.hero_button_label}
                onChange={(e) =>
                  updateField("hero_button_label", e.target.value)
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
              value={draft.hero_target}
              onChange={(e) => updateField("hero_target", e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-[#CBD5E1] bg-white text-sm font-medium text-[#132238] focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
            >
              {HERO_TARGET_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          {draft.hero_target === "Custom URL" && (
            <div className="sm:col-span-2">
              <label
                htmlFor="hero-custom-url"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Custom URL
              </label>
              <input
                id="hero-custom-url"
                type="url"
                value={draft.hero_custom_url}
                onChange={(e) => updateField("hero_custom_url", e.target.value)}
                placeholder="https://..."
                className="w-full h-10 px-3 rounded-xl border border-[#CBD5E1] text-sm text-[#132238] focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
              />
            </div>
          )}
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
    </div>
  );
}
