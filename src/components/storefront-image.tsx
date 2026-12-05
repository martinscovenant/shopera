"use client";

import Image from "next/image";
import { useState } from "react";

interface Props {
  src: string;
  alt: string;
  className?: string;
  width: number;
  height: number;
  sizes?: string;
  priority?: boolean;
}

export function StorefrontImage({
  src,
  alt,
  className,
  width,
  height,
  sizes,
  priority = false,
}: Props) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (failedSrc === src) {
    return (
      <div className={`storefront-image-placeholder ${className ?? ""}`} role="img" aria-label={alt}>
        <span>SHOPERA</span>
      </div>
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      className={className}
      width={width}
      height={height}
      sizes={sizes}
      priority={priority}
      unoptimized
      onError={() => setFailedSrc(src)}
    />
  );
}
