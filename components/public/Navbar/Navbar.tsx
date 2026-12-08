"use client";

import { CurrencyPicker } from "@/components/currency/CurrencyPicker";
import { LanguageSwitcher } from "@/components/i18n/LanguageSwitcher";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Icon from "@/components/public/Icon/Icon";
import { MobileSearchBar, PublicTabBar } from "@/components/public/MobileChrome/MobileChrome";
import { useAuth } from "@/lib/auth/session-context";
import { accountLinksFor, initialsOf, shortName } from "@/lib/auth/accountLinks";
import { resolveMinioUrl } from "@/lib/utils/resolveMinioUrl";
import { SHELL } from "@/components/public/LandingData/catalogue";


// The query string, read straight from the location. Every navigation re-renders the page that
// owns this navbar, so a fresh read per render stays current - and unlike useSearchParams it does
// not force a Suspense boundary onto every page the navbar appears on.
const noSubscribe = () => () => {};
function useSearch(): string {
    return useSyncExternalStore(noSubscribe, () => window.location.search, () => "");
}

// Desktop: the wordmark, links, currency and account sit on one line. Their size follows the
// header's own width (cqw: it narrows when the AI drawer opens), so the row never wraps.
const ONE_LINE = "whitespace-nowrap text-[length:clamp(9px,0.76cqw,11px)]! tracking-[0.12em]!";

/**
 * The signed-in user, only once the session is fully restored (a user record and an access token).
 * `ready` is false while the auth check is still running, so the navbar can hold its account slot
 * empty instead of flashing "Sign In" at a signed-in visitor, or an account at a signed-out one.
 */
function useAccount() {
    const { session, accessToken, isLoading, logout } = useAuth();
    const signedIn = !!session && !!accessToken;
    return {
        ready: !isLoading,
        user: signedIn ? session : null,
        links: signedIn ? accountLinksFor(session) : null,
        logout,
    };
}

function Avatar({ name, url, size = 28 }: { name: string; url: string | null; size?: number }) {
    const src = resolveMinioUrl(url);
    return (
        <span
            className="flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-gold/60 bg-noir font-label text-[11px] font-bold text-gold"
            style={{ width: size, height: size }}
        >
            {src ? (
                <Image src={src} alt="" width={size} height={size} unoptimized className="h-full w-full object-cover" />
            ) : (
                initialsOf(name)
            )}
        </span>
    );
}

/**
 * Signed in: avatar and name, opening the user's own profile, plus a small menu (profile,
 * dashboard, sign out). Signed out: Sign In and Register to Bid. Empty while the check runs.
 */
