"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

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
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (failed) {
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
      onError={() => setFailed(true)}
    />
  );
}
