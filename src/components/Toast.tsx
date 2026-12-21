import { AlertCircle, CheckCircle2, Info } from "lucide-react";
import type { ToastMessage } from "../types";

interface ToastProps {
  toast: ToastMessage | null;
}

export function Toast({ toast }: ToastProps) {
  if (!toast) return null;

  const styles =
    toast.type === "success"
      ? "bg-[#132238] text-white border-[#009B9E]"
      : toast.type === "error"
        ? "bg-[#E11D5A] text-white border-rose-300"
        : "bg-[#132238] text-white border-slate-600";

  const Icon =
    toast.type === "success"
      ? CheckCircle2
      : toast.type === "error"
        ? AlertCircle
        : Info;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-[60] px-4 w-full max-w-sm pointer-events-none"
    >
      <div
        className={`flex items-center gap-2.5 px-4 py-3 rounded-xl border shadow-xl text-sm font-medium ${styles}`}
      >
        <Icon className="w-4 h-4 shrink-0" />
        <span className="leading-snug">{toast.text}</span>
      </div>
    </div>
  );
}
