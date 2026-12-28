import { useEffect, useState } from "react";
import { Ruler, X } from "lucide-react";

type SizeSection = "Men" | "Women" | "Kids";

interface SizeRow {
  size: string;
  chest: string;
  waist: string;
  length: string;
}

const SIZE_CHARTS: Record<SizeSection, SizeRow[]> = {
  Men: [
    { size: "S", chest: '38" / 97 cm', waist: '32" / 81 cm', length: '27" / 69 cm' },
    { size: "M", chest: '40" / 102 cm', waist: '34" / 86 cm', length: '28" / 71 cm' },
    { size: "L", chest: '42" / 107 cm', waist: '36" / 91 cm', length: '29" / 74 cm' },
    { size: "XL", chest: '44" / 112 cm', waist: '38" / 97 cm', length: '30" / 76 cm' },
    { size: "XXL", chest: '46" / 117 cm', waist: '40" / 102 cm', length: '31" / 79 cm' },
  ],
  Women: [
    { size: "XS", chest: '32" / 81 cm', waist: '26" / 66 cm', length: '24" / 61 cm' },
    { size: "S", chest: '34" / 86 cm', waist: '28" / 71 cm', length: '25" / 64 cm' },
    { size: "M", chest: '36" / 91 cm', waist: '30" / 76 cm', length: '26" / 66 cm' },
    { size: "L", chest: '38" / 97 cm', waist: '32" / 81 cm', length: '27" / 69 cm' },
    { size: "XL", chest: '40" / 102 cm', waist: '34" / 86 cm', length: '28" / 71 cm' },
  ],
  Kids: [
    { size: "2-3Y", chest: '22" / 56 cm', waist: '20" / 51 cm', length: '15" / 38 cm' },
    { size: "4-5Y", chest: '24" / 61 cm', waist: '21" / 53 cm', length: '17" / 43 cm' },
    { size: "6-7Y", chest: '26" / 66 cm', waist: '22" / 56 cm', length: '19" / 48 cm' },
    { size: "8-9Y", chest: '28" / 71 cm', waist: '24" / 61 cm', length: '21" / 53 cm' },
    { size: "10-12Y", chest: '30" / 76 cm', waist: '26" / 66 cm', length: '23" / 58 cm' },
  ],
};

interface SizeGuideModalProps {
  open: boolean;
  defaultSection?: string;
  onClose: () => void;
}

export function SizeGuideModal({
  open,
  defaultSection,
  onClose,
}: SizeGuideModalProps) {
  const resolveDefault = (raw?: string): SizeSection => {
    const clean = (raw ?? "").trim().toLowerCase();
    if (clean === "women") return "Women";
    if (clean === "kids") return "Kids";
    return "Men";
  };

  const [section, setSection] = useState<SizeSection>(() =>
    resolveDefault(defaultSection)
  );

  useEffect(() => {
    if (open) {
      setSection(resolveDefault(defaultSection));
    }
  }, [open, defaultSection]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const rows = SIZE_CHARTS[section];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Fashion size guide"
      data-testid="size-guide-modal"
      className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center sm:p-4"
    >
      <div
        className="fixed inset-0 bg-[#132238]/60 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full sm:max-w-lg max-h-[85vh] bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-[#E2E8F0] flex flex-col overflow-hidden">
        <div className="shrink-0 px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#E6F6F6] text-[#009B9E] flex items-center justify-center shrink-0">
              <Ruler className="w-4.5 h-4.5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#132238]">Size Guide</h2>
              <p className="text-xs text-slate-500">
                Standard measurements (inches / cm)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close size guide"
            className="w-8 h-8 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          <div
            role="tablist"
            aria-label="Size chart category"
            className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl border border-[#E2E8F0]"
          >
            {(["Men", "Women", "Kids"] as SizeSection[]).map((tab) => (
              <button
                key={tab}
                role="tab"
                type="button"
                aria-selected={section === tab}
                onClick={() => setSection(tab)}
                className={`h-8 rounded-lg text-xs font-bold transition cursor-pointer ${
                  section === tab
                    ? "bg-white text-[#132238] shadow-xs"
                    : "text-slate-500 hover:text-[#132238]"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#132238]">
                  <th className="py-2.5 px-3 font-bold">Size</th>
                  <th className="py-2.5 px-3 font-bold">Chest</th>
                  <th className="py-2.5 px-3 font-bold">Waist</th>
                  <th className="py-2.5 px-3 font-bold">Length</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] tabular-nums">
                {rows.map((row) => (
                  <tr key={row.size} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3 font-bold text-[#007F82]">
                      {row.size}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                      {row.chest}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                      {row.waist}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                      {row.length}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="text-[11px] text-slate-500 leading-relaxed">
            Measurements are garment averages and may vary by ±0.5–1 inch depending on fabric and fit. For relaxed or oversized styles, order your regular size. Need help? Message us on WhatsApp.
          </p>
        </div>
      </div>
    </div>
  );
}
