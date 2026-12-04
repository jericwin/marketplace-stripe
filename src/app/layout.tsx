import type { Metadata, Viewport } from "next";
import { SiteHeader } from "@/components/site-header";
import "./globals.css";

const productionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const metadata: Metadata = {
  metadataBase: productionHost ? new URL(`https://${productionHost}`) : undefined,
  title: { default: "Marketplace", template: "%s · Marketplace" },
  description: "Buy and sell locally. Post a listing with a photo in a minute and message sellers directly.",
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body className="flex min-h-dvh flex-col text-[15px] leading-[1.34]">
        <SiteHeader />
        {children}
      </body>
    </html>
  );
}
