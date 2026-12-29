import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  CloudUpload,
  Eye,
  EyeOff,
  Loader2,
  Pencil,
  Save,
  Search,
  Star,
  Tag,
  X,
} from "lucide-react";
import {
  fetchProductById,
  toggleProductPublish,
  updateProductDetails,
  updateProductFashionTaxonomy,
  updateProductTags,
  uploadImageToCloudinary,
} from "../../services/api";
import type { Product, PublishStatus, StorefrontSettings } from "../../types";
import {
  moveImageToCover,
  PRODUCT_STATUS_OPTIONS,
  splitEditableFields,
} from "../../utils/adminUtils";
import {
  formatINR,
  formatTagsCsv,
  hasProductTag,
  HOMEPAGE_SECTION_TAGS,
  toggleProductTag,
  type HomepageSectionTag,
} from "../../utils/productUtils";
import {
  formatColorListCsv,
  getColorImageUrls,
  isColorOutOfStock,
  isValidHexColor,
  PRESET_COLOR_NAMES,
  resolveColorSwatch,
  serializeColorImages,
  upsertColorPaletteEntry,
} from "../../utils/colorUtils";
import { dedupeSafeUrls, parseColorImageUrlList } from "../../utils/colorImages";
import {
  getFashionSections,
  getSubCategoriesForSection,
} from "../../utils/settingsUtils";
import { ProductVisual } from "../ProductVisual";

type PublishFilter = "all" | "published" | "draft";

const TAG_ACTIVE_STYLES: Record<HomepageSectionTag, string> = {
  Trending: "bg-[#F96B3A] border-[#F96B3A] text-white",
  "Best Selling": "bg-[#D97706] border-[#D97706] text-white",
  "New Arrivals": "bg-[#009B9E] border-[#009B9E] text-white",
  Featured: "bg-[#132238] border-[#132238] text-white",
};

const COLOR_EDITOR_CATEGORIES = new Set([
  "fashion",
  "footwear",
  "accessories",
  "home & living",
]);

interface AdminProductEditorTabProps {
  catalogProducts: Product[];
  settings: StorefrontSettings;
  requestedProductId: string | null;
  onClearRequestedProduct: () => void;
  onSaved: (options?: { silent?: boolean }) => Promise<void>;
  onSaveSettings?: (updates: Partial<StorefrontSettings>) => Promise<void>;
  onPatchProductLocal: (productId: string, patch: Partial<Product>) => void;
  onNotify: (type: "success" | "error" | "info", text: string) => void;
}

function isFashionCategory(category: string): boolean {
  return category.trim().toLowerCase() === "fashion";
}

function supportsVisualColors(product: Product): boolean {
  return (
    COLOR_EDITOR_CATEGORIES.has(product.category.trim().toLowerCase()) ||
    product.colors.length > 0 ||
    Object.keys(product.colorImages).length > 0
  );
}

