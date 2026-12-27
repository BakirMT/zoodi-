import { useEffect, useState } from "react";
import { Bell, BellOff, CheckCircle2, Loader2 } from "lucide-react";
import {
  getNotificationStatus,
  isIosSafariNotStandalone,
  promptForNotifications,
  type NotificationStatus,
} from "../services/oneSignal";

interface NotificationOptInCardProps {
  userEmail?: string | null;
  title?: string;
  description?: string;
  compact?: boolean;
  onNotify?: (type: "success" | "error" | "info", text: string) => void;
}

const IOS_MALAYALAM_TIP =
  "iPhone-ൽ ആപ്പും നോട്ടിഫിക്കേഷനും ലഭിക്കാൻ Share → Add to Home Screen ചെയ്ത് ഹോം സ്ക്രീനിൽ നിന്ന് തുറന്നശേഷം Enable Notifications അമർത്തുക.";

export function NotificationOptInCard({
  userEmail,
  title = "Order Notifications",
  description = "Get instant updates when your order is confirmed, packed, shipped, or delivered.",
  compact = false,
  onNotify,
}: NotificationOptInCardProps) {
  const [status, setStatus] = useState<NotificationStatus>(() =>
    getNotificationStatus()
  );
  const [busy, setBusy] = useState(false);
  const showIosTip = isIosSafariNotStandalone();

  useEffect(() => {
    setStatus(getNotificationStatus());
  }, []);

  const handleEnable = async () => {
    setBusy(true);
    try {
      const next = await promptForNotifications(userEmail);
      setStatus(next);
      if (next === "enabled") {
        onNotify?.("success", "Order notifications enabled");
      } else if (next === "blocked") {
        onNotify?.(
          "error",
          "Notifications are blocked in your browser settings."
        );
      } else if (next === "unconfigured") {
        onNotify?.(
          "info",
          "Push notifications will activate once configured for this store."
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const statusMeta: Record<
    NotificationStatus,
    { label: string; className: string }
  > = {
    enabled: {
      label: "Enabled",
      className: "bg-[#E6F6F6] text-[#007F82] border-[#009B9E]/30",
    },
    blocked: {
      label: "Blocked in browser settings",
      className: "bg-rose-50 text-[#E11D5A] border-rose-200",
    },
    default: {
      label: "Tap to enable",
      className: "bg-amber-50 text-amber-800 border-amber-200",
    },
    unconfigured: {
      label: "Coming soon",
      className: "bg-slate-100 text-slate-600 border-[#CBD5E1]",
    },
    unsupported: {
      label: "Not supported here",
      className: "bg-slate-100 text-slate-600 border-[#CBD5E1]",
    },
  };

  const meta = statusMeta[status];

  return (
    <div
      data-testid="notification-optin-card"
      className={`bg-white rounded-2xl border border-[#E2E8F0] ${
        compact ? "p-3.5 space-y-2.5" : "p-4 sm:p-5 space-y-3"
      }`}
    >
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
              status === "enabled"
                ? "bg-[#E6F6F6] text-[#009B9E]"
                : status === "blocked"
                  ? "bg-rose-50 text-[#E11D5A]"
                  : "bg-slate-100 text-[#132238]"
            }`}
          >
            {status === "enabled" ? (
              <CheckCircle2 className="w-4.5 h-4.5" aria-hidden="true" />
            ) : status === "blocked" ? (
              <BellOff className="w-4.5 h-4.5" aria-hidden="true" />
            ) : (
              <Bell className="w-4.5 h-4.5" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center flex-wrap gap-2">
              <h3 className="text-sm font-bold text-[#132238]">{title}</h3>
              <span
                data-testid="notification-status-badge"
                className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-bold leading-none ${meta.className}`}
              >
                {meta.label}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5 leading-snug">
              {description}
            </p>
          </div>
        </div>

        <button
          type="button"
          data-testid="enable-notifications-btn"
          disabled={
            busy ||
            status === "enabled" ||
            status === "blocked" ||
            status === "unsupported"
          }
          onClick={() => void handleEnable()}
          className={`inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-xl text-xs font-bold transition shrink-0 cursor-pointer disabled:cursor-not-allowed ${
            status === "enabled"
              ? "bg-[#E6F6F6] text-[#007F82] disabled:opacity-90"
              : "bg-[#009B9E] hover:bg-[#007F82] text-white disabled:opacity-50"
          }`}
        >
          {busy ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : status === "enabled" ? (
            <CheckCircle2 className="w-3.5 h-3.5" />
          ) : (
            <Bell className="w-3.5 h-3.5" />
          )}
          <span>
            {status === "enabled"
              ? "Notifications On"
              : "Enable Order Notifications"}
          </span>
        </button>
      </div>

      {showIosTip && (
        <p
          data-testid="ios-push-tip"
          className="text-xs leading-relaxed text-[#132238] bg-[#F2FAFA] border border-[#009B9E]/25 rounded-xl px-3 py-2.5"
        >
          {IOS_MALAYALAM_TIP}
        </p>
      )}
    </div>
  );
}
