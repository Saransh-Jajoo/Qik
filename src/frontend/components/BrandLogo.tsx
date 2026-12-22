"use client";

import Image from "next/image";
import { APP_NAME } from "@/shared/constants";
import type { Theme } from "@/frontend/lib/types";

type BrandLogoProps = {
  theme: Theme;
  variant?: "wordmark" | "mark";
  size?: "sm" | "md" | "lg";
  className?: string;
};

const WORDMARK_HEIGHT = {
  sm: 24,
  md: 28,
  lg: 34
} as const;

const MARK_SIZE = {
  sm: 26,
  md: 32,
  lg: 40
} as const;

export default function BrandLogo({
  theme,
  variant = "wordmark",
  size = "md",
  className = ""
}: BrandLogoProps) {
  if (variant === "mark") {
    const dim = MARK_SIZE[size];
    return (
      <span
        className={`brand-mark-wrap ${className}`.trim()}
        style={{ width: dim, height: dim }}
      >
        <Image
          src="/favicon.svg"
          alt={APP_NAME}
          width={138}
          height={131}
          priority
          className="brand-mark-img"
        />
      </span>
    );
  }

  const height = WORDMARK_HEIGHT[size];
  const isLight = theme === "light";
  const src = isLight ? "/logo-light.svg" : "/logo-dark.svg";
  // Original SVG aspect ratios:
  // logo-dark.svg: 570 x 276 (cropped glyph area ~461 x 175)
  // logo-light.svg: 609 x 312 (cropped glyph area ~454 x 172)
  const width = Math.round(height * (isLight ? 2.58 : 2.58));

  return (
    <span
      className={`brand-logo-wrap ${isLight ? "is-light" : "is-dark"} ${className}`.trim()}
      style={{ height, width }}
      aria-label={APP_NAME}
    >
      <Image
        src={src}
        alt={APP_NAME}
        width={isLight ? 609 : 570}
        height={isLight ? 312 : 276}
        priority
        className="brand-logo-img"
      />
    </span>
  );
}
