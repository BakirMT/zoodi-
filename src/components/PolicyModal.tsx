import { useEffect } from "react";
import { FileText, Mail, MapPin, ShieldCheck, Truck, Undo2, X } from "lucide-react";
import { CONFIG } from "../config";
import type { StorefrontSettings } from "../types";
import { isSettingTrue } from "../utils/settingsUtils";
import { buildWhatsAppUrl, normalizeWhatsAppNumber } from "../utils/whatsappUtils";
import { WhatsAppIcon } from "./WhatsAppIcon";

export type PolicyModalType =
  | "contact"
  | "shipping"
  | "returns"
  | "privacy"
  | "terms";

interface PolicyModalProps {
  type: PolicyModalType | null;
  settings: StorefrontSettings;
  onClose: () => void;
}

export function PolicyModal({ type, settings, onClose }: PolicyModalProps) {
  useEffect(() => {
    if (!type) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [type, onClose]);

  if (!type) return null;

  const waNumber = normalizeWhatsAppNumber(settings.support_whatsapp);
  const waHref = buildWhatsAppUrl(
    settings.support_whatsapp,
    `Hello ${CONFIG.STORE_NAME}, I need help with my order.`
  );
  const email = settings.support_email.trim();
  const location = settings.store_location.trim() || "Mannarkkad, Kerala";
  const deliveryCharge = settings.delivery_charge_inr || "60";
  const freeAbove = settings.free_delivery_above_inr || "999";
  const etaText = settings.delivery_eta_text || "3-5 business days";
  const returnDays = settings.return_policy_days || "7";
  const codEnabled = isSettingTrue(settings.cod_enabled);
  const upiEnabled =
    isSettingTrue(settings.upi_enabled) && settings.upi_id.trim().length > 0;

  const meta: Record<
    PolicyModalType,
    { title: string; icon: typeof Truck; subtitle: string }
  > = {
    contact: {
      title: "Contact & Support",
      icon: MapPin,
      subtitle: "Reach our team quickly for order help or sizing queries.",
    },
    shipping: {
      title: "Shipping & Delivery Policy",
      icon: Truck,
      subtitle: "Clear delivery charges, dispatch timelines, and payment options.",
    },
    returns: {
      title: "Return, Exchange & Cancellation",
      icon: Undo2,
      subtitle: "Hassle-free support for size/color exchanges and order updates.",
    },
    privacy: {
      title: "Privacy Policy",
      icon: ShieldCheck,
      subtitle: "How ZOODI Collection handles your account and order information.",
    },
    terms: {
      title: "Terms & Conditions",
      icon: FileText,
      subtitle: "Store policies for ordering, pricing, offers, and delivery.",
    },
  };

  const current = meta[type];
  const Icon = current.icon;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={current.title}
      data-testid={`policy-modal-${type}`}
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center sm:p-4"
    >
      <div
        className="fixed inset-0 bg-[#132238]/60 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full sm:max-w-lg max-h-[88vh] bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-[#E2E8F0] flex flex-col overflow-hidden">
        <div className="shrink-0 px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#E6F6F6] text-[#009B9E] flex items-center justify-center shrink-0">
              <Icon className="w-4.5 h-4.5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-[#132238] truncate">
                {current.title}
              </h2>
              <p className="text-xs text-slate-500 truncate">{current.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close policy dialog"
            className="w-8 h-8 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-sm text-slate-600 leading-relaxed">
          {type === "contact" && (
            <>
              <div className="space-y-3">
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#E6F6F6] border border-[#009B9E]/30 hover:bg-[#d5f0f0] transition"
                >
                  <div className="flex items-center gap-3">
                    <WhatsAppIcon className="w-5 h-5 text-[#007F82] shrink-0" />
                    <div>
                      <p className="text-xs font-bold text-[#132238]">
                        WhatsApp Support
                      </p>
                      <p className="text-xs text-[#007F82] tabular-nums">
                        +{waNumber}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-[#007F82]">
                    Chat &rarr;
                  </span>
                </a>

                {email && (
                  <a
                    href={`mailto:${email}`}
                    className="flex items-center gap-3 p-3.5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] hover:border-[#009B9E] transition"
                  >
                    <Mail className="w-4.5 h-4.5 text-[#009B9E] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#132238]">Email</p>
                      <p className="text-xs text-slate-600 break-all">{email}</p>
                    </div>
                  </a>
                )}

                <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0]">
                  <MapPin className="w-4.5 h-4.5 text-[#009B9E] shrink-0" />
                  <div>
                    <p className="text-xs font-bold text-[#132238]">
                      Store Location
                    </p>
                    <p className="text-xs text-slate-600">{location}</p>
                  </div>
                </div>
              </div>
              <p className="text-xs text-slate-500">
                Please share your Order ID when contacting us so we can assist you faster.
              </p>
            </>
          )}

          {type === "shipping" && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
                  <p className="text-[11px] font-semibold text-slate-500">
                    Standard Delivery
                  </p>
                  <p className="text-base font-extrabold text-[#132238] tabular-nums mt-0.5">
                    ₹{deliveryCharge}
                  </p>
                </div>
                <div className="rounded-xl bg-[#E6F6F6] border border-[#009B9E]/30 p-3">
                  <p className="text-[11px] font-semibold text-[#007F82]">
                    Free Delivery
                  </p>
                  <p className="text-base font-extrabold text-[#007F82] tabular-nums mt-0.5">
                    {Number(freeAbove) > 0
                      ? `Above ₹${freeAbove}`
                      : "Standard rates"}
                  </p>
                </div>
              </div>
              <p>
                <strong className="text-[#132238]">Estimated Delivery:</strong>{" "}
                Orders are dispatched promptly and typically arrive within{" "}
                <strong className="text-[#132238]">{etaText}</strong> depending on
                your PIN code and courier serviceability.
              </p>
              <p>
                <strong className="text-[#132238]">Payment Options:</strong>{" "}
                {[
                  codEnabled ? "Cash on Delivery (COD)" : "",
                  upiEnabled ? "UPI (GPay / PhonePe / Paytm)" : "",
                ]
                  .filter(Boolean)
                  .join(" and ") || "Confirmed directly on WhatsApp"}
                .
              </p>
              <p className="text-xs text-slate-500">
                Tracking ID and courier details are updated in your Profile &rarr;
                My Orders as soon as your parcel is shipped.
              </p>
            </div>
          )}

          {type === "returns" && (
            <div className="space-y-3">
              <p>
                We offer a{" "}
                <strong className="text-[#132238]">
                  {returnDays}-day return & exchange window
                </strong>{" "}
                from the date of delivery for unused items in original condition
                with tags intact.
              </p>
              <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 space-y-1.5 text-xs">
                <p className="font-bold text-[#132238]">
                  How to request an exchange or cancellation:
                </p>
                <p>1. Cancellations are accepted before the order is shipped.</p>
                <p>
                  2. For size or color exchanges, message us on WhatsApp with your
                  Order ID and a quick photo of the item.
                </p>
                <p>
                  3. Damaged or wrong items are replaced at no extra charge.
                </p>
              </div>
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full h-11 rounded-xl bg-[#009B9E] hover:bg-[#007F82] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition"
              >
                <WhatsAppIcon className="w-4 h-4" />
                <span>Request Support on WhatsApp</span>
              </a>
            </div>
          )}

          {type === "privacy" && (
            <div className="space-y-3">
              <p>
                <strong className="text-[#132238]">ZOODI Collection</strong>{" "}
                respects your privacy and collects only the details needed to
                deliver your orders smoothly.
              </p>
              <ul className="space-y-2 list-disc pl-5 text-xs sm:text-sm">
                <li>
                  <strong>Google Sign-In / Account:</strong> Used solely to
                  personalize your profile, keep your favorites, and match your
                  order history.
                </li>
                <li>
                  <strong>Saved Addresses:</strong> Stored securely so you can
                  check out faster without retyping delivery details.
                </li>
                <li>
                  <strong>Order Records:</strong> Your name, phone number, email,
                  and address are used exclusively for order fulfillment, courier
                  delivery, and WhatsApp order support.
                </li>
                <li>
                  <strong>Push Notifications:</strong> Completely optional and
                  enabled only when you tap &ldquo;Enable Order Notifications&rdquo;.
                </li>
                <li>
                  <strong>No Data Selling:</strong> We never sell or rent your
                  personal information to third parties.
                </li>
              </ul>
            </div>
          )}

          {type === "terms" && (
            <div className="space-y-3">
              <p>
                By placing an order with{" "}
                <strong className="text-[#132238]">ZOODI Collection</strong>{" "}
                ({location}), you agree to the following store terms:
              </p>
              <ul className="space-y-2 list-disc pl-5 text-xs sm:text-sm">
                <li>
                  <strong>Product Availability &amp; Pricing:</strong> Prices are
                  listed in INR (₹). Festival or event offers apply only while
                  the linked event is active and before its end date.
                </li>
                <li>
                  <strong>Promo &amp; Coupon Codes:</strong> Only one coupon code
                  may be applied per order and minimum order requirements must
                  be met.
                </li>
                <li>
                  <strong>Order Confirmation:</strong> Orders are confirmed once
                  verified by our team on WhatsApp. We reserve the right to
                  cancel orders if an item sells out before dispatch.
                </li>
                <li>
                  <strong>Cancellations &amp; Returns:</strong> Orders can be
                  cancelled while status is <em>Pending</em>. Eligible returns or
                  exchanges must be requested within{" "}
                  <strong>{returnDays} days</strong> of delivery for unused
                  items in original packaging.
                </li>
                <li>
                  <strong>Support:</strong> Reach us on WhatsApp at{" "}
                  <strong className="tabular-nums">+{waNumber}</strong>
                  {email ? (
                    <>
                      {" "}
                      or email <strong>{email}</strong>
                    </>
                  ) : null}{" "}
                  for any order questions.
                </li>
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
