"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import Icon from "@/components/public/Icon/Icon";
import { accountLinksFor } from "@/lib/auth/accountLinks";
import { useAuth } from "@/lib/auth/session-context";

// The public site's phone furniture, shared by the phone home page (MobileHome) and the navbar on
// every other public page: the catalogue search field and the bottom tab bar.

/** Search the catalogue: opens the lots page with the words already in its search box. */
export function MobileSearchBar({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const [query, setQuery] = useState("");

  function submit(event: FormEvent) {
    event.preventDefault();
    const words = query.trim();
    router.push(words ? `/browse-properties?q=${encodeURIComponent(words)}` : "/browse-properties");
  }

  return (
    <form
      role="search"
      onSubmit={submit}
      className={`flex min-w-0 flex-1 items-center gap-2 rounded-xl bg-white shadow-sm ${compact ? "h-10 px-3" : "h-11 px-3.5"}`}
    >
      <Icon name="search" size={compact ? 18 : 20} className="shrink-0 text-neutral-500" />
      <input
        type="search"
        enterKeyHint="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={compact ? "Search lots…" : "Search jewellery, watches, art…"}
        aria-label="Search lots"
        className="min-w-0 flex-1 bg-transparent text-[15px] text-noir placeholder:text-neutral-400 focus:outline-none"
      />
      {query ? (
        <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="text-neutral-400">
          <Icon name="close" size={18} />
        </button>
      ) : null}
    </form>
  );
}

/** The public bottom bar on a phone: home, catalogue, live sales, selling and the visitor's account. */
export function PublicTabBar() {
  const pathname = usePathname();
  const { session, accessToken, isLoading } = useAuth();
  const signedIn = !!session && !!accessToken;

  // The body leaves room for the bar (globals.css, body.has-tabbar).
  useEffect(() => {
    document.body.classList.add("has-tabbar");
    return () => document.body.classList.remove("has-tabbar");
  }, []);

  const account =
    signedIn && session
      ? { label: "Account", href: accountLinksFor(session).dashboard, icon: "person" }
      : { label: isLoading ? "Account" : "Sign In", href: "/login", icon: isLoading ? "person" : "login" };
  const tabs = [
    { label: "Home", href: "/", icon: "home" },
    { label: "Browse", href: "/browse-properties", icon: "grid_view" },
    { label: "Live", href: "/live-auctions", icon: "gavel" },
    { label: "Sell", href: "/seller", icon: "sell" },
    account,
  ];
  // A lot page counts as browsing; the home tab only for the home page itself.
  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-neutral-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
    >
      <ul className="grid h-16 grid-cols-5">
        {tabs.map((tab) => {
          const active = isActive(tab.href);
          return (
            <li key={tab.label}>
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`flex h-full flex-col items-center justify-center gap-0.5 ${
                  active ? "text-brand-600" : "text-neutral-500"
                }`}
              >
                <Icon name={tab.icon} size={24} filled={active} />
                <span className={`text-[10.5px] ${active ? "font-semibold" : ""}`}>{tab.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