export function AdminProductEditorTab({
  catalogProducts,
  settings,
  requestedProductId,
  onClearRequestedProduct,
  onSaved,
  onSaveSettings,
  onPatchProductLocal,
  onNotify,
}: AdminProductEditorTabProps) {
  const [productIdInput, setProductIdInput] = useState("ZD-FSH-001");
  const [publishFilter, setPublishFilter] = useState<PublishFilter>("all");
  const [fetching, setFetching] = useState(false);
  const [fetchError, setFetchError] = useState("");
  const [product, setProduct] = useState<Product | null>(null);
  const [publishStatus, setPublishStatus] = useState<PublishStatus>("Draft");
  const [editorTags, setEditorTags] = useState<string[]>([]);
  const [editorFashionSection, setEditorFashionSection] = useState("");
  const [editorSubCategory, setEditorSubCategory] = useState("");
  const [editorColors, setEditorColors] = useState<string[]>([]);
  const [editorColorImages, setEditorColorImages] = useState<
    Record<string, string[]>
  >({});
  const [editorOutOfStockColors, setEditorOutOfStockColors] = useState<string[]>([]);
  const [customColorName, setCustomColorName] = useState("");
  const [customColorHex, setCustomColorHex] = useState("#0D9488");
  const [colorUploadProgress, setColorUploadProgress] = useState<
    Record<string, { current: number; total: number } | null>
  >({});
  const [colorUrlDrafts, setColorUrlDrafts] = useState<Record<string, string>>({});
  const colorFileRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [savingTagsById, setSavingTagsById] = useState<Record<string, boolean>>(
    {}
  );
  const [savingTaxonomyById, setSavingTaxonomyById] = useState<
    Record<string, boolean>
  >({});

  const fashionSectionsList = useMemo(
    () => getFashionSections(settings),
    [settings]
  );

  const getSectionOptions = useCallback(
    (currentValue: string): string[] => {
      const clean = currentValue.trim();
      if (!clean) return fashionSectionsList;
      const exists = fashionSectionsList.some(
        (item) => item.trim().toLowerCase() === clean.toLowerCase()
      );
      return exists ? fashionSectionsList : [clean, ...fashionSectionsList];
    },
    [fashionSectionsList]
  );

  const getSubCategoryOptions = useCallback(
    (sectionValue: string, currentSubValue: string): string[] => {
      const baseList = getSubCategoriesForSection(settings, sectionValue);
      const clean = currentSubValue.trim();
      if (!clean) return baseList;
      const exists = baseList.some(
        (item) => item.trim().toLowerCase() === clean.toLowerCase()
      );
      return exists ? baseList : [clean, ...baseList];
    },
    [settings]
  );

  const [basicFields, setBasicFields] = useState<Record<string, string>>({});
  const [specFields, setSpecFields] = useState<
    Array<{ key: string; value: string }>
  >([]);
  const [imageUrls, setImageUrls] = useState<string[]>([]);

  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [dragActive, setDragActive] = useState(false);
  const [saving, setSaving] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const publishedCount = useMemo(
    () => catalogProducts.filter((p) => p.isPublished).length,
    [catalogProducts]
  );
  const draftCount = catalogProducts.length - publishedCount;
  const visibleCatalog = useMemo(() => {
    if (publishFilter === "published") {
      return catalogProducts.filter((p) => p.isPublished);
    }
    if (publishFilter === "draft") {
      return catalogProducts.filter((p) => !p.isPublished);
    }
    return catalogProducts;
  }, [catalogProducts, publishFilter]);

  const handleFetchProduct = useCallback(
    async (idOverride?: string) => {
      const targetId = (idOverride ?? productIdInput).trim();
      if (!targetId) {
        setFetchError("Enter a valid Product ID (e.g., ZD-FSH-001).");
        return;
      }

      setProductIdInput(targetId);
      setFetching(true);
      setFetchError("");

      try {
        const fetched = await fetchProductById(targetId);
        const split = splitEditableFields(fetched.raw);
        setProduct(fetched);
        setPublishStatus(fetched.publishStatus);
        setEditorTags(fetched.tags);
        setEditorFashionSection(fetched.fashionSection);
        setEditorSubCategory(fetched.subCategory);
        setEditorColors(fetched.colors);
        setEditorColorImages(fetched.colorImages);
        setColorUploadProgress({});
        setColorUrlDrafts({});
        setEditorOutOfStockColors(fetched.outOfStockColors);
        setBasicFields(split.basic);
        setSpecFields(split.specs);
        setImageUrls(fetched.images);
        onNotify("info", `Loaded ${fetched.id}`);
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : "Could not fetch product details.";
        setFetchError(msg);
        setProduct(null);
        setPublishStatus("Draft");
        setEditorTags([]);
        setEditorFashionSection("");
        setEditorSubCategory("");
        setEditorColors([]);
        setEditorColorImages({});
        setColorUploadProgress({});
        setColorUrlDrafts({});
        setEditorOutOfStockColors([]);
        setBasicFields({});
        setSpecFields([]);
        setImageUrls([]);
      } finally {
        setFetching(false);
      }
    },
    [productIdInput, onNotify]
  );

  const handleTogglePublish = useCallback(
    async (targetId: string, nextStatus: PublishStatus) => {
      const prevStatus: PublishStatus =
        nextStatus === "Published" ? "Draft" : "Published";
      setTogglingId(targetId);

      // Optimistically reflect publish change immediately
      onPatchProductLocal(targetId, {
        publishStatus: nextStatus,
        isPublished: nextStatus === "Published",
      });
      if (product?.id === targetId) {
        setPublishStatus(nextStatus);
        setProduct((prev) =>
          prev
            ? {
                ...prev,
                publishStatus: nextStatus,
                isPublished: nextStatus === "Published",
              }
            : prev
        );
      }

      try {
        await toggleProductPublish(targetId, nextStatus);
        onNotify(
          "success",
          nextStatus === "Published"
            ? `${targetId} is now Published on storefront`
            : `${targetId} moved back to Draft`
        );
        void onSaved({ silent: true });
      } catch (err) {
        // Roll back on failure
        onPatchProductLocal(targetId, {
          publishStatus: prevStatus,
          isPublished: prevStatus === "Published",
        });
        if (product?.id === targetId) {
          setPublishStatus(prevStatus);
          setProduct((prev) =>
            prev
              ? {
                  ...prev,
                  publishStatus: prevStatus,
                  isPublished: prevStatus === "Published",
                }
              : prev
          );
        }
        const msg =
          err instanceof Error
            ? err.message
            : "Could not update publish status.";
        onNotify("error", msg);
      } finally {
        setTogglingId(null);
      }
    },
    [product?.id, onPatchProductLocal, onNotify, onSaved]
  );

  const handleToggleTag = useCallback(
    async (
      targetId: string,
      currentTags: string[],
      tag: HomepageSectionTag
    ) => {
      const prevTags = [...currentTags];
      const nextTags = toggleProductTag(prevTags, tag);
      const added = nextTags.length > prevTags.length;

      setSavingTagsById((prev) => ({ ...prev, [targetId]: true }));

      // Optimistic local state update (row + active editor stay in sync)
      onPatchProductLocal(targetId, {
        tags: nextTags,
        raw: {
          ...(catalogProducts.find((p) => p.id === targetId)?.raw ?? {}),
          Tags: formatTagsCsv(nextTags),
        },
      });
      if (product?.id === targetId) {
        setEditorTags(nextTags);
        setProduct((prev) =>
          prev
            ? {
                ...prev,
                tags: nextTags,
                raw: { ...prev.raw, Tags: formatTagsCsv(nextTags) },
              }
            : prev
        );
      }

      try {
        // Always sends `Tags: ""` when all tags are unchecked so Sheets clears the cell
        await updateProductTags(targetId, nextTags);
        onNotify(
          "success",
          nextTags.length === 0
            ? `Cleared all homepage tags for ${targetId}`
            : added
              ? `Added "${tag}" to ${targetId}`
              : `Removed "${tag}" from ${targetId}`
        );
        void onSaved({ silent: true });
      } catch (err) {
        // Roll back local state if Sheet write failed
        onPatchProductLocal(targetId, {
          tags: prevTags,
          raw: {
            ...(catalogProducts.find((p) => p.id === targetId)?.raw ?? {}),
            Tags: formatTagsCsv(prevTags),
          },
        });
        if (product?.id === targetId) {
          setEditorTags(prevTags);
          setProduct((prev) =>
            prev
              ? {
                  ...prev,
                  tags: prevTags,
                  raw: { ...prev.raw, Tags: formatTagsCsv(prevTags) },
                }
              : prev
          );
        }
        const msg =
          err instanceof Error ? err.message : "Could not update tags.";
        onNotify("error", msg);
      } finally {
        setSavingTagsById((prev) => ({ ...prev, [targetId]: false }));
      }
    },
    [catalogProducts, product?.id, onPatchProductLocal, onNotify, onSaved]
  );

  const handleUpdateFashionTaxonomy = useCallback(
    async (
      targetId: string,
      prev: { fashionSection: string; subCategory: string },
      next: { fashionSection: string; subCategory: string }
    ) => {
      const cleanedNext = {
        fashionSection: next.fashionSection.trim(),
        subCategory: next.subCategory.trim(),
      };
      setSavingTaxonomyById((state) => ({ ...state, [targetId]: true }));

      onPatchProductLocal(targetId, {
        fashionSection: cleanedNext.fashionSection,
        subCategory: cleanedNext.subCategory,
        raw: {
          ...(catalogProducts.find((p) => p.id === targetId)?.raw ?? {}),
          "Fashion Section": cleanedNext.fashionSection,
          "Sub-Category": cleanedNext.subCategory,
        },
      });
      if (product?.id === targetId) {
        setEditorFashionSection(cleanedNext.fashionSection);
        setEditorSubCategory(cleanedNext.subCategory);
        setProduct((current) =>
          current
            ? {
                ...current,
                fashionSection: cleanedNext.fashionSection,
                subCategory: cleanedNext.subCategory,
                raw: {
                  ...current.raw,
                  "Fashion Section": cleanedNext.fashionSection,
                  "Sub-Category": cleanedNext.subCategory,
                },
              }
            : current
        );
      }

      try {
        await updateProductFashionTaxonomy(targetId, cleanedNext);
        const summary = [
          cleanedNext.fashionSection || "No Section",
          cleanedNext.subCategory || "No Sub-Category",
        ].join(" / ");
        onNotify("success", `Updated ${targetId} to ${summary}`);
        void onSaved({ silent: true });
      } catch (err) {
        onPatchProductLocal(targetId, {
          fashionSection: prev.fashionSection,
          subCategory: prev.subCategory,
          raw: {
            ...(catalogProducts.find((p) => p.id === targetId)?.raw ?? {}),
            "Fashion Section": prev.fashionSection,
            "Sub-Category": prev.subCategory,
          },
        });
        if (product?.id === targetId) {
          setEditorFashionSection(prev.fashionSection);
          setEditorSubCategory(prev.subCategory);
          setProduct((current) =>
            current
              ? {
                  ...current,
                  fashionSection: prev.fashionSection,
                  subCategory: prev.subCategory,
                  raw: {
                    ...current.raw,
                    "Fashion Section": prev.fashionSection,
                    "Sub-Category": prev.subCategory,
                  },
                }
              : current
          );
        }
        const msg =
          err instanceof Error
            ? err.message
            : "Could not update category details.";
        onNotify("error", msg);
      } finally {
        setSavingTaxonomyById((state) => ({ ...state, [targetId]: false }));
      }
    },
    [catalogProducts, product?.id, onPatchProductLocal, onNotify, onSaved]
  );

  useEffect(() => {
    if (requestedProductId) {
      void handleFetchProduct(requestedProductId);
      onClearRequestedProduct();
    }
  }, [requestedProductId, handleFetchProduct, onClearRequestedProduct]);

  const handleBasicChange = (key: string, value: string) => {
    setBasicFields((prev) => ({ ...prev, [key]: value }));
  };

  const handleSpecChange = (index: number, value: string) => {
    setSpecFields((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, value } : item))
    );
  };

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    if (!product) {
      onNotify("error", "Fetch a product first before uploading photos.");
      return;
    }

    const files = Array.from(fileList).filter((file) =>
      file.type.startsWith("image/")
    );
    if (files.length === 0) {
      onNotify("error", "Please select valid image files.");
      return;
    }

    setUploading(true);
    setUploadProgress(0);
    const uploadedUrls: string[] = [];

    try {
      for (let i = 0; i < files.length; i++) {
        const secureUrl = await uploadImageToCloudinary(files[i], (pct) => {
          const overall = Math.round(((i + pct / 100) / files.length) * 100);
          setUploadProgress(overall);
        });
        uploadedUrls.push(secureUrl);
      }

      setImageUrls((prev) => [...prev, ...uploadedUrls]);
      onNotify(
        "success",
        `Uploaded ${uploadedUrls.length} photo${uploadedUrls.length > 1 ? "s" : ""} to Cloudinary`
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Cloudinary upload failed.";
      onNotify("error", msg);
    } finally {
      setUploading(false);
      setUploadProgress(0);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleSaveAll = async () => {
    if (!product) {
      onNotify("error", "Fetch a product first before saving.");
      return;
    }

    const updates: Record<string, string | number> = {
      ...basicFields,
      Publish: publishStatus,
      // Always include Tags even when empty ("") so Google Sheets clears the cell
      Tags: formatTagsCsv(editorTags),
    };
    if (isFashionCategory(product.category)) {
      // Explicitly send "" when cleared so Google Sheets empties both cells
      updates["Fashion Section"] = editorFashionSection.trim();
      updates["Sub-Category"] = editorSubCategory.trim();
    }
    if (supportsVisualColors(product)) {
      // Always send "" when cleared so Google Sheets empties the cells cleanly
      updates["Color"] = formatColorListCsv(editorColors);
      updates["Color Count"] = editorColors.length > 0 ? editorColors.length : "";
      updates["Color Images"] = serializeColorImages(editorColorImages);
      updates["Out of Stock Colors"] = formatColorListCsv(
        editorOutOfStockColors.filter((oos) =>
          editorColors.some((c) => c.toLowerCase() === oos.toLowerCase())
        )
      );
    }
    for (const numericKey of [
      "Price (INR)",
      "Discount Price (INR)",
      "Stock Quantity",
    ]) {
      const rawVal = (basicFields[numericKey] ?? "").trim();
      if (rawVal !== "" && Number.isFinite(Number(rawVal))) {
        updates[numericKey] = Number(rawVal);
      }
    }
    for (const spec of specFields) {
      updates[spec.key] = spec.value;
    }

    setSaving(true);
    try {
      await updateProductDetails(product.id, imageUrls, updates);
      onNotify("success", `Saved all changes for ${product.id}`);
      await onSaved();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to save changes to Sheet.";
      onNotify("error", msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Product ID search + quick-select pills */}
      <div className="space-y-2.5">
        <label
          htmlFor="admin-product-id"
          className="block text-sm font-bold text-[#132238]"
        >
          Product ID
        </label>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleFetchProduct();
          }}
          className="flex gap-2.5"
        >
          <div className="relative flex-1 min-w-0">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="admin-product-id"
              type="text"
              value={productIdInput}
              onChange={(e) => setProductIdInput(e.target.value)}
              placeholder="e.g., ZD-FSH-001"
              className="w-full h-11 pl-10 pr-3 rounded-xl bg-white border-2 border-[#009B9E]/70 focus:border-[#009B9E] text-sm font-semibold text-[#132238] focus:outline-none tabular-nums"
            />
          </div>

          <button
            type="submit"
            disabled={fetching}
            className="h-11 px-4 sm:px-5 rounded-xl bg-[#132238] hover:bg-[#1C3150] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shrink-0 transition cursor-pointer"
          >
            {fetching && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Fetch Product</span>
          </button>
        </form>

        {catalogProducts.length > 0 && (
          <div className="space-y-3 pt-1">
            {/* All / Published / Draft filter tabs */}
            <div
              role="tablist"
              aria-label="Filter products by publish status"
              className="flex flex-wrap items-center gap-1.5"
            >
              {(
                [
                  { id: "all", label: "All", count: catalogProducts.length },
                  { id: "published", label: "Published", count: publishedCount },
                  { id: "draft", label: "Draft", count: draftCount },
                ] as const
              ).map((tab) => {
                const active = publishFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setPublishFilter(tab.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition cursor-pointer tabular-nums ${
                      active
                        ? "bg-[#132238] border-[#132238] text-white"
                        : "bg-white border-[#E2E8F0] text-slate-600 hover:border-[#009B9E]"
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold leading-none ${
                        active
                          ? "bg-white/20 text-white"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Catalog rows with status badge + direct Publish/Unpublish toggle */}
            {visibleCatalog.length === 0 ? (
              <div className="bg-white rounded-xl border border-dashed border-[#CBD5E1] px-4 py-6 text-center text-xs text-slate-500">
                No {publishFilter === "published" ? "published" : "draft"} products yet.
              </div>
            ) : (
              <div
                data-testid="admin-catalog-list"
                className="bg-white rounded-2xl border border-[#E2E8F0] divide-y divide-[#E2E8F0] max-h-[340px] overflow-y-auto"
              >
                {visibleCatalog.map((item) => {
                  const isSelected = product?.id === item.id;
                  const isToggling = togglingId === item.id;
                  const isSavingTags = Boolean(savingTagsById[item.id]);
                  const nextStatus: PublishStatus = item.isPublished
                    ? "Draft"
                    : "Published";
                  return (
                    <div
                      key={item.id}
                      data-testid={`admin-product-row-${item.id}`}
                      className={`px-3 py-3 space-y-2.5 transition ${
                        isSelected ? "bg-[#F2FAFA]" : "hover:bg-slate-50/70"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg overflow-hidden border border-[#E2E8F0] shrink-0">
                          <ProductVisual
                            product={item}
                            alt={item.name}
                            className="w-full h-full"
                            compact
                          />
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center flex-wrap gap-1.5">
                            <span className="text-[11px] font-bold text-[#132238] tabular-nums">
                              {item.id}
                            </span>
                            <span
                              className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold leading-none ${
                                item.isPublished
                                  ? "bg-[#E6F6F6] text-[#007F82]"
                                  : "bg-amber-50 text-[#B45309] border border-amber-200/70"
                              }`}
                            >
                              {item.publishStatus}
                            </span>
                          </div>
                          <p className="text-xs font-medium text-slate-600 truncate mt-0.5">
                            {item.rawName || item.name}
                            <span className="text-slate-300 mx-1">&middot;</span>
                            <span>{item.category}</span>
                            {item.effectivePrice !== null && item.effectivePrice > 0 && (
                              <>
                                <span className="text-slate-300 mx-1">&middot;</span>
                                <span className="tabular-nums font-semibold text-[#132238]">
                                  {formatINR(item.effectivePrice)}
                                </span>
                              </>
                            )}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={isToggling}
                            onClick={() =>
                              void handleTogglePublish(item.id, nextStatus)
                            }
                            aria-label={
                              item.isPublished
                                ? `Unpublish ${item.id}`
                                : `Publish ${item.id}`
                            }
                            className={`inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-[11px] font-semibold border transition cursor-pointer disabled:opacity-60 ${
                              item.isPublished
                                ? "bg-white border-amber-200 text-[#B45309] hover:bg-amber-50"
                                : "bg-[#009B9E] border-[#009B9E] text-white hover:bg-[#007F82]"
                            }`}
                          >
                            {isToggling ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : item.isPublished ? (
                              <EyeOff className="w-3 h-3" />
                            ) : (
                              <Eye className="w-3 h-3" />
                            )}
                            <span className="hidden sm:inline">
                              {item.isPublished ? "Unpublish" : "Publish"}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => void handleFetchProduct(item.id)}
                            aria-label={`Edit ${item.id}`}
                            className={`inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                              isSelected
                                ? "bg-[#132238] border-[#132238] text-white"
                                : "bg-white border-[#E2E8F0] text-[#132238] hover:border-[#009B9E]"
                            }`}
                          >
                            <Pencil className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                        </div>
                      </div>

                      {/* Instant multi-select homepage section tag chips */}
                      <div className="flex flex-wrap items-center gap-1.5 sm:pl-[52px]">
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400 mr-0.5">
                          <Tag className="w-3 h-3" aria-hidden="true" />
                          <span>Tags</span>
                        </span>
                        {HOMEPAGE_SECTION_TAGS.map((tag) => {
                          const active = hasProductTag(item, tag);
                          return (
                            <button
                              key={tag}
                              type="button"
                              aria-pressed={active}
                              disabled={isSavingTags}
                              onClick={() =>
                                void handleToggleTag(item.id, item.tags, tag)
                              }
                              className={`inline-flex items-center gap-1 h-6 px-2 rounded-md border text-[10px] font-semibold transition cursor-pointer disabled:opacity-60 ${
                                active
                                  ? TAG_ACTIVE_STYLES[tag]
                                  : "bg-white border-[#E2E8F0] text-slate-500 hover:border-[#009B9E] hover:text-[#132238]"
                              }`}
                            >
                              {active && (
                                <Check className="w-2.5 h-2.5 stroke-[3]" aria-hidden="true" />
                              )}
                              <span>{tag}</span>
                            </button>
                          );
                        })}
                        {isSavingTags && (
                          <Loader2
                            className="w-3 h-3 animate-spin text-[#009B9E] ml-0.5"
                            aria-label="Saving tags"
                          />
                        )}
                      </div>

                      {/* Quick Fashion Section & dependent Sub-Category selectors */}
                      {isFashionCategory(item.category) && (
                        <div className="flex flex-wrap items-center gap-2 sm:pl-[52px]">
                          <div className="flex items-center gap-1.5">
                            <label
                              htmlFor={`row-section-${item.id}`}
                              className="text-[10px] font-semibold uppercase tracking-wide text-slate-400"
                            >
                              Section
                            </label>
                            <select
                              id={`row-section-${item.id}`}
                              data-testid={`admin-row-section-${item.id}`}
                              value={item.fashionSection}
                              disabled={Boolean(savingTaxonomyById[item.id])}
                              onChange={(e) =>
                                void handleUpdateFashionTaxonomy(
                                  item.id,
                                  {
                                    fashionSection: item.fashionSection,
                                    subCategory: item.subCategory,
                                  },
                                  {
                                    fashionSection: e.target.value,
                                    subCategory: item.subCategory,
                                  }
                                )
                              }
                              className="h-7 px-2 rounded-md border border-[#CBD5E1] bg-white text-[11px] font-semibold text-[#132238] focus:outline-none focus:ring-2 focus:ring-[#009B9E] disabled:opacity-60"
                            >
                              <option value="">None</option>
                              {getSectionOptions(item.fashionSection).map(
                                (opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                )
                              )}
                            </select>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <label
                              htmlFor={`row-subcat-${item.id}`}
                              className="text-[10px] font-semibold uppercase tracking-wide text-slate-400"
                            >
                              Sub-Category
                            </label>
                            <select
                              id={`row-subcat-${item.id}`}
                              data-testid={`admin-row-subcat-${item.id}`}
                              value={item.subCategory}
                              disabled={Boolean(savingTaxonomyById[item.id])}
                              onChange={(e) =>
                                void handleUpdateFashionTaxonomy(
                                  item.id,
                                  {
                                    fashionSection: item.fashionSection,
                                    subCategory: item.subCategory,
                                  },
                                  {
                                    fashionSection: item.fashionSection,
                                    subCategory: e.target.value,
                                  }
                                )
                              }
                              className="h-7 px-2 rounded-md border border-[#CBD5E1] bg-white text-[11px] font-semibold text-[#132238] focus:outline-none focus:ring-2 focus:ring-[#009B9E] disabled:opacity-60"
                            >
                              <option value="">None</option>
                              {getSubCategoryOptions(
                                item.fashionSection,
                                item.subCategory
                              ).map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                          </div>

                          {savingTaxonomyById[item.id] && (
                            <Loader2
                              className="w-3 h-3 animate-spin text-[#009B9E]"
                              aria-label="Saving category hierarchy"
                            />
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {fetchError && (
          <p
            role="alert"
            className="text-xs font-semibold text-[#E11D5A] bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5"
          >
            {fetchError}
          </p>
        )}
      </div>

      {!product ? (
        <div className="bg-white rounded-2xl border border-dashed border-[#CBD5E1] px-6 py-12 text-center space-y-1.5">
          <p className="text-sm font-bold text-[#132238]">
            Select or fetch a product to edit
          </p>
          <p className="text-xs text-slate-500">
            Click Edit on any row above or enter a Product ID and press Fetch Product.
          </p>
        </div>
      ) : (
        <div
          data-testid="admin-product-editor"
          className="space-y-5"
        >
          {/* Active product banner with Publish/Unpublish toggle */}
          <div className="flex items-center justify-between flex-wrap gap-3 bg-[#E6F6F6] border border-[#009B9E]/30 rounded-xl px-4 py-3">
            <div className="space-y-0.5">
              <div className="flex items-center flex-wrap gap-2 text-sm font-bold text-[#132238]">
                <span>
                  Editing <span className="tabular-nums">{product.id}</span>
                </span>
                <span className="text-slate-400 font-normal">&middot;</span>
                <span className="text-[#007F82] font-semibold">
                  {product.category}
                </span>
                <span
                  data-testid="editor-publish-badge"
                  className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold ${
                    publishStatus === "Published"
                      ? "bg-[#009B9E] text-white"
                      : "bg-amber-100 text-[#B45309] border border-amber-300/60"
                  }`}
                >
                  {publishStatus}
                </span>
              </div>
              <p className="text-xs text-slate-600 font-medium">
                {specFields.length} category fields loaded
              </p>
            </div>

            <button
              type="button"
              data-testid="editor-publish-toggle"
              disabled={togglingId === product.id || saving}
              onClick={() =>
                void handleTogglePublish(
                  product.id,
                  publishStatus === "Published" ? "Draft" : "Published"
                )
              }
              className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl text-xs font-bold border transition cursor-pointer disabled:opacity-60 ${
                publishStatus === "Published"
                  ? "bg-white border-amber-300 text-[#B45309] hover:bg-amber-50"
                  : "bg-[#009B9E] border-[#009B9E] text-white hover:bg-[#007F82]"
              }`}
            >
              {togglingId === product.id ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : publishStatus === "Published" ? (
                <EyeOff className="w-3.5 h-3.5" />
              ) : (
                <Eye className="w-3.5 h-3.5" />
              )}
              <span>
                {publishStatus === "Published"
                  ? "Unpublish (Move to Draft)"
                  : "Publish to Storefront"}
              </span>
            </button>
          </div>

          {/* Homepage Section Tags card inside Edit Form */}
          <div
            data-testid="editor-tags-section"
            className="bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-5 space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#132238]">
                  Homepage Section Tags
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Toggles save immediately to Google Sheets. Uncheck all to remove this product from tagged homepage sections.
                </p>
              </div>
              {savingTagsById[product.id] && (
                <Loader2
                  className="w-4 h-4 animate-spin text-[#009B9E] shrink-0 mt-0.5"
                  aria-label="Saving tags"
                />
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {HOMEPAGE_SECTION_TAGS.map((tag) => {
                const active = editorTags.some(
                  (t) => t.trim().toLowerCase() === tag.toLowerCase()
                );
                return (
                  <button
                    key={tag}
                    type="button"
                    aria-pressed={active}
                    disabled={Boolean(savingTagsById[product.id]) || saving}
                    onClick={() =>
                      void handleToggleTag(product.id, editorTags, tag)
                    }
                    className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border text-xs font-bold transition cursor-pointer disabled:opacity-60 ${
                      active
                        ? TAG_ACTIVE_STYLES[tag]
                        : "bg-white border-[#CBD5E1] text-slate-700 hover:border-[#009B9E] hover:text-[#132238]"
                    }`}
                  >
                    {active && (
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
                    )}
                    <span>{tag}</span>
                  </button>
                );
              })}
            </div>

            {editorTags.length === 0 ? (
              <p className="text-[11px] text-slate-400 font-medium">
                No tags assigned — will not appear in Trending Now, Best Selling, New Arrivals, or Featured.
              </p>
            ) : (
              <p className="text-[11px] text-slate-500 font-medium">
                Active Tags value:{" "}
                <span className="font-semibold text-[#132238]">
                  {formatTagsCsv(editorTags)}
                </span>
              </p>
            )}
          </div>

          {/* 1. Basic Info Section */}
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-5 space-y-4">
            <h3 className="text-sm font-bold text-[#132238]">
              1. Basic Info
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="sm:col-span-2">
                <label
                  htmlFor="edit-product-name"
                  className="block text-xs font-semibold text-slate-600 mb-1"
                >
                  Product Name
                </label>
                <input
                  id="edit-product-name"
                  type="text"
                  value={basicFields["Product Name"] ?? ""}
                  onChange={(e) =>
                    handleBasicChange("Product Name", e.target.value)
                  }
                  placeholder="Enter product display name"
                  className="w-full h-10 px-3 rounded-xl border border-[#CBD5E1] text-sm text-[#132238] focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
                />
              </div>

              <div>
                <label
                  htmlFor="edit-brand"
                  className="block text-xs font-semibold text-slate-600 mb-1"
                >
                  Brand
                </label>
                <input
                  id="edit-brand"
                  type="text"
                  value={basicFields["Brand"] ?? ""}
                  onChange={(e) => handleBasicChange("Brand", e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-[#CBD5E1] text-sm text-[#132238] focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
                />
              </div>

              <div>
                <label
                  htmlFor="edit-collection"
                  className="block text-xs font-semibold text-slate-600 mb-1"
                >
                  Collection
                </label>
                <input
                  id="edit-collection"
                  type="text"
                  value={basicFields["Collection"] ?? ""}
                  onChange={(e) =>
                    handleBasicChange("Collection", e.target.value)
                  }
                  className="w-full h-10 px-3 rounded-xl border border-[#CBD5E1] text-sm text-[#132238] focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
                />
              </div>

              <div>
                <label
                  htmlFor="edit-origin"
                  className="block text-xs font-semibold text-slate-600 mb-1"
                >
                  Origin
                </label>
                <input
                  id="edit-origin"
                  type="text"
                  value={basicFields["Origin"] ?? ""}
                  onChange={(e) => handleBasicChange("Origin", e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-[#CBD5E1] text-sm text-[#132238] focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
                />
              </div>

              <div>
                <label
                  htmlFor="edit-status"
                  className="block text-xs font-semibold text-slate-600 mb-1"
                >
                  Status
                </label>
                <select
                  id="edit-status"
                  value={basicFields["Status"] ?? "In Stock"}
                  onChange={(e) => handleBasicChange("Status", e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-[#CBD5E1] bg-white text-sm font-medium text-[#132238] focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
                >
                  {PRODUCT_STATUS_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              {isFashionCategory(product.category) && (
                <>
                  <div>
                    <label
                      htmlFor="edit-fashion-section"
                      className="block text-xs font-semibold text-slate-600 mb-1"
                    >
                      Fashion Section
                    </label>
                    <select
                      id="edit-fashion-section"
                      data-testid="editor-fashion-section-select"
                      value={editorFashionSection}
                      onChange={(e) => setEditorFashionSection(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-[#CBD5E1] bg-white text-sm font-medium text-[#132238] focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
                    >
                      <option value="">None</option>
                      {getSectionOptions(editorFashionSection).map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="edit-sub-category"
                      className="block text-xs font-semibold text-slate-600 mb-1"
                    >
                      Sub-Category ({editorFashionSection || "Fashion"})
                    </label>
                    <select
                      id="edit-sub-category"
                      data-testid="editor-sub-category-select"
                      value={editorSubCategory}
                      onChange={(e) => setEditorSubCategory(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-[#CBD5E1] bg-white text-sm font-medium text-[#132238] focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
                    >
                      <option value="">None</option>
                      {getSubCategoryOptions(
                        editorFashionSection,
                        editorSubCategory
                      ).map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              <div>
                <label
                  htmlFor="edit-price"
                  className="block text-xs font-semibold text-slate-600 mb-1"
                >
                  Price (INR)
                </label>
                <input
                  id="edit-price"
                  type="number"
                  min="0"
                  step="any"
                  value={basicFields["Price (INR)"] ?? ""}
                  onChange={(e) =>
                    handleBasicChange("Price (INR)", e.target.value)
                  }
                  placeholder="e.g., 500"
                  className="w-full h-10 px-3 rounded-xl border border-[#CBD5E1] text-sm text-[#132238] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
                />
              </div>

              <div>
                <label
                  htmlFor="edit-discount-price"
                  className="block text-xs font-semibold text-slate-600 mb-1"
                >
                  Discount Price (INR)
                </label>
                <input
                  id="edit-discount-price"
                  type="number"
                  min="0"
                  step="any"
                  value={basicFields["Discount Price (INR)"] ?? ""}
                  onChange={(e) =>
                    handleBasicChange("Discount Price (INR)", e.target.value)
                  }
                  placeholder="e.g., 400"
                  className="w-full h-10 px-3 rounded-xl border border-[#CBD5E1] text-sm text-[#132238] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
                />
              </div>

              <div>
                <label
                  htmlFor="edit-stock"
                  className="block text-xs font-semibold text-slate-600 mb-1"
                >
                  Stock Quantity
                </label>
                <input
                  id="edit-stock"
                  type="number"
                  min="0"
                  step="1"
                  value={basicFields["Stock Quantity"] ?? ""}
                  onChange={(e) =>
                    handleBasicChange("Stock Quantity", e.target.value)
                  }
                  placeholder="e.g., 20"
                  className="w-full h-10 px-3 rounded-xl border border-[#CBD5E1] text-sm text-[#132238] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="edit-description"
                  className="block text-xs font-semibold text-slate-600 mb-1"
                >
                  Description
                </label>
                <textarea
                  id="edit-description"
                  rows={3}
                  value={basicFields["Description"] ?? ""}
                  onChange={(e) =>
                    handleBasicChange("Description", e.target.value)
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm text-[#132238] focus:outline-none focus:ring-2 focus:ring-[#009B9E] resize-y"
                />
              </div>
            </div>
          </div>

          {/* 2. Visual Color Selector & Per-Color Photo Uploader */}
          {supportsVisualColors(product) && (
            <div
              data-testid="editor-color-manager"
              className="bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <h3 className="text-sm font-bold text-[#132238]">
                    2. Colors & Per-Color Photos
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Toggle colors, mark out-of-stock variants, and upload multiple photos per color (first photo is Main).
                  </p>
                </div>
                <span className="text-xs font-bold text-[#007F82] bg-[#E6F6F6] px-2.5 py-1 rounded-lg tabular-nums">
                  {editorColors.length} selected
                </span>
              </div>

              {/* Preset Palette Chips */}
              <div className="flex flex-wrap gap-1.5">
                {PRESET_COLOR_NAMES.map((colorName) => {
                  const active = editorColors.some(
                    (c) => c.toLowerCase() === colorName.toLowerCase()
                  );
                  const swatch = resolveColorSwatch(
                    colorName,
                    settings.color_palette
                  );
                  return (
                    <button
                      key={colorName}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setEditorColors((prev) => {
                          const exists = prev.some(
                            (c) => c.toLowerCase() === colorName.toLowerCase()
                          );
                          if (exists) {
                            return prev.filter(
                              (c) => c.toLowerCase() !== colorName.toLowerCase()
                            );
                          }
                          return [...prev, colorName];
                        });
                      }}
                      className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-full border text-[11px] font-semibold transition cursor-pointer ${
                        active
                          ? "bg-[#132238] border-[#132238] text-white"
                          : "bg-[#F8FAFC] border-[#E2E8F0] text-[#132238] hover:border-[#009B9E]"
                      }`}
                    >
                      {swatch && (
                        <span
                          className={`w-3.5 h-3.5 rounded-full border shrink-0 ${
                            swatch.isLight
                              ? "border-slate-300"
                              : "border-black/20"
                          }`}
                          style={{ background: swatch.cssValue }}
                        />
                      )}
                      <span>{colorName}</span>
                    </button>
                  );
                })}
              </div>

              {/* Add Custom Color */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <input
                  type="text"
                  value={customColorName}
                  onChange={(e) => setCustomColorName(e.target.value)}
                  placeholder="Custom color name (e.g., Sage Green)"
                  className="flex-1 min-w-[180px] h-9 px-3 rounded-lg border border-[#CBD5E1] text-xs text-[#132238] focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
                />
                <label className="inline-flex items-center gap-1.5 h-9 px-2.5 rounded-lg border border-[#CBD5E1] bg-white text-[11px] font-semibold text-slate-600 cursor-pointer">
                  <input
                    type="color"
                    value={customColorHex}
                    onChange={(e) => setCustomColorHex(e.target.value)}
                    aria-label="Custom color hex"
                    className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent p-0"
                  />
                  <span className="tabular-nums">{customColorHex}</span>
                </label>
                <button
                  type="button"
                  onClick={async () => {
                    const cleaned = customColorName.trim();
                    if (!cleaned) return;
                    setEditorColors((prev) =>
                      prev.some((c) => c.toLowerCase() === cleaned.toLowerCase())
                        ? prev
                        : [...prev, cleaned]
                    );
                    if (onSaveSettings && isValidHexColor(customColorHex)) {
                      const nextPalette = upsertColorPaletteEntry(
                        settings.color_palette,
                        cleaned,
                        customColorHex
                      );
                      try {
                        await onSaveSettings({ color_palette: nextPalette });
                      } catch {
                        // Non-fatal: still added to product color list
                      }
                    }
                    setCustomColorName("");
                  }}
                  className="h-9 px-3.5 rounded-lg bg-[#009B9E] hover:bg-[#007F82] text-white text-xs font-bold cursor-pointer transition"
                >
                  + Add Color
                </button>
              </div>

              {/* Per-Color Stock & Multi-Photo Manager */}
              {editorColors.length > 0 && (
                <div className="space-y-3 pt-2 border-t border-[#F1F5F9]">
                  {editorColors.map((colorName) => {
                    const swatch = resolveColorSwatch(
                      colorName,
                      settings.color_palette
                    );
                    const isOos = isColorOutOfStock(
                      editorOutOfStockColors,
                      colorName
                    );
                    const colorUrls = getColorImageUrls(
                      editorColorImages,
                      colorName
                    );
                    const uploadState = colorUploadProgress[colorName] ?? null;
                    const isUploadingThis = Boolean(uploadState);
                    const urlDraft = colorUrlDrafts[colorName] ?? "";

                    const updateColorUrls = (nextUrls: string[]) => {
                      const cleaned = dedupeSafeUrls(nextUrls);
                      setEditorColorImages((prev) => {
                        const next: Record<string, string[]> = {};
                        for (const [k, v] of Object.entries(prev)) {
                          if (k.toLowerCase() !== colorName.toLowerCase()) {
                            next[k] = v;
                          }
                        }
                        if (cleaned.length > 0) {
                          next[colorName] = cleaned;
                        }
                        return next;
                      });
                    };

                    const appendColorUrls = (added: string[]) => {
                      if (added.length === 0) return;
                      setEditorColorImages((prev) => {
                        const existing = getColorImageUrls(prev, colorName);
                        const merged = dedupeSafeUrls([...existing, ...added]);
                        const next: Record<string, string[]> = {};
                        let replaced = false;
                        for (const [k, v] of Object.entries(prev)) {
                          if (k.toLowerCase() === colorName.toLowerCase()) {
                            if (merged.length > 0) {
                              next[colorName] = merged;
                            }
                            replaced = true;
                          } else {
                            next[k] = v;
                          }
                        }
                        if (!replaced && merged.length > 0) {
                          next[colorName] = merged;
                        }
                        return next;
                      });
                    };

                    const handleAddUrlDraft = () => {
                      const parsed = parseColorImageUrlList(urlDraft);
                      if (parsed.length === 0) {
                        onNotify(
                          "error",
                          `Enter a valid http(s) image URL for ${colorName}.`
                        );
                        return;
                      }
                      appendColorUrls(parsed);
                      setColorUrlDrafts((prev) => ({
                        ...prev,
                        [colorName]: "",
                      }));
                    };

                    return (
                      <div
                        key={colorName}
                        data-testid={`editor-color-row-${colorName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                        className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2 min-w-0">
                            {swatch && (
                              <span
                                className={`w-5 h-5 rounded-full border shrink-0 ${
                                  swatch.isLight
                                    ? "border-slate-300"
                                    : "border-black/20"
                                }`}
                                style={{ background: swatch.cssValue }}
                              />
                            )}
                            <span className="text-xs font-bold text-[#132238] truncate">
                              {colorName}
                            </span>
                            <span className="text-[11px] font-semibold text-slate-500 tabular-nums shrink-0">
                              {colorUrls.length}{" "}
                              {colorUrls.length === 1 ? "image" : "images"}
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditorOutOfStockColors((prev) => {
                                  const exists = prev.some(
                                    (c) =>
                                      c.toLowerCase() === colorName.toLowerCase()
                                  );
                                  if (exists) {
                                    return prev.filter(
                                      (c) =>
                                        c.toLowerCase() !==
                                        colorName.toLowerCase()
                                    );
                                  }
                                  return [...prev, colorName];
                                });
                              }}
                              className={`h-7 px-2.5 rounded-lg border text-[11px] font-bold transition cursor-pointer ${
                                isOos
                                  ? "bg-rose-50 border-rose-200 text-[#E11D5A]"
                                  : "bg-[#E6F6F6] border-[#009B9E]/30 text-[#007F82]"
                              }`}
                            >
                              {isOos ? "Out of Stock" : "In Stock"}
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setEditorColors((prev) =>
                                  prev.filter((c) => c !== colorName)
                                );
                                setEditorOutOfStockColors((prev) =>
                                  prev.filter(
                                    (c) =>
                                      c.toLowerCase() !== colorName.toLowerCase()
                                  )
                                );
                                setEditorColorImages((prev) => {
                                  const next: Record<string, string[]> = {};
                                  for (const [k, v] of Object.entries(prev)) {
                                    if (
                                      k.toLowerCase() !== colorName.toLowerCase()
                                    ) {
                                      next[k] = v;
                                    }
                                  }
                                  return next;
                                });
                                setColorUrlDrafts((prev) => {
                                  const next = { ...prev };
                                  delete next[colorName];
                                  return next;
                                });
                              }}
                              aria-label={`Remove ${colorName}`}
                              className="w-7 h-7 rounded-lg border border-[#E2E8F0] bg-white hover:bg-rose-50 hover:text-[#E11D5A] text-slate-500 flex items-center justify-center cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Horizontal Thumbnail Strip */}
                        {colorUrls.length > 0 && (
                          <div className="flex items-start gap-2 overflow-x-auto pb-1">
                            {colorUrls.map((url, idx) => (
                              <div
                                key={`${colorName}-${url}-${idx}`}
                                className="relative shrink-0 w-20 rounded-lg border border-[#E2E8F0] bg-white overflow-hidden"
                              >
                                <div className="relative w-20 h-20 bg-slate-100">
                                  <img
                                    src={url}
                                    alt={`${colorName} view ${idx + 1}`}
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover"
                                  />
                                  {idx === 0 && (
                                    <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-[#132238]/90 text-white text-[9px] font-bold leading-none pointer-events-none">
                                      Main
                                    </span>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      updateColorUrls(
                                        colorUrls.filter((_, i) => i !== idx)
                                      );
                                    }}
                                    aria-label={`Remove ${colorName} image ${idx + 1}`}
                                    className="absolute top-1 right-1 w-5 h-5 rounded-full bg-white/95 hover:bg-rose-50 text-slate-600 hover:text-[#E11D5A] shadow-sm flex items-center justify-center cursor-pointer"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </div>
                                {colorUrls.length > 1 && (
                                  <div className="flex items-center justify-between border-t border-[#E2E8F0] bg-[#F8FAFC] px-0.5 py-0.5">
                                    <button
                                      type="button"
                                      disabled={idx === 0}
                                      onClick={() => {
                                        if (idx === 0) return;
                                        const reordered = [...colorUrls];
                                        [reordered[idx - 1], reordered[idx]] = [
                                          reordered[idx],
                                          reordered[idx - 1],
                                        ];
                                        updateColorUrls(reordered);
                                      }}
                                      aria-label={`Move ${colorName} image ${idx + 1} left`}
                                      className="w-5 h-5 rounded hover:bg-slate-200 disabled:opacity-30 text-slate-600 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                                    >
                                      <ChevronLeft className="w-3 h-3" />
                                    </button>
                                    {idx > 0 ? (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const reordered = [
                                            colorUrls[idx],
                                            ...colorUrls.filter(
                                              (_, i) => i !== idx
                                            ),
                                          ];
                                          updateColorUrls(reordered);
                                        }}
                                        aria-label={`Set ${colorName} image ${idx + 1} as Main`}
                                        className="text-[9px] font-bold text-[#007F82] hover:underline cursor-pointer px-0.5"
                                      >
                                        Main
                                      </button>
                                    ) : (
                                      <span className="text-[9px] font-semibold text-slate-400 tabular-nums">
                                        #1
                                      </span>
                                    )}
                                    <button
                                      type="button"
                                      disabled={idx === colorUrls.length - 1}
                                      onClick={() => {
                                        if (idx === colorUrls.length - 1) return;
                                        const reordered = [...colorUrls];
                                        [reordered[idx + 1], reordered[idx]] = [
                                          reordered[idx],
                                          reordered[idx + 1],
                                        ];
                                        updateColorUrls(reordered);
                                      }}
                                      aria-label={`Move ${colorName} image ${idx + 1} right`}
                                      className="w-5 h-5 rounded hover:bg-slate-200 disabled:opacity-30 text-slate-600 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                                    >
                                      <ChevronRight className="w-3 h-3" />
                                    </button>
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Add URL + Multi-File Upload */}
                        <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                          <input
                            type="text"
                            aria-label={`Add photo URL for ${colorName}`}
                            value={urlDraft}
                            onChange={(e) =>
                              setColorUrlDrafts((prev) => ({
                                ...prev,
                                [colorName]: e.target.value,
                              }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handleAddUrlDraft();
                              }
                            }}
                            placeholder={`Paste image URL(s) for ${colorName}`}
                            className="flex-1 min-w-[160px] h-9 px-2.5 rounded-lg border border-[#CBD5E1] bg-white text-xs text-[#132238] focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
                          />
                          <button
                            type="button"
                            onClick={handleAddUrlDraft}
                            className="h-9 px-2.5 rounded-lg border border-[#CBD5E1] bg-white hover:bg-slate-100 text-[#132238] text-[11px] font-bold shrink-0 cursor-pointer"
                          >
                            + Add URL
                          </button>
                          <input
                            ref={(el) => {
                              colorFileRefs.current[colorName] = el;
                            }}
                            type="file"
                            accept="image/*"
                            multiple
                            className="hidden"
                            onChange={async (e) => {
                              const picked = e.target.files
                                ? Array.from(e.target.files).filter((f) =>
                                    f.type.startsWith("image/")
                                  )
                                : [];
                              if (picked.length === 0) return;

                              const uploadedUrls: string[] = [];
                              try {
                                for (let i = 0; i < picked.length; i++) {
                                  setColorUploadProgress((prev) => ({
                                    ...prev,
                                    [colorName]: {
                                      current: i + 1,
                                      total: picked.length,
                                    },
                                  }));
                                  const url = await uploadImageToCloudinary(
                                    picked[i]
                                  );
                                  uploadedUrls.push(url);
                                }
                                appendColorUrls(uploadedUrls);
                                onNotify(
                                  "success",
                                  `Uploaded ${uploadedUrls.length} photo${
                                    uploadedUrls.length === 1 ? "" : "s"
                                  } for ${colorName} — save changes to apply`
                                );
                              } catch (err) {
                                if (uploadedUrls.length > 0) {
                                  appendColorUrls(uploadedUrls);
                                }
                                onNotify(
                                  "error",
                                  err instanceof Error
                                    ? err.message
                                    : "Upload failed."
                                );
                              } finally {
                                setColorUploadProgress((prev) => ({
                                  ...prev,
                                  [colorName]: null,
                                }));
                                const inp = colorFileRefs.current[colorName];
                                if (inp) inp.value = "";
                              }
                            }}
                          />
                          <button
                            type="button"
                            disabled={isUploadingThis}
                            onClick={() =>
                              colorFileRefs.current[colorName]?.click()
                            }
                            className="inline-flex items-center gap-1 h-9 px-2.5 rounded-lg bg-[#009B9E] hover:bg-[#007F82] disabled:opacity-60 text-white text-[11px] font-bold shrink-0 cursor-pointer"
                          >
                            {isUploadingThis ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <CloudUpload className="w-3 h-3" />
                            )}
                            <span>
                              {uploadState
                                ? `Uploading ${uploadState.current}/${uploadState.total}...`
                                : "Upload"}
                            </span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 3. Dynamic Category Specifications */}
          {specFields.length > 0 && (
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#132238]">
                  Category Specifications ({product.category})
                </h3>
                <span className="text-xs text-slate-500 tabular-nums">
                  {specFields.length} fields
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {specFields.map((spec, idx) => (
                  <div key={spec.key}>
                    <label
                      htmlFor={`spec-field-${idx}`}
                      className="block text-xs font-semibold text-slate-600 mb-1"
                    >
                      {spec.key}
                    </label>
                    <input
                      id={`spec-field-${idx}`}
                      type="text"
                      value={spec.value}
                      onChange={(e) => handleSpecChange(idx, e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-[#CBD5E1] text-sm text-[#132238] focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 3. Photo Manager */}
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#132238]">
                3. Photo Manager
              </h3>
              <span className="text-xs font-medium text-slate-500 tabular-nums">
                {imageUrls.length} photo{imageUrls.length === 1 ? "" : "s"}
              </span>
            </div>

            {/* Dashed Teal Dropzone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                void handleFilesSelected(e.dataTransfer.files);
              }}
              className={`rounded-2xl border-2 border-dashed p-5 sm:p-7 text-center transition ${
                dragActive
                  ? "border-[#009B9E] bg-[#E6F6F6]"
                  : "border-[#009B9E]/60 bg-[#F2FAFA] hover:bg-[#E6F6F6]/70"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => void handleFilesSelected(e.target.files)}
              />

              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex flex-col items-center gap-2 cursor-pointer disabled:cursor-wait focus-visible:outline-none"
              >
                <div className="w-11 h-11 rounded-2xl bg-white shadow-xs flex items-center justify-center text-[#009B9E]">
                  {uploading ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <CloudUpload className="w-5 h-5" />
                  )}
                </div>
                <p className="text-sm font-bold text-[#132238]">
                  {uploading
                    ? `Uploading to Cloudinary (${uploadProgress}%)...`
                    : "Browse & Upload Photos"}
                </p>
                <p className="text-xs text-slate-500">
                  Drag files or click to browse &bull; Supports multiple images
                </p>
              </button>

              {uploading && (
                <div className="mt-4 w-full h-2 rounded-full bg-white overflow-hidden border border-[#009B9E]/20">
                  <div
                    className="h-full bg-[#009B9E] transition-all duration-200"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              )}
            </div>

            {/* Thumbnails with red Delete (×) + Set as Cover */}
            {imageUrls.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {imageUrls.map((url, idx) => (
                  <div
                    key={`${url}-${idx}`}
                    className={`rounded-xl overflow-hidden border bg-[#F8FAFC] flex flex-col ${
                      idx === 0 ? "border-[#009B9E] ring-1 ring-[#009B9E]/30" : "border-[#E2E8F0]"
                    }`}
                  >
                    <div className="relative aspect-square bg-[#F1F5F9]">
                      <img
                        src={url}
                        alt={`Product photo ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setImageUrls((prev) =>
                            prev.filter((_, i) => i !== idx)
                          )
                        }
                        aria-label={`Delete photo ${idx + 1}`}
                        className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-[#E11D5A] hover:bg-rose-700 text-white flex items-center justify-center shadow-sm transition cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5 stroke-[2.5]" />
                      </button>
                    </div>

                    {idx === 0 ? (
                      <div className="px-2 py-1.5 text-[11px] font-bold text-[#007F82] bg-[#E6F6F6] flex items-center justify-center gap-1">
                        <Star className="w-3 h-3 fill-current" aria-hidden="true" />
                        <span>Cover Photo</span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setImageUrls((prev) => moveImageToCover(prev, idx))
                        }
                        className="px-2 py-1.5 text-[11px] font-semibold text-[#132238] hover:bg-slate-100 transition cursor-pointer"
                      >
                        Set as Cover
                      </button>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500 text-center py-1">
                No uploaded sheet photos yet. Drag or browse images above to attach them.
              </p>
            )}
          </div>

          {/* Single Prominent Save Button */}
          <button
            type="button"
            onClick={() => void handleSaveAll()}
            disabled={saving || uploading}
            className="w-full h-13 rounded-xl bg-[#132238] hover:bg-[#1C3150] disabled:opacity-55 text-white text-sm sm:text-base font-bold inline-flex items-center justify-center gap-2 shadow-sm transition active:scale-[0.99] cursor-pointer disabled:cursor-not-allowed"
          >
            {saving ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <Save className="w-5 h-5" />
            )}
            <span>
              {saving ? "Saving All Changes..." : "Save All Changes to Sheet"}
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
