import { useCallback, useEffect, useRef, useState } from "react";
import {
  CloudUpload,
  Loader2,
  Save,
  Search,
  Star,
  X,
} from "lucide-react";
import {
  fetchProductById,
  updateProductDetails,
  uploadImageToCloudinary,
} from "../../services/api";
import type { Product } from "../../types";
import {
  moveImageToCover,
  PRODUCT_STATUS_OPTIONS,
  splitEditableFields,
} from "../../utils/adminUtils";

interface AdminProductEditorTabProps {
  catalogProducts: Product[];
  requestedProductId: string | null;
  onClearRequestedProduct: () => void;
  onSaved: () => Promise<void>;
  onNotify: (type: "success" | "error" | "info", text: string) => void;
}

export function AdminProductEditorTab({
  catalogProducts,
  requestedProductId,
  onClearRequestedProduct,
  onSaved,
  onNotify,
}: AdminProductEditorTabProps) {
  const [productIdInput, setProductIdInput] = useState("ZD-FSH-001");
  const [fetching, setFetching] = useState(false);
  const [fetchError, setFetchError] = useState("");
  const [product, setProduct] = useState<Product | null>(null);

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
        setBasicFields({});
        setSpecFields([]);
        setImageUrls([]);
      } finally {
        setFetching(false);
      }
    },
    [productIdInput, onNotify]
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

    const updates: Record<string, string | number> = { ...basicFields };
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
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            {catalogProducts.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => void handleFetchProduct(item.id)}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold whitespace-nowrap shrink-0 tabular-nums transition cursor-pointer ${
                  product?.id === item.id
                    ? "bg-[#E6F6F6] border-[#009B9E] text-[#007F82]"
                    : "bg-white border-[#E2E8F0] text-slate-600 hover:border-[#009B9E]"
                }`}
              >
                {item.id}
              </button>
            ))}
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
            Click any Product ID pill above or enter an ID and press Fetch Product.
          </p>
        </div>
      ) : (
        <div
          data-testid="admin-product-editor"
          className="space-y-5"
        >
          {/* Active product banner */}
          <div className="flex items-center justify-between flex-wrap gap-2 bg-[#E6F6F6] border border-[#009B9E]/30 rounded-xl px-4 py-2.5">
            <div className="text-sm font-bold text-[#132238]">
              Editing <span className="tabular-nums">{product.id}</span>
              <span className="text-slate-400 font-normal mx-1.5">&middot;</span>
              <span className="text-[#007F82] font-semibold">
                {product.category}
              </span>
            </div>
            <span className="text-xs text-slate-600 font-medium">
              {specFields.length} category fields loaded
            </span>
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
