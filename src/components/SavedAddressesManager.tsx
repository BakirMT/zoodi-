import { useEffect, useState } from "react";
import {
  Briefcase,
  Check,
  Home,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import type { AddressType, SavedAddress } from "../types";
import {
  ADDRESS_TYPES,
  formatFullAddress,
  INDIAN_STATES_AND_UTS,
  lookupIndianPinCode,
  savedAddressToFormValues,
  validateAddressForm,
  validatePinCode,
  type AddressFormValues,
  type AddressValidationErrors,
} from "../utils/addressUtils";

interface SavedAddressesManagerProps {
  addresses: SavedAddress[];
  defaultName?: string;
  defaultPhone?: string;
  mode?: "manage" | "select";
  selectedAddressId?: string | null;
  onSelectAddress?: (address: SavedAddress) => void;
  onSaveAddress: (
    address: Omit<SavedAddress, "id" | "updatedAt"> & { id?: string }
  ) => Promise<void>;
  onDeleteAddress: (id: string) => Promise<void>;
  onSetDefaultAddress: (id: string) => Promise<void>;
  onNotify?: (type: "success" | "error" | "info", text: string) => void;
}

const EMPTY_FORM = (name = "", phone = ""): AddressFormValues => ({
  fullName: name,
  mobile: phone,
  pinCode: "",
  houseBuilding: "",
  streetArea: "",
  cityDistrict: "",
  state: "Kerala",
  landmark: "",
  alternatePhone: "",
  addressType: "Home",
  deliveryNote: "",
});

const TYPE_ICON: Record<AddressType, typeof Home> = {
  Home,
  Work: Briefcase,
  Other: MapPin,
};

export function SavedAddressesManager({
  addresses,
  defaultName = "",
  defaultPhone = "",
  mode = "manage",
  selectedAddressId = null,
  onSelectAddress,
  onSaveAddress,
  onDeleteAddress,
  onSetDefaultAddress,
  onNotify,
}: SavedAddressesManagerProps) {
  const [formOpen, setFormOpen] = useState(
    () => mode === "select" && addresses.length === 0
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<AddressFormValues>(() =>
    EMPTY_FORM(defaultName, defaultPhone)
  );
  const [errors, setErrors] = useState<AddressValidationErrors>({});
  const [saving, setSaving] = useState(false);
  const [pinLookupBusy, setPinLookupBusy] = useState(false);
  const [pinLookupHint, setPinLookupHint] = useState("");
  const [setAsDefault, setSetAsDefault] = useState(addresses.length === 0);

  // Auto-fill City / District & State when a valid 6-digit Indian PIN code is typed
  useEffect(() => {
    if (!formOpen) return;
    const pin = form.pinCode.replace(/\s+/g, "").trim();
    if (!validatePinCode(pin)) {
      setPinLookupHint("");
      return;
    }

    const controller = new AbortController();
    setPinLookupBusy(true);
    setPinLookupHint("");

    const timer = window.setTimeout(async () => {
      const result = await lookupIndianPinCode(pin, controller.signal);
      if (controller.signal.aborted) return;
      setPinLookupBusy(false);
      if (result) {
        setForm((prev) => ({
          ...prev,
          cityDistrict: result.cityDistrict || prev.cityDistrict,
          state: result.state || prev.state,
        }));
        setErrors((prev) => ({
          ...prev,
          cityDistrict: undefined,
          state: undefined,
        }));
        setPinLookupHint(
          `Auto-filled: ${[result.cityDistrict, result.state].filter(Boolean).join(", ")}`
        );
      } else {
        setPinLookupHint("Enter city and state manually.");
      }
    }, 280);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
      setPinLookupBusy(false);
    };
  }, [form.pinCode, formOpen]);

  const openNewForm = () => {
    setEditingId(null);
    setForm(EMPTY_FORM(defaultName, defaultPhone));
    setErrors({});
    setPinLookupHint("");
    setSetAsDefault(addresses.length === 0);
    setFormOpen(true);
  };

  const openEditForm = (addr: SavedAddress) => {
    setEditingId(addr.id);
    setForm(savedAddressToFormValues(addr));
    setErrors({});
    setPinLookupHint("");
    setSetAsDefault(Boolean(addr.isDefault));
    setFormOpen(true);
  };

  const updateField = <K extends keyof AddressFormValues>(
    key: K,
    value: AddressFormValues[K]
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (key in errors) {
      setErrors((prev) => ({ ...prev, [key]: undefined }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors = validateAddressForm(form);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSaving(true);
    try {
      await onSaveAddress({
        id: editingId ?? undefined,
        fullName: form.fullName.trim(),
        mobile: form.mobile.replace(/\D/g, "").slice(-10),
        pinCode: form.pinCode.replace(/\s+/g, "").trim(),
        houseBuilding: form.houseBuilding.trim(),
        streetArea: form.streetArea.trim(),
        cityDistrict: form.cityDistrict.trim(),
        state: form.state.trim(),
        landmark: form.landmark.trim(),
        alternatePhone: form.alternatePhone.replace(/\D/g, "").slice(-10),
        addressType: form.addressType,
        deliveryNote: form.deliveryNote.trim(),
        isDefault: setAsDefault || addresses.length === 0,
      });
      setFormOpen(false);
      setEditingId(null);
      onNotify?.(
        "success",
        editingId ? "Address updated" : "Address saved"
      );
    } catch (err) {
      onNotify?.(
        "error",
        err instanceof Error ? err.message : "Could not save address."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div data-testid="saved-addresses-manager" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MapPin className="w-4 h-4 text-[#009B9E]" aria-hidden="true" />
          <h2 className="text-sm font-bold text-[#132238]">
            {mode === "select" ? "Delivery Address" : "Saved Addresses"} (
            {addresses.length})
          </h2>
        </div>

        {!formOpen && (
          <button
            type="button"
            data-testid="add-new-address-btn"
            onClick={openNewForm}
            className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-[#E6F6F6] hover:bg-[#d3efef] text-[#007F82] text-xs font-bold transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Address</span>
          </button>
        )}
      </div>

      {/* Existing Saved Address Cards */}
      {addresses.length > 0 && !formOpen && (
        <div className="space-y-2.5">
          {addresses.map((addr) => {
            const Icon = TYPE_ICON[addr.addressType] ?? MapPin;
            const isSelected =
              mode === "select" && selectedAddressId === addr.id;
            const formatted = formatFullAddress(addr);
            return (
              <div
                key={addr.id}
                data-testid={`saved-address-card-${addr.id}`}
                onClick={
                  mode === "select" && onSelectAddress
                    ? () => onSelectAddress(addr)
                    : undefined
                }
                className={`rounded-xl border p-3 transition space-y-1.5 ${
                  mode === "select" ? "cursor-pointer" : ""
                } ${
                  isSelected
                    ? "bg-[#F2FAFA] border-[#009B9E] ring-1 ring-[#009B9E]/30"
                    : "bg-[#F8FAFC] border-[#E2E8F0] hover:border-[#CBD5E1]"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center flex-wrap gap-1.5">
                    {mode === "select" && (
                      <span
                        className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                          isSelected
                            ? "border-[#009B9E] bg-[#009B9E] text-white"
                            : "border-slate-300 bg-white"
                        }`}
                      >
                        {isSelected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                      </span>
                    )}
                    <span className="text-xs font-bold text-[#132238]">
                      {addr.fullName}
                    </span>
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white border border-[#E2E8F0] text-[10px] font-semibold text-slate-600">
                      <Icon className="w-2.5 h-2.5" aria-hidden="true" />
                      {addr.addressType}
                    </span>
                    {addr.isDefault && (
                      <span className="px-1.5 py-0.5 rounded bg-[#E6F6F6] text-[#007F82] text-[10px] font-bold">
                        Default
                      </span>
                    )}
                  </div>

                  <div
                    className="flex items-center gap-1 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => openEditForm(addr)}
                      aria-label={`Edit address for ${addr.fullName}`}
                      className="w-7 h-7 rounded-lg text-slate-500 hover:bg-white hover:text-[#009B9E] flex items-center justify-center transition cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeleteAddress(addr.id)}
                      aria-label={`Delete address for ${addr.fullName}`}
                      className="w-7 h-7 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-[#E11D5A] flex items-center justify-center transition cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <p className="text-xs text-slate-600 leading-snug">{formatted}</p>
                <p className="text-[11px] font-medium text-slate-500 tabular-nums">
                  Mobile: {addr.mobile}
                  {addr.alternatePhone ? ` • Alt: ${addr.alternatePhone}` : ""}
                </p>

                {!addr.isDefault && (
                  <div
                    className="pt-0.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => void onSetDefaultAddress(addr.id)}
                      className="text-[11px] font-semibold text-[#009B9E] hover:text-[#007F82] cursor-pointer"
                    >
                      Set as Default
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {addresses.length === 0 && !formOpen && (
        <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-4 py-6 text-center space-y-2">
          <p className="text-xs font-semibold text-[#132238]">
            No saved delivery addresses yet
          </p>
          <p className="text-[11px] text-slate-500">
            Save your Kerala or pan-India address with PIN code for faster checkout.
          </p>
          <button
            type="button"
            onClick={openNewForm}
            className="inline-flex items-center gap-1 h-8 px-3.5 rounded-lg bg-[#009B9E] hover:bg-[#007F82] text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add First Address</span>
          </button>
        </div>
      )}

      {/* Add / Edit Indian Address Form */}
      {formOpen && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          data-testid="address-form"
          className="rounded-2xl border border-[#009B9E]/35 bg-[#F8FAFC] p-3.5 sm:p-4 space-y-3"
          noValidate
        >
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#132238]">
              {editingId ? "Edit Address" : "New Delivery Address"}
            </h3>
            {addresses.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setFormOpen(false);
                  setEditingId(null);
                  setErrors({});
                }}
                className="text-xs font-semibold text-slate-500 hover:text-[#132238] cursor-pointer"
              >
                Cancel
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label
                htmlFor="addr-fullname"
                className="block text-[11px] font-semibold text-slate-700 mb-1"
              >
                Full Name *
              </label>
              <input
                id="addr-fullname"
                type="text"
                value={form.fullName}
                onChange={(e) => updateField("fullName", e.target.value)}
                placeholder="Receiver's full name"
                className={`w-full h-9 px-3 rounded-lg bg-white border text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#009B9E] ${
                  errors.fullName ? "border-[#E11D5A]" : "border-[#CBD5E1]"
                }`}
              />
              {errors.fullName && (
                <p className="text-[10px] font-medium text-[#E11D5A] mt-0.5">
                  {errors.fullName}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="addr-mobile"
                className="block text-[11px] font-semibold text-slate-700 mb-1"
              >
                Mobile Number *
              </label>
              <input
                id="addr-mobile"
                type="tel"
                inputMode="numeric"
                value={form.mobile}
                onChange={(e) => updateField("mobile", e.target.value)}
                placeholder="10-digit mobile number"
                className={`w-full h-9 px-3 rounded-lg bg-white border text-xs sm:text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#009B9E] ${
                  errors.mobile ? "border-[#E11D5A]" : "border-[#CBD5E1]"
                }`}
              />
              {errors.mobile && (
                <p className="text-[10px] font-medium text-[#E11D5A] mt-0.5">
                  {errors.mobile}
                </p>
              )}
            </div>

            {/* PIN Code near top with auto-fill */}
            <div className="sm:col-span-2">
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="addr-pincode"
                  className="text-[11px] font-semibold text-slate-700"
                >
                  PIN Code *
                </label>
                {pinLookupBusy && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#009B9E]">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    Looking up...
                  </span>
                )}
                {!pinLookupBusy && pinLookupHint && (
                  <span className="text-[10px] font-medium text-[#007F82]">
                    {pinLookupHint}
                  </span>
                )}
              </div>
              <input
                id="addr-pincode"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={form.pinCode}
                onChange={(e) =>
                  updateField(
                    "pinCode",
                    e.target.value.replace(/\D/g, "").slice(0, 6)
                  )
                }
                placeholder="6-digit PIN code (e.g., 678582)"
                className={`w-full h-9 px-3 rounded-lg bg-white border text-xs sm:text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#009B9E] ${
                  errors.pinCode ? "border-[#E11D5A]" : "border-[#CBD5E1]"
                }`}
              />
              {errors.pinCode && (
                <p className="text-[10px] font-medium text-[#E11D5A] mt-0.5">
                  {errors.pinCode}
                </p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="addr-house"
                className="block text-[11px] font-semibold text-slate-700 mb-1"
              >
                House / Building Name & No. *
              </label>
              <input
                id="addr-house"
                type="text"
                value={form.houseBuilding}
                onChange={(e) => updateField("houseBuilding", e.target.value)}
                placeholder="House name, flat/room no., building"
                className={`w-full h-9 px-3 rounded-lg bg-white border text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#009B9E] ${
                  errors.houseBuilding ? "border-[#E11D5A]" : "border-[#CBD5E1]"
                }`}
              />
              {errors.houseBuilding && (
                <p className="text-[10px] font-medium text-[#E11D5A] mt-0.5">
                  {errors.houseBuilding}
                </p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="addr-street"
                className="block text-[11px] font-semibold text-slate-700 mb-1"
              >
                Street / Area / Locality *
              </label>
              <input
                id="addr-street"
                type="text"
                value={form.streetArea}
                onChange={(e) => updateField("streetArea", e.target.value)}
                placeholder="Road name, area, colony, village"
                className={`w-full h-9 px-3 rounded-lg bg-white border text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#009B9E] ${
                  errors.streetArea ? "border-[#E11D5A]" : "border-[#CBD5E1]"
                }`}
              />
              {errors.streetArea && (
                <p className="text-[10px] font-medium text-[#E11D5A] mt-0.5">
                  {errors.streetArea}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="addr-city"
                className="block text-[11px] font-semibold text-slate-700 mb-1"
              >
                City / Town / District *
              </label>
              <input
                id="addr-city"
                type="text"
                value={form.cityDistrict}
                onChange={(e) => updateField("cityDistrict", e.target.value)}
                placeholder="e.g., Mannarkkad / Palakkad"
                className={`w-full h-9 px-3 rounded-lg bg-white border text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#009B9E] ${
                  errors.cityDistrict ? "border-[#E11D5A]" : "border-[#CBD5E1]"
                }`}
              />
              {errors.cityDistrict && (
                <p className="text-[10px] font-medium text-[#E11D5A] mt-0.5">
                  {errors.cityDistrict}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="addr-state"
                className="block text-[11px] font-semibold text-slate-700 mb-1"
              >
                State *
              </label>
              <select
                id="addr-state"
                value={form.state}
                onChange={(e) => updateField("state", e.target.value)}
                className={`w-full h-9 px-2.5 rounded-lg bg-white border text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#009B9E] ${
                  errors.state ? "border-[#E11D5A]" : "border-[#CBD5E1]"
                }`}
              >
                {INDIAN_STATES_AND_UTS.map((stateName) => (
                  <option key={stateName} value={stateName}>
                    {stateName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="addr-landmark"
                className="block text-[11px] font-semibold text-slate-700 mb-1"
              >
                Landmark <span className="text-slate-400 font-normal">(optional)</span>
              </label>
              <input
                id="addr-landmark"
                type="text"
                value={form.landmark}
                onChange={(e) => updateField("landmark", e.target.value)}
                placeholder="e.g., near school / junction / mosque"
                className="w-full h-9 px-3 rounded-lg bg-white border border-[#CBD5E1] text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
              />
            </div>

            <div>
              <label
                htmlFor="addr-alt-phone"
                className="block text-[11px] font-semibold text-slate-700 mb-1"
              >
                Alternate Phone <span className="text-slate-400 font-normal">(optional)</span>
              </label>
              <input
                id="addr-alt-phone"
                type="tel"
                inputMode="numeric"
                value={form.alternatePhone}
                onChange={(e) => updateField("alternatePhone", e.target.value)}
                placeholder="10-digit alternate number"
                className={`w-full h-9 px-3 rounded-lg bg-white border text-xs sm:text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#009B9E] ${
                  errors.alternatePhone ? "border-[#E11D5A]" : "border-[#CBD5E1]"
                }`}
              />
              {errors.alternatePhone && (
                <p className="text-[10px] font-medium text-[#E11D5A] mt-0.5">
                  {errors.alternatePhone}
                </p>
              )}
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <span className="block text-[11px] font-semibold text-slate-700">
                Address Type
              </span>
              <div className="flex items-center gap-2">
                {ADDRESS_TYPES.map((type) => {
                  const active = form.addressType === type;
                  const Icon = TYPE_ICON[type];
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => updateField("addressType", type)}
                      className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-full border text-xs font-semibold transition cursor-pointer ${
                        active
                          ? "bg-[#132238] border-[#132238] text-white"
                          : "bg-white border-[#CBD5E1] text-slate-600 hover:border-[#009B9E]"
                      }`}
                    >
                      <Icon className="w-3 h-3" aria-hidden="true" />
                      <span>{type}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="addr-note"
                className="block text-[11px] font-semibold text-slate-700 mb-1"
              >
                Delivery Note <span className="text-slate-400 font-normal">(optional)</span>
              </label>
              <input
                id="addr-note"
                type="text"
                value={form.deliveryNote}
                onChange={(e) => updateField("deliveryNote", e.target.value)}
                placeholder="e.g., call before arriving, leave at gate"
                className="w-full h-9 px-3 rounded-lg bg-white border border-[#CBD5E1] text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
              />
            </div>

            {addresses.length > 0 && (
              <label className="sm:col-span-2 inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer pt-0.5">
                <input
                  type="checkbox"
                  checked={setAsDefault}
                  onChange={(e) => setSetAsDefault(e.target.checked)}
                  className="w-4 h-4 accent-[#009B9E] rounded"
                />
                <span>Set as default delivery address</span>
              </label>
            )}
          </div>

          <button
            type="submit"
            disabled={saving}
            data-testid="save-address-btn"
            className="w-full h-10 rounded-xl bg-[#009B9E] hover:bg-[#007F82] disabled:opacity-60 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{editingId ? "Update Address" : "Save Address"}</span>
          </button>
        </form>
      )}
    </div>
  );
}