function AccountControl({ onDark, linkTone }: { onDark: boolean; linkTone: string }) {
    const { ready, user, links, logout } = useAccount();
    const router = useRouter();
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;
        const onDown = (e: MouseEvent) => {
            if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
        };
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") setOpen(false);
        };
        document.addEventListener("mousedown", onDown);
        document.addEventListener("keydown", onKey);
        return () => {
            document.removeEventListener("mousedown", onDown);
            document.removeEventListener("keydown", onKey);
        };
    }, [open]);

    if (!ready) return <span aria-hidden="true" className="block h-8 w-40" />;

    if (!user || !links) {
        return (
            <>
                <Link href="/login" className={`label-caps transition-colors ${ONE_LINE} ${linkTone}`}>
                    Sign In
                </Link>
                <Link href="/signup" className={`label-caps text-gold transition-colors hover:text-brand-300 ${ONE_LINE}`}>
                    Register to Bid
                </Link>
            </>
        );
    }

    async function signOut() {
        setOpen(false);
        await logout().catch(() => null);
        router.push("/");
        router.refresh();
    }

    return (
        <div ref={ref} className="relative flex items-center gap-1.5">
            <Link
                href={links.profile}
                title="Your profile"
                className={`flex items-center gap-2.5 transition-colors ${onDark ? "text-ivory hover:text-gold" : "text-noir hover:text-brand-600"}`}
            >
                <Avatar name={user.full_name} url={user.avatar_url} />
                <span className={`label-caps max-w-[9em] truncate ${ONE_LINE}`}>{shortName(user.full_name)}</span>
            </Link>
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                aria-label="Account menu"
                aria-haspopup="menu"
                aria-expanded={open}
                className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors ${
                    onDark ? "text-champagne/80 hover:text-ivory" : "text-neutral-500 hover:text-noir"
                }`}
            >
                <Icon name="expand_more" size={18} className={`transition-transform ${open ? "rotate-180" : ""}`} />
            </button>

            {open && (
                <div
                    role="menu"
                    className="absolute right-0 top-[calc(100%+14px)] z-50 w-64 border border-neutral-200 bg-white shadow-[0_24px_50px_-24px_rgba(17,17,17,0.45)]"
                >
                    <div className="flex items-center gap-3 border-b border-neutral-200 p-4">
                        <Avatar name={user.full_name} url={user.avatar_url} size={36} />
                        <div className="min-w-0">
                            <p className="truncate text-body-sm font-semibold text-noir">{user.full_name}</p>
                            <p className="truncate text-[12px] text-neutral-500">{user.email}</p>
                        </div>
                    </div>
                    <Link
                        role="menuitem"
                        href={links.profile}
                        onClick={() => setOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-3 text-body-sm text-noir transition-colors hover:bg-neutral-50"
                    >
                        <Icon name="person" size={18} className="text-brand-600" /> My profile
                    </Link>
                    {links.dashboard !== links.profile && (
                        <Link
                            role="menuitem"
                            href={links.dashboard}
                            onClick={() => setOpen(false)}
                            className="flex items-center gap-2.5 px-4 py-3 text-body-sm text-noir transition-colors hover:bg-neutral-50"
                        >
                            <Icon name="space_dashboard" size={18} className="text-brand-600" /> Dashboard
                        </Link>
                    )}
                    <button
                        type="button"
                        role="menuitem"
                        onClick={() => void signOut()}
                        className="flex w-full items-center gap-2.5 border-t border-neutral-200 px-4 py-3 text-left text-body-sm text-danger-600 transition-colors hover:bg-neutral-50"
                    >
                        <Icon name="logout" size={18} /> Sign out
                    </button>
                </div>
            )}
        </div>
    );
}

interface NavbarProps {
    /** Sit transparent over a dark full-screen hero and turn solid once the page scrolls. */
    overlay?: boolean;
}

/**
 * Desktop: inline text navigation only - wordmark, links, account links; no boxes, no search field.
 * Phones and tablets: an app-style bar (monogram, catalogue search, menu) and a bottom tab bar.
 */
export default function Navbar({ overlay = false }: NavbarProps) {
    const [mobileMenu, setMobileMenu] = useState(false);
    const [scrolled, setScrolled] = useState(false);
    const account = useAccount();
    const router = useRouter();
    const pathname = usePathname();
    const search = useSearch();
    const here = pathname + search;

    useEffect(() => {
        if (!overlay) return;
        const onScroll = () => setScrolled(window.scrollY > 24);
        onScroll();
        window.addEventListener("scroll", onScroll, { passive: true });
        return () => window.removeEventListener("scroll", onScroll);
    }, [overlay]);

    // Light text over the hero; noir text once the bar turns solid (or the mobile menu is open).
    const onDark = overlay && !scrolled && !mobileMenu;

    const links = [
        { label: "Live Auctions", href: "/live-auctions" },
        { label: "Jewellery", href: "/collections/jewellery" },
        { label: "Watches", href: "/collections/watches" },
        { label: "Carpets", href: "/collections/carpets" },
        { label: "Cards", href: "/collections/japanese-vintage-cards" },
        { label: "All Collections", href: "/browse-properties" },
        { label: "Sell With Us", href: "/seller" },
        { label: "Contact", href: "/contact" },
    ];

    const linkTone = onDark ? "text-champagne/80 hover:text-ivory" : "text-neutral-600 hover:text-noir";
    const activeTone = onDark ? "text-ivory" : "text-noir";

    return (
        <>
        <header
            className={`@container fixed left-0 right-[var(--ai-drawer,0px)] top-0 z-50 transition-colors duration-500 max-lg:border-b-0 max-lg:bg-noir ${
                onDark ? "bg-transparent" : "border-b border-neutral-300/40 bg-neutral-50/95 backdrop-blur-md"
            }`}
        >
            <div className={`${SHELL} flex h-16 items-center justify-between gap-3 sm:h-20 lg:gap-[1.6cqw]`}>
                {/* Phones and tablets: monogram and the catalogue search, like a shopping app. */}
                <div className="flex min-w-0 flex-1 items-center gap-3 lg:hidden">
                    <Link href="/" aria-label="Provenix home" className="shrink-0">
                        <Image src="/icon.svg" alt="" width={34} height={34} unoptimized className="h-[34px] w-[34px]" />
                    </Link>
                    <MobileSearchBar compact />
                </div>

                <Link href="/" aria-label="Provenix home" className="hidden shrink-0 lg:block">
                    <Image
                        src={onDark ? "/images/landing/logo-light.webp" : "/images/landing/logo.webp"}
                        alt="PROVENIX"
                        width={480}
                        height={96}
                        priority
                        className="h-8 w-auto object-contain sm:h-10 lg:h-[clamp(26px,2.2cqw,40px)]"
                    />
                </Link>

                {/* Too narrow for every link on one line (a small laptop, or the AI drawer open): the links
                    step aside, as below the desktop breakpoint, rather than wrap. */}
                <nav className="hidden shrink-0 items-center gap-[1.5cqw] @min-[1180px]:flex">
                    {links.map((link) => {
                        // Exact match, query included, so a department link and "All Collections"
                        // (the same path without a query) are never active together.
                        const active = link.href === here;
                        return (
                            <Link
                                key={link.label}
                                href={link.href}
                                aria-current={active ? "page" : undefined}
                                className={`label-caps relative py-1 transition-colors ${ONE_LINE} after:absolute after:inset-x-0 after:-bottom-0.5 after:h-px after:origin-left after:scale-x-0 after:bg-gold after:transition-transform hover:after:scale-x-100 ${
                                    active ? `${activeTone} after:scale-x-100` : linkTone
                                }`}
                            >
                                {link.label}
                            </Link>
                        );
                    })}
                </nav>

                <div className="hidden shrink-0 items-center gap-[1.4cqw] lg:flex">
                    {/* Kevin (Q23): the language switch, always in the header. */}
                    <LanguageSwitcher tone={onDark ? "light" : "dark"} />
                    <CurrencyPicker tone={onDark ? "light" : "dark"} alignRight />
                    <AccountControl onDark={onDark} linkTone={linkTone} />
                </div>

                <button
                    type="button"
                    onClick={() => setMobileMenu(!mobileMenu)}
                    aria-label={mobileMenu ? "Close menu" : "Open menu"}
                    aria-expanded={mobileMenu}
                    className="text-ivory lg:hidden"
                >
                    <Icon name={mobileMenu ? "close" : "menu"} size={28} />
                </button>
            </div>

            {mobileMenu && (
                <nav className="border-t border-neutral-300/40 bg-neutral-50 lg:hidden">
                    <div className={`${SHELL} flex flex-col py-[3vh]`}>
                        {links.map((link) => (
                            <Link
                                key={link.label}
                                href={link.href}
                                onClick={() => setMobileMenu(false)}
                                className="label-caps border-b border-neutral-200 py-4 text-noir"
                            >
                                {link.label}
                            </Link>
                        ))}
                        <div className="flex items-center justify-between border-b border-neutral-200 py-4">
                            <span className="label-caps text-neutral-500">Language</span>
                            <LanguageSwitcher />
                        </div>
                        <div className="border-b border-neutral-200 py-4">
                            <CurrencyPicker label />
                        </div>
                        {!account.ready ? null : account.user && account.links ? (
                            <div className="flex flex-col pt-4">
                                <Link
                                    href={account.links.profile}
                                    onClick={() => setMobileMenu(false)}
                                    className="flex items-center gap-3 border-b border-neutral-200 py-4"
                                >
                                    <Avatar name={account.user.full_name} url={account.user.avatar_url} size={36} />
                                    <span className="min-w-0">
                                        <span className="block truncate text-body-sm font-semibold text-noir">{account.user.full_name}</span>
                                        <span className="label-caps text-brand-600">My profile</span>
                                    </span>
                                </Link>
                                {account.links.dashboard !== account.links.profile && (
                                    <Link
                                        href={account.links.dashboard}
                                        onClick={() => setMobileMenu(false)}
                                        className="label-caps border-b border-neutral-200 py-4 text-noir"
                                    >
                                        Dashboard
                                    </Link>
                                )}
                                <button
                                    type="button"
                                    onClick={async () => {
                                        setMobileMenu(false);
                                        await account.logout().catch(() => null);
                                        router.push("/");
                                        router.refresh();
                                    }}
                                    className="label-caps py-4 text-left text-danger-600"
                                >
                                    Sign out
                                </button>
                            </div>
                        ) : (
                            <div className="flex gap-8 pt-5">
                                <Link href="/login" className="label-caps text-noir">
                                    Sign In
                                </Link>
                                <Link href="/signup" className="label-caps text-brand-600">
                                    Register to Bid
                                </Link>
                            </div>
                        )}
                    </div>
                </nav>
            )}
        </header>
        <PublicTabBar />
        </>
    );
}
