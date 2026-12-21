const HERO_IMAGE_URL = "/src/assets/images/hero_streetwear_banner_1797786479772.jpg";

interface HeroBannerProps {
  onShopNow: () => void;
}

export function HeroBanner({ onShopNow }: HeroBannerProps) {
  return (
    <section
      aria-label="Featured collection promotion"
      className="relative overflow-hidden rounded-2xl border border-[#E2E8F0] shadow-xs bg-[#F1F5F9] min-h-[190px] sm:min-h-[260px] md:min-h-[300px] flex items-center"
    >
      {/* Full-bleed campaign photography framed to keep the model's head cleanly visible */}
      <img
        src={HERO_IMAGE_URL}
        alt="Model wearing ZOODI heavyweight black oversized t-shirt and olive khaki joggers"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover object-[76%_6%] sm:object-[68%_8%]"
      />

      {/* Measured contrast scrim ensuring crisp text readability */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-[#F8FAFC]/95 via-[#F8FAFC]/88 sm:via-[#F8FAFC]/55 to-transparent"
      />

      {/* Subtle brand color ribbon along right edge */}
      <div
        aria-hidden="true"
        className="absolute top-0 right-0 w-2 sm:w-2.5 h-full bg-gradient-to-b from-[#009B9E] via-[#F59E0B] to-[#E11D5A]"
      />

      {/* Left copy */}
      <div className="relative z-10 max-w-[58%] sm:max-w-lg p-5 sm:p-9 md:p-12 space-y-2.5 sm:space-y-4">
        <h1
          className="text-xl sm:text-3xl md:text-4xl font-extrabold tracking-tight text-[#132238] leading-[1.12]"
          style={{ textWrap: "balance" }}
        >
          ZOODI Streetwear Collection
        </h1>
        <p className="text-xs sm:text-sm md:text-base text-slate-700 font-medium leading-snug">
          Flat 20% Off | Heavyweight Tees &amp; Joggers
        </p>
        <div className="pt-1">
          <button
            type="button"
            onClick={onShopNow}
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-[#132238] hover:bg-[#1C3150] active:scale-[0.98] text-white text-xs sm:text-sm font-semibold shadow-sm transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009B9E] focus-visible:ring-offset-2"
          >
            Shop Now
          </button>
        </div>
      </div>
    </section>
  );
}
