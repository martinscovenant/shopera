import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "../styles/globals.css";

export const metadata: Metadata = {
  title: {
    default: "Shopera — Discover more.",
    template: "%s | Shopera",
  },
  description: "A curated destination for fashion, shoes, bags, accessories and beauty.",
  applicationName: "Shopera",
};

export const viewport: Viewport = {
  themeColor: "#eee7dc",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
