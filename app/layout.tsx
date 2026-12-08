import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Inter } from "next/font/google";
import { Toaster } from "react-hot-toast";

import { MockApi } from "@/components/MockApi";
import { CurrencyBoot } from "@/components/currency/CurrencyBoot";
import { PortraitOnly } from "@/components/layout/PortraitOnly";
import PublicLoadGate from "@/components/public/Preloader/PublicLoadGate";
import ScrollToTop from "@/components/public/ScrollToTop/ScrollToTop";
import { RouteTransitionProvider } from "@/components/public/Transitions/RouteTransition";
import { AuthProvider } from "@/lib/auth/session-context";
import { LanguageProvider } from "@/lib/i18n/LanguageProvider";
import { cn } from "@/lib/utils";
import "./globals.css";

// The Provenix home page as a front-end-only portfolio piece: the same layout as the real app
// (app/layout.tsx in Provenix), without the AI assistant and visitor tracking, which need its
// server. MockApi answers the page's requests from data/*.json.
const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "PROVENIX | Luxury Auctioneers",
  description:
    "Rare jewellery, watches, carpets and Japanese vintage cards, with protected checkout via certified independent appraisals and secure P2P escrow.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

// The home page is always light.
const themeScript = `
(function () {
  document.documentElement.classList.remove('dark');
  document.documentElement.style.colorScheme = 'light';
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className={cn("font-sans", inter.variable)}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=block"
        />
      </head>
      <body>
        <MockApi />
        <Script id="theme-init" strategy="beforeInteractive" dangerouslySetInnerHTML={{ __html: themeScript }} />
        <Toaster position="top-right" />
        <PortraitOnly />
        <AuthProvider>
          <LanguageProvider>
            <RouteTransitionProvider>
              <PublicLoadGate>{children}</PublicLoadGate>
            </RouteTransitionProvider>
            <CurrencyBoot />
            <ScrollToTop />
          </LanguageProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
