import { useState } from "react";
import { Download, Share, X } from "lucide-react";
import { usePWAInstall } from "../hooks/usePWAInstall";

const DISMISS_STORAGE_KEY = "zoodi_install_prompt_dismissed";

export function InstallAppCard() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(DISMISS_STORAGE_KEY) === "1";
    } catch {
      return false;
    }
  });

  if (isInstalled || dismissed || (!isInstallable && !isIOS)) {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(DISMISS_STORAGE_KEY, "1");
    } catch {
      // Ignore storage restrictions
    }
  };

  return (
    <div
      data-testid="install-app-card"
      className="bg-white rounded-2xl border border-[#E2E8F0] p-4 flex items-start gap-3 shadow-2xs"
    >
      <img
        src="/icons/icon-192.png"
        alt="ZOODI app icon"
        className="w-11 h-11 rounded-xl border border-[#E2E8F0] bg-white object-contain shrink-0"
      />

      <div className="flex-1 min-w-0 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[#132238] leading-snug">
              Install ZOODI App
            </h2>
            {isInstallable ? (
              <p className="text-xs text-slate-500 mt-0.5">
                Get faster home-screen access and a full-screen shopping experience.
              </p>
            ) : (
              <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                <Share
                  className="w-3.5 h-3.5 text-[#009B9E] inline mr-1 -mt-0.5 shrink-0"
                  aria-hidden="true"
                />
                <span>
                  iPhone-ൽ ആപ്പും നോട്ടിഫിക്കേഷനും ലഭിക്കാൻ Share → Add to Home Screen ചെയ്ത് ഹോം സ്ക്രീനിൽ നിന്ന് തുറന്നശേഷം Enable Notifications അമർത്തുക.
                </span>
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dismiss install prompt"
            className="w-7 h-7 rounded-full flex items-center justify-center text-slate-400 hover:bg-slate-100 hover:text-[#132238] cursor-pointer shrink-0 -mt-1 -mr-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isInstallable && (
          <button
            type="button"
            data-testid="install-app-btn"
            onClick={() => void install()}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-xl bg-[#132238] hover:bg-[#1C3150] text-white text-xs font-bold transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Install ZOODI App</span>
          </button>
        )}
      </div>
    </div>
  );
}
