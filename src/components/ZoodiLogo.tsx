import { CONFIG } from "../config";

interface ZoodiLogoProps {
  className?: string;
}

/**
 * Renders the official transparent horizontal ZOODI COLLECTION logo
 * directly from the uploaded high-resolution asset.
 */
export function ZoodiLogo({ className = "h-8 md:h-10" }: ZoodiLogoProps) {
  return (
    <img
      src={CONFIG.LOGO_URL}
      alt="ZOODI Collection"
      className={`${className} w-auto object-contain select-none`}
      decoding="async"
    />
  );
}
