import Image from "next/image";
import { cn } from "@/lib/utils";

interface BrandMarkProps {
  name: string;
  logoUrl?: string | null;
  size?: number;
  className?: string;
}

/**
 * Displays the restaurant logo when set, or the warm ScanDhaba flame-over-plate mark.
 */
export function BrandMark({
  name,
  logoUrl,
  size = 32,
  className,
}: BrandMarkProps) {
  if (logoUrl) {
    return (
      <span
        className={cn(
          "relative inline-block shrink-0 overflow-hidden rounded-[10px] bg-[#FFF1E6] ring-1 ring-[#E7E5E4]",
          className
        )}
        style={{ width: size, height: size }}
      >
        <Image
          src={logoUrl}
          alt={name}
          fill
          sizes={`${size}px`}
          className="object-cover"
        />
      </span>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={cn("shrink-0", className)}
    >
      <rect width="32" height="32" rx="10" fill="#FFF1E6" />
      <path
        d="M16 7C13.5 10.5 11 13.2 11 17C11 19.7614 13.2386 22 16 22C18.7614 22 21 19.7614 21 17C21 13.2 18.5 10.5 16 7Z"
        fill="#F97316"
      />
      <path
        d="M9 23.5H23"
        stroke="#1F2937"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}
