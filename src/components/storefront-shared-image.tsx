"use client";

import type { ReactNode } from "react";
import { motion } from "motion/react";

export function StorefrontSharedImage({
  layoutId,
  className,
  children,
}: {
  layoutId: string;
  className: string;
  children: ReactNode;
}) {
  return (
    <motion.div
      layoutId={layoutId}
      className={className}
      transition={{
        layout: {
          duration: 0.72,
          ease: [0.22, 1, 0.36, 1],
        },
      }}
    >
      {children}
    </motion.div>
  );
}
