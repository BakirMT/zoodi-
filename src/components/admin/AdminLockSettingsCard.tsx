import { useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Save,
} from "lucide-react";
import { updateAdminLock } from "../../services/api";
import {
  formatLockErrorMessage,
  sanitizePinInput,
  validateAdminLockUpdate,
  writeAdminLockSession,
  type AdminLockMeta,
  type AdminLockType,
} from "../../utils/adminLockUtils";

interface AdminLockSettingsCardProps {
  lockMeta: AdminLockMeta | null;
  lockMetaLoading: boolean;
  onRefreshLockMeta: () => Promise<void>;
  onLockUpdated: (next: AdminLockMeta) => void;
  onNotify: (type: "success" | "error" | "info", text: string) => void;
}

export function AdminLockSettingsCard({
  lockMeta,
  lockMetaLoading,
  onRefreshLockMeta,
  onLockUpdated,
  onNotify,
}: AdminLockSettingsCardProps) {
  const currentMode: AdminLockType = lockMeta?.lockType ?? "password";
  const isConfigured = lockMeta ? lockMeta.configured : true;

  const [newMode, setNewMode] = useState<AdminLockType>(currentMode);
  const [currentPasscode, setCurrentPasscode] = useState("");
  const [newPasscode, setNewPasscode] = useState("");
  const [confirmPasscode, setConfirmPasscode] = useState("");

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    if (lockMeta?.lockType) {
      setNewMode(lockMeta.lockType);
    }
  }, [lockMeta?.lockType]);

  const handleModeChange = (mode: AdminLockType) => {
    if (mode === newMode) return;
    setNewMode(mode);
    setNewPasscode("");
    setConfirmPasscode("");
    setErrorMessage("");
    setSuccessMessage("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    const validation = validateAdminLockUpdate({
      currentPasscode,
      newPasscode,
      confirmPasscode,
      newMode,
    });
    if (!validation.valid) {
      setErrorMessage(validation.error || "Please check your inputs.");
      return;
    }

    setSaving(true);
    try {
      const res = await updateAdminLock({
        currentPasscode,
        newPasscode,
        lockType: newMode,
      });

      if (res.status !== "success") {
        setErrorMessage(formatLockErrorMessage(res));
        return;
      }

      const updatedType = res.lockType ?? newMode;
      const updatedVersion =
        res.lockVersion ?? lockMeta?.lockVersion ?? "";

      if (updatedVersion) {
        writeAdminLockSession({
          unlocked: true,
          lockVersion: updatedVersion,
        });
      }

      onLockUpdated({
        configured: true,
        lockType: updatedType,
        lockVersion: updatedVersion,
      });

      setCurrentPasscode("");
      setNewPasscode("");
      setConfirmPasscode("");
      setShowCurrent(false);
      setShowNew(false);
      setShowConfirm(false);

      const msg =
        res.message ||
        (updatedType === "pin"
          ? "Admin lock updated to PIN."
          : "Admin lock updated to Password.");
      setSuccessMessage(msg);
      onNotify("success", msg);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Could not update the admin lock right now.";
      setErrorMessage(msg);
      onNotify("error", msg);
    } finally {
      setSaving(false);
    }
  };

  const currentLabel =
    currentMode === "pin" ? "Current PIN" : "Current Password";
  const newLabel =
    newMode === "pin" ? "New PIN (4–6 digits)" : "New Password (6+ chars)";
  const confirmLabel =
    newMode === "pin" ? "Confirm New PIN" : "Confirm New Password";

  return (
    <div
      data-testid="admin-lock-settings-card"
      className="bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-6 space-y-5"
    >
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div className="space-y-0.5">
          <h2 className="inline-flex items-center gap-2 text-base sm:text-lg font-bold text-[#132238]">
            <KeyRound className="w-4.5 h-4.5 text-[#009B9E]" aria-hidden="true" />
            <span>Admin Access Lock (Password / PIN)</span>
          </h2>
          <p className="text-xs text-slate-500">
            Change how the admin panel unlocks. Verified securely on the server — never stored in Google Sheet Settings or browser storage.
          </p>
        </div>

        <span
          data-testid="admin-lock-current-mode-badge"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E6F6F6] text-[#007F82] text-xs font-bold shrink-0"
        >
          <Lock className="w-3.5 h-3.5" aria-hidden="true" />
          <span>
            {lockMetaLoading
              ? "Checking Mode..."
              : `Current Mode: ${currentMode === "pin" ? "PIN" : "Password"}`}
          </span>
        </span>
      </div>

      {!lockMetaLoading && lockMeta && !isConfigured && (
        <div
          role="alert"
          data-testid="admin-lock-settings-unconfigured"
          className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 space-y-2"
        >
          <p className="font-semibold">
            Admin lock is not initialized in Google Apps Script yet.
          </p>
          <p className="leading-relaxed">
            Run <code className="font-mono font-bold">resetAdminLockToDefault()</code> once in the Apps Script editor, then refresh status below.
          </p>
          <button
            type="button"
            onClick={() => void onRefreshLockMeta()}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer transition"
          >
            Refresh Status
          </button>
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          data-testid="admin-lock-success-banner"
          className="flex items-start gap-2 rounded-xl border border-[#009B9E]/30 bg-[#E6F6F6] px-3.5 py-2.5 text-xs font-semibold text-[#007F82]"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{successMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          data-testid="admin-lock-error-banner"
          className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-[#E11D5A]"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {/* New Lock Mode Toggle */}
        <fieldset className="space-y-2">
          <legend className="text-xs font-bold uppercase tracking-wider text-slate-500">
            New Lock Mode
          </legend>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              data-testid="admin-lock-mode-pin"
              aria-pressed={newMode === "pin"}
              onClick={() => handleModeChange("pin")}
              className={`h-11 px-4 rounded-xl border text-xs sm:text-sm font-bold transition cursor-pointer ${
                newMode === "pin"
                  ? "bg-[#132238] border-[#132238] text-white"
                  : "bg-[#F8FAFC] border-[#E2E8F0] text-slate-700 hover:border-[#009B9E]"
              }`}
            >
              PIN (4–6 digits)
            </button>
            <button
              type="button"
              data-testid="admin-lock-mode-password"
              aria-pressed={newMode === "password"}
              onClick={() => handleModeChange("password")}
              className={`h-11 px-4 rounded-xl border text-xs sm:text-sm font-bold transition cursor-pointer ${
                newMode === "password"
                  ? "bg-[#132238] border-[#132238] text-white"
                  : "bg-[#F8FAFC] border-[#E2E8F0] text-slate-700 hover:border-[#009B9E]"
              }`}
            >
              Password (6+ chars)
            </button>
          </div>
        </fieldset>

        {/* Three Passcode Fields with Independent Eye Toggles */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {/* Current PIN / Password */}
          <div>
            <label
              htmlFor="admin-lock-current"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              {currentLabel}
            </label>
            <div className="relative">
              <input
                id="admin-lock-current"
                data-testid="admin-lock-current-input"
                type={showCurrent ? "text" : "password"}
                inputMode={currentMode === "pin" ? "numeric" : "text"}
                maxLength={currentMode === "pin" ? 6 : undefined}
                autoComplete="current-password"
                value={currentPasscode}
                onChange={(e) => {
                  const val =
                    currentMode === "pin"
                      ? sanitizePinInput(e.target.value)
                      : e.target.value;
                  setCurrentPasscode(val);
                  if (errorMessage) setErrorMessage("");
                }}
                placeholder={
                  currentMode === "pin"
                    ? "Enter current PIN"
                    : "Enter current password"
                }
                className="w-full h-10 pl-3 pr-10 rounded-xl border border-[#CBD5E1] text-sm text-[#132238] focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
              />
              <button
                type="button"
                data-testid="admin-lock-toggle-current"
                onClick={() => setShowCurrent((prev) => !prev)}
                aria-label={
                  showCurrent ? `Hide ${currentLabel}` : `Show ${currentLabel}`
                }
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                {showCurrent ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {/* New PIN / Password */}
          <div>
            <label
              htmlFor="admin-lock-new"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              {newLabel}
            </label>
            <div className="relative">
              <input
                id="admin-lock-new"
                data-testid="admin-lock-new-input"
                type={showNew ? "text" : "password"}
                inputMode={newMode === "pin" ? "numeric" : "text"}
                maxLength={newMode === "pin" ? 6 : undefined}
                autoComplete="new-password"
                value={newPasscode}
                onChange={(e) => {
                  const val =
                    newMode === "pin"
                      ? sanitizePinInput(e.target.value)
                      : e.target.value;
                  setNewPasscode(val);
                  if (errorMessage) setErrorMessage("");
                }}
                placeholder={
                  newMode === "pin"
                    ? "Enter 4–6 digit PIN"
                    : "Min 6 characters"
                }
                className="w-full h-10 pl-3 pr-10 rounded-xl border border-[#CBD5E1] text-sm text-[#132238] focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
              />
              <button
                type="button"
                data-testid="admin-lock-toggle-new"
                onClick={() => setShowNew((prev) => !prev)}
                aria-label={showNew ? `Hide ${newLabel}` : `Show ${newLabel}`}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                {showNew ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {/* Confirm New PIN / Password */}
          <div>
            <label
              htmlFor="admin-lock-confirm"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              {confirmLabel}
            </label>
            <div className="relative">
              <input
                id="admin-lock-confirm"
                data-testid="admin-lock-confirm-input"
                type={showConfirm ? "text" : "password"}
                inputMode={newMode === "pin" ? "numeric" : "text"}
                maxLength={newMode === "pin" ? 6 : undefined}
                autoComplete="new-password"
                value={confirmPasscode}
                onChange={(e) => {
                  const val =
                    newMode === "pin"
                      ? sanitizePinInput(e.target.value)
                      : e.target.value;
                  setConfirmPasscode(val);
                  if (errorMessage) setErrorMessage("");
                }}
                placeholder={
                  newMode === "pin" ? "Re-enter new PIN" : "Re-enter password"
                }
                className="w-full h-10 pl-3 pr-10 rounded-xl border border-[#CBD5E1] text-sm text-[#132238] focus:outline-none focus:ring-2 focus:ring-[#009B9E]"
              />
              <button
                type="button"
                data-testid="admin-lock-toggle-confirm"
                onClick={() => setShowConfirm((prev) => !prev)}
                aria-label={
                  showConfirm ? `Hide ${confirmLabel}` : `Show ${confirmLabel}`
                }
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                {showConfirm ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
        </div>

        <button
          type="submit"
          data-testid="admin-lock-save-btn"
          disabled={saving || lockMetaLoading || !isConfigured}
          className="w-full sm:w-auto h-11 px-6 rounded-xl bg-[#132238] hover:bg-[#1C3150] disabled:opacity-60 text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition"
        >
          {saving ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          <span>
            {saving
              ? "Updating Lock..."
              : newMode === "pin"
                ? "Save New PIN"
                : "Save New Password"}
          </span>
        </button>
      </form>
    </div>
  );
}
