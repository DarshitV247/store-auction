"use client";

import { CurrencyPicker } from "@/components/currency/CurrencyPicker";
import { LanguageSwitcher } from "@/components/i18n/LanguageSwitcher";
import Image from "next/image";
import Link from "next/link";
import Icon from "@/components/public/Icon/Icon";
import { SHELL, useCategoryLinks } from "@/components/public/LandingData/catalogue";

const SALEROOM_NAMES = ["Jewellery", "Watches", "Carpets", "Cards"] as const;
const SALEROOM_LABELS: Record<(typeof SALEROOM_NAMES)[number], string> = {
  Jewellery: "High Jewellery & Gemstones",
  Watches: "Watches & Timepieces",
  Carpets: "Carpets & Rugs",
  Cards: "Japanese Vintage Cards",
};

const DEPARTMENT_PAGES: Partial<Record<(typeof SALEROOM_NAMES)[number], string>> = {
  Jewellery: "/collections/jewellery",
  Watches: "/collections/watches",
  Carpets: "/collections/carpets",
  Cards: "/collections/japanese-vintage-cards",
};

const COLUMNS = [
  {
    title: "Services & Escrow",
    links: [
      { label: "How Bidding Works", href: "/#how-it-works" },
      { label: "Escrow & Safe Payments", href: "/safe-and-secure" },
      { label: "Consign With Us", href: "/seller" },
      { label: "Insured Shipping", href: "/shipping" },
      { label: "Live Auctions", href: "/live-auctions" },
    ],
  },
  {
    title: "About Provenix",
    links: [
      { label: "The Auction House", href: "/about" },
      { label: "Contact", href: "/contact" },
    ],
  },
  {
    title: "Help & Legal",
    links: [
      { label: "Help & FAQ", href: "/faq" },
      { label: "KYC & Verification", href: "/safe-and-secure" },
      { label: "Conditions of Sale", href: "/terms" },
      { label: "Privacy Policy", href: "/privacy" },
      { label: "Your Account", href: "/login" },
    ],
  },
];

const TRUST = [
  { icon: "verified", label: "KYC verified bidders" },
  { icon: "shield", label: "Escrow-protected settlement" },
  { icon: "local_shipping", label: "Insured transit" },
  { icon: "gavel", label: "Protected checkout" },
];

const SOCIAL = [
  { label: "Instagram", href: "#" },
  { label: "LinkedIn", href: "#" },
  { label: "X / Twitter", href: "#" },
  { label: "Facebook", href: "#" },
];

export default function Footer() {
  const salerooms = useCategoryLinks(SALEROOM_NAMES);

  const columns = [
    {
      title: "Salerooms",
      // The three departments with their own pages link there; the rest open the filtered catalogue.
      links: SALEROOM_NAMES.map((name) => ({ label: SALEROOM_LABELS[name], href: DEPARTMENT_PAGES[name] ?? salerooms[name] })),
    },
    ...COLUMNS,
  ];

  return (
    <footer className="w-full border-t border-neutral-300/50 bg-neutral-50">
      <div className={`${SHELL} grid grid-cols-2 gap-x-5 gap-y-9 py-10 md:gap-[6vh] md:py-[9vh] lg:grid-cols-12 lg:gap-[3vw]`}>
        {/* Phones: the brand across the top, then the link columns two by two. */}
        <div className="col-span-2 flex flex-col gap-4 md:col-span-1 lg:col-span-4">
          <Link href="/" aria-label="Provenix home" className="self-start">
            <Image src="/images/landing/logo.webp" alt="PROVENIX" width={480} height={96} className="h-10 w-auto object-contain" />
          </Link>
          <p className="max-w-xs text-body-md text-neutral-600">
            A digital auction house for rare jewellery, watches, carpets and Japanese vintage cards. Every lot verified, every sale held in escrow.
          </p>
        </div>
        {columns.map((col) => (
          <div key={col.title} className="flex min-w-0 flex-col gap-3.5 md:gap-5 lg:col-span-2">
            <span className="label-caps text-noir">{col.title}</span>
            <ul className="flex flex-col gap-2.5 text-body-sm text-neutral-600 md:gap-3">
              {col.links.map((link) => (
                <li key={link.label}>
                  <Link href={link.href} className="transition-colors hover:text-noir">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="border-y border-neutral-300/50 py-5 md:py-[3vh]">
        <div className={`${SHELL} grid grid-cols-2 gap-x-4 gap-y-3 md:flex md:flex-wrap md:items-center md:justify-between md:gap-x-8`}>
          {TRUST.map((item) => (
            <span
              key={item.label}
              className="label-caps flex items-center gap-2 font-medium tracking-[0.1em] text-neutral-600 max-md:text-[10px] max-md:leading-tight max-md:tracking-[0.06em]"
            >
              <Icon name={item.icon} size={17} className="text-brand-600" />
              {item.label}
            </span>
          ))}
        </div>
      </div>

      <div className={`${SHELL} flex flex-col items-center justify-between gap-4 py-6 md:flex-row md:py-[3.5vh]`}>
        <span className="text-center text-body-sm text-neutral-500">
          © {new Date().getFullYear()} PROVENIX Auctioneers. All rights reserved.
        </span>
        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-3 md:gap-6">
          {SOCIAL.map((s) => (
            <Link key={s.label} href={s.href} className="text-body-sm text-neutral-500 transition-colors hover:text-noir">
              {s.label}
            </Link>
          ))}
          <span className="h-3 w-px bg-neutral-300" />
          <LanguageSwitcher />
          <CurrencyPicker label direction="up" alignRight />
        </div>
      </div>
    </footer>
  );
}
