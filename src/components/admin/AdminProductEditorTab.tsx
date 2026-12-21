import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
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
  updateProductTags,
  uploadImageToCloudinary,
} from "../../services/api";
import type { Product, PublishStatus } from "../../types";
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
import { ProductVisual } from "../ProductVisual";

type PublishFilter = "all" | "published" | "draft";

const TAG_ACTIVE_STYLES: Record<HomepageSectionTag, string> = {
  Trending: "bg-[#F96B3A] border-[#F96B3A] text-white",
  "Best Selling": "bg-[#D97706] border-[#D97706] text-white",
  "New Arrivals": "bg-[#009B9E] border-[#009B9E] text-white",
  Featured: "bg-[#132238] border-[#132238] text-white",
};

interface AdminProductEditorTabProps {
  catalogProducts: Product[];
  requestedProductId: string | null;
  onClearRequestedProduct: () => void;
  onSaved: (options?: { silent?: boolean }) => Promise<void>;
  onPatchProductLocal: (productId: string, patch: Partial<Product>) => void;
  onNotify: (type: "success" | "error" | "info", text: string) => void;
}

export function AdminProductEditorTab({
  catalogProducts,
  requestedProductId,
  onClearRequestedProduct,
  onSaved,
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
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [savingTagsById, setSavingTagsById] = useState<Record<string, boolean>>(
    {}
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

          {/* 2. Dynamic Category Specifications */}
          {specFields.length > 0 && (
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#132238]">
                  2. Category Specifications ({product.category})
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
