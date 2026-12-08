"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import Icon from "@/components/public/Icon/Icon";
import { listPublicProperties } from "@/lib/api/properties";
import { authHref } from "@/lib/tracking/carry";
import { resolveMinioUrl } from "@/lib/utils/resolveMinioUrl";

/** Which story the quote tells. Mostly derived from the route; a page can override it. */
export type AuthScene = "signin" | "mfa" | "signup" | "recovery" | "status";

const QUOTES: Record<AuthScene, { quote?: string; author: string }> = {
  signin: {
    quote: "Every lot came with its provenance. I bid with complete confidence.",
    author: "Aiko Tanaka · Verified Buyer",
  },
  mfa: { quote: "Discreet, fast and exact.", author: "Marcus Webb · Verified Seller" },
  signup: {
    quote: "Escrow made selling a high-value piece feel effortless.",
    author: "Rosanna French · Verified Seller",
  },
  recovery: { author: "Salerooms & Escrow" },
  status: { quote: "Every sale held in escrow until it is confirmed.", author: "The Provenix Promise" },
};

/** A published lot shown in the photograph panel. */
interface Piece {
  id: string;
  image: string;
  name: string;
  dept: string;
}

const LAST_PIECE_KEY = "provenix:auth-piece";
/** One page of the catalogue is plenty to choose from, and keeps the auth pages light. */
const SAMPLE_SIZE = 24;

/**
 * A random page of published lots from the database, reduced to the ones with a photograph.
 * The first request reads the catalogue size; the second draws a page from anywhere in it, so
 * successive loads range across the whole catalogue rather than its newest page.
 */
async function loadPieces(): Promise<Piece[]> {
  const first = await listPublicProperties({ page: 1, size: SAMPLE_SIZE });
  const pages = Math.max(1, Math.ceil(first.total / SAMPLE_SIZE));
  const page = 1 + Math.floor(Math.random() * pages);
  const sample = page === 1 ? first : await listPublicProperties({ page, size: SAMPLE_SIZE });
  return sample.items.flatMap((p) => {
    const image = resolveMinioUrl(p.image_url);
    return image ? [{ id: p.id, image, name: p.title, dept: p.category_name }] : [];
  });
}

/** A random lot that is neither the one on screen nor the one shown on the previous load. */
function nextPiece(pieces: Piece[], current: Piece | null): Piece | null {
  if (pieces.length === 0) return null;
  let last: string | null = null;
  try {
    last = window.sessionStorage.getItem(LAST_PIECE_KEY);
  } catch {
    // Storage blocked: just avoid repeating the one on screen.
  }
  const fresh = pieces.filter((p) => p.id !== current?.id && p.id !== last);
  const pool = fresh.length > 0 ? fresh : pieces;
  const pick = pool[Math.floor(Math.random() * pool.length)];
  try {
    window.sessionStorage.setItem(LAST_PIECE_KEY, pick.id);
  } catch {}
  return pick;
}

function sceneForPath(path: string): AuthScene {
  if (path.startsWith("/signup")) return "signup";
  if (path.startsWith("/forgot-password") || path.startsWith("/reset-password") || path.startsWith("/set-password"))
    return "recovery";
  if (path.startsWith("/verify-email")) return "status";
  return "signin";
}

const AuthSceneContext = createContext<(scene: AuthScene | null) => void>(() => {});

/** Lets a page change the quote for a step of its own (the two-factor step of sign-in). */
export function useAuthScene() {
  return useContext(AuthSceneContext);
}

/** Who the visitor says they are, on a phone, before the sign-in or sign-up sheet opens. */
export type AuthRole = "buyer" | "seller" | "influencer" | "staff";

const ROLE_CHOICES: { id: AuthRole; label: string; icon: string; signin: string; signup?: string }[] = [
  {
    id: "buyer",
    label: "Buyer",
    icon: "shopping_bag",
    signin: "Your bids, purchases and wallet",
    signup: "Bid on vetted jewellery, watches and art",
  },
  {
    id: "seller",
    label: "Seller",
    icon: "sell",
    signin: "Your listings, sales and payouts",
    signup: "Consign pieces through an auction house",
  },
  {
    id: "influencer",
    label: "Influencer",
    icon: "campaign",
    signin: "Your links, referrals and commission",
    signup: "Promote lots and earn commission",
  },
  // Staff accounts are created by an administrator, so this one is for signing in only.
  { id: "staff", label: "Staff & partners", icon: "badge", signin: "Auction house, agency and admin teams" },
];

const RoleContext = createContext<{ role: AuthRole | null; chooseRole: (role: AuthRole | null) => void }>({
  role: null,
  chooseRole: () => {},
});

/** The role picked on a phone's first screen (null until one is picked, and always on a desktop). */
export function useAuthRole() {
  return useContext(RoleContext);
}

const PHONE_QUERY = "(max-width: 1023.98px)";
function subscribePhone(onChange: () => void) {
  const media = window.matchMedia(PHONE_QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

/** Below the desktop breakpoint, where the form sits in a sheet. False on the server. */
function useIsPhone() {
  return useSyncExternalStore(
    subscribePhone,
    () => window.matchMedia(PHONE_QUERY).matches,
    () => false,
  );
}

const EASE = [0.76, 0, 0.24, 1] as const;

/**
 * The full-bleed split screen every auth page sits in: a wide photograph panel (58%) and an ivory
 * form panel (42%).
 *
 * Sign-up mirrors sign-in - the photograph moves to the right and the form to the left. Because
 * this layout stays mounted between the two routes, switching glides the panels across each other
 * (a framer-motion layout animation; both panels keep their widths, so it is a pure translate)
 * while the new form eases in from the side it arrives on. Every load, and every switch, brings a
 * different lot from the catalogue into the photograph.
 *
 * On a phone the photograph fills the screen instead. Sign-in and sign-up first ask who the
 * visitor is (buyer, seller, influencer, staff); the form then slides up over the photograph in a
 * sheet that fits the screen and scrolls inside. The other auth pages open straight in the sheet.
 * The desktop layout is untouched by any of this.
 */
export function AuthShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const reduce = useReducedMotion();
  const [override, setOverride] = useState<{ path: string; scene: AuthScene } | null>(null);
  const [pieces, setPieces] = useState<Piece[]>([]);
  const [piece, setPiece] = useState<Piece | null>(null);
  const router = useRouter();
  const isPhone = useIsPhone();
  const [role, setRole] = useState<AuthRole | null>(null);
  const sheetBody = useRef<HTMLDivElement>(null);

  // Lots are fetched once per visit to the auth pages. Until they arrive the panel is plain noir.
  useEffect(() => {
    let active = true;
    loadPieces()
      .then((loaded) => {
        if (!active) return;
        setPieces(loaded);
        setPiece((current) => current ?? nextPiece(loaded, null));
      })
      .catch(() => {
        // The catalogue is unreachable: the noir panel stands on its own.
      });
    return () => {
      active = false;
    };
  }, []);

  // Each switch between auth pages brings in another lot.
  useEffect(() => {
    if (pieces.length === 0) return;
    const frame = requestAnimationFrame(() => setPiece((current) => nextPiece(pieces, current)));
    return () => cancelAnimationFrame(frame);
    // Only route changes pick anew; the first pick happens when the lots load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  // A page override only holds on the route that set it.
  const sceneKey = override && override.path === pathname ? override.scene : sceneForPath(pathname);
  const quote = QUOTES[sceneKey];
  const mirrored = pathname.startsWith("/signup");

  // Stable per route, so a page can call it from an effect without looping.
  const setScene = useCallback(
    (next: AuthScene | null) => setOverride(next ? { path: pathname, scene: next } : null),
    [pathname],
  );

  const swap = { duration: reduce ? 0 : 0.9, ease: EASE };

  // Phone: sign-in and sign-up start with the role picker; staff can only sign in.
  const isSignup = pathname.startsWith("/signup");
  const picksRole = isSignup || pathname.startsWith("/login");
  const roleFits = !!role && !(isSignup && role === "staff");
  const sheetOpen = !picksRole || roleFits;
  const choice = ROLE_CHOICES.find((c) => c.id === role);
  // Every account type on both lists: staff can't sign up, so on the sign-up list theirs signs in.
  const choices = ROLE_CHOICES;

  const chooseRole = useCallback((next: AuthRole | null) => {
    setRole(next);
    sheetBody.current?.scrollTo({ top: 0 });
  }, []);

  /** The other of sign-in and sign-up, keeping where the visitor was going and the link's tracking. */
  function switchPage() {
    const params = new URLSearchParams(window.location.search);
    router.push(authHref(isSignup ? "/login" : "/signup", params.get("redirect"), params));
  }

  /** A pick on the list: staff picked on the sign-up list go to sign-in (the role carries over). */
  function pick(c: (typeof ROLE_CHOICES)[number]) {
    chooseRole(c.id);
    if (isSignup && !c.signup) switchPage();
  }

  return (
    <AuthSceneContext.Provider value={setScene}>
      <RoleContext.Provider value={{ role, chooseRole }}>
      {/* Phone: clip, not hidden - a hidden box can still be scrolled by the router's scroll-into-view,
          which pulled the closed (inert) sheet into sight on arrival from another page. */}
      <div
        className={`flex min-h-[100svh] w-full flex-col bg-ivory max-lg:relative max-lg:h-[100dvh] max-lg:min-h-0 max-lg:overflow-clip max-lg:bg-noir ${
          mirrored ? "lg:flex-row-reverse" : "lg:flex-row"
        }`}
      >
        {/* The photograph. */}
        <motion.aside
          layout
          transition={swap}
          className="relative isolate z-10 flex w-full shrink-0 flex-col justify-between overflow-hidden bg-noir px-6 pb-6 pt-[calc(env(safe-area-inset-top)+1.25rem)] max-lg:absolute max-lg:inset-0 sm:px-10 lg:sticky lg:top-0 lg:h-[100svh] lg:min-h-[260px] lg:w-[58%] lg:p-[3.5vw]"
        >
          <AnimatePresence initial={false}>
            {piece && (
              <motion.div
                key={piece.image}
                className="absolute inset-0 -z-10"
                initial={{ opacity: 0, scale: 1.06 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reduce ? 0 : 1.1, ease: [0.22, 1, 0.36, 1] }}
              >
                <Image
                  src={piece.image}
                  alt={piece.name}
                  fill
                  priority
                  unoptimized
                  sizes="(min-width:1024px) 58vw, 100vw"
                  className="object-cover brightness-[0.88] contrast-[1.05]"
                />
              </motion.div>
            )}
          </AnimatePresence>
          <div className="absolute inset-0 -z-10 bg-gradient-to-t from-noir via-noir/40 to-transparent" />
          <div className="absolute inset-0 -z-10 bg-gradient-to-b from-noir/75 via-transparent to-transparent" />

          <div className="flex items-start justify-between gap-6">
            <Link href="/" aria-label="Provenix home" className="shrink-0">
              <Image src="/images/landing/logo-light.webp" alt="PROVENIX" width={480} height={96} className="h-9 w-auto lg:h-10" />
            </Link>
            {/* What is on view: the piece in the photograph. */}
            <AnimatePresence mode="wait" initial={false}>
              {piece && (
                <motion.div
                  key={piece.id}
                  className="hidden max-w-[22vw] text-right lg:block"
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.5, ease: EASE }}
                >
                  <p className="label-caps text-gold">On view · {piece.dept}</p>
                  <Link
                    href={`/browse-properties/${piece.id}`}
                    className="mt-1 line-clamp-2 font-display text-[15px] font-semibold tracking-tight text-ivory transition-colors hover:text-champagne"
                  >
                    {piece.name}
                  </Link>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.figure
              key={sceneKey}
              className="hidden max-w-lg space-y-4 lg:block"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: reduce ? 0 : 0.45, ease: EASE }}
            >
              {quote.quote && (
                <blockquote className="text-[clamp(1.1rem,1.4vw,1.4rem)] font-light leading-relaxed tracking-wide text-ivory">
                  &ldquo;{quote.quote}&rdquo;
                </blockquote>
              )}
              <figcaption className="flex items-center gap-3">
                <span className="h-px w-5 bg-gold" />
                <span className="label-caps text-gold">{quote.author}</span>
              </figcaption>
            </motion.figure>
          </AnimatePresence>
        </motion.aside>

        {/* Phone: a way back to the site from every auth screen. It sits above the sheet's top edge,
            and above the dimmed photograph, so it works with the sheet open too. */}
        <Link
          href="/"
          className="absolute right-5 top-[calc(env(safe-area-inset-top)+1.375rem)] z-40 flex items-center gap-1.5 rounded-full border border-ivory/20 bg-noir/55 px-3.5 py-1.5 text-[13px] font-medium text-ivory backdrop-blur-md active:bg-noir/75 sm:right-10 lg:hidden"
        >
          <Icon name="home" size={17} />
          Home
        </Link>

        {/* Phone: who is signing in or joining. Sits on the photograph until the sheet covers it. */}
        {picksRole ? (
          <div
            inert={isPhone && sheetOpen}
            className={`absolute inset-x-0 bottom-0 z-20 flex max-h-full flex-col overflow-y-auto px-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] pt-24 transition-opacity duration-300 lg:hidden ${
              sheetOpen ? "opacity-0" : "opacity-100"
            }`}
          >
            <p className="label-caps text-gold">{isSignup ? "Join Provenix" : "Welcome back"}</p>
            <h1 className="mt-2 font-display text-[28px] font-bold leading-[1.1] text-ivory">
              {isSignup ? "How would you like to start?" : "Sign in to the saleroom"}
            </h1>
            <p className="mt-2 text-[14px] text-ivory/70">
              {isSignup ? "Choose your account type to continue." : "Choose how you use Provenix."}
            </p>

            <div className="mt-5 flex flex-col gap-2.5">
              {choices.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => pick(c)}
                  className="flex items-center gap-3.5 rounded-2xl border border-ivory/15 bg-noir/55 px-4 py-3.5 text-left backdrop-blur-md transition-colors active:bg-noir/75"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gold/15 text-gold">
                    <Icon name={c.icon} size={22} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15.5px] font-semibold text-ivory">{c.label}</span>
                    <span className="block text-[12.5px] leading-snug text-ivory/60">
                      {isSignup ? (c.signup ?? `${c.signin} - accounts are made by your administrator, sign in`) : c.signin}
                    </span>
                  </span>
                  <Icon name="chevron_right" size={22} className="shrink-0 text-ivory/50" />
                </button>
              ))}
            </div>

            <p className="mt-5 text-center text-[13.5px] text-ivory/70">
              {isSignup ? "Already have an account?" : "New to Provenix?"}{" "}
              <button type="button" onClick={switchPage} className="font-semibold text-gold">
                {isSignup ? "Sign in" : "Create an account"}
              </button>
            </p>
            <Link href="/" className="mt-3 self-center text-[12.5px] text-ivory/50 underline underline-offset-4">
              Continue browsing as a guest
            </Link>
          </div>
        ) : null}

        {/* The form, centred in its panel on both pages so the two read as true mirrors. On a phone
            the panel becomes a sheet that slides up from the bottom. */}
        <motion.main
          layout
          transition={swap}
          className="flex-1 max-lg:pointer-events-none max-lg:absolute max-lg:inset-0 max-lg:z-30 lg:relative lg:z-0 lg:flex lg:w-[42%] lg:items-center lg:justify-center lg:px-[4vw] lg:py-[7vh]"
        >
          {/* Phone: tapping the photograph above the sheet goes back to the role picker. */}
          {picksRole ? (
            <div
              aria-hidden="true"
              onClick={() => chooseRole(null)}
              className={`absolute inset-0 bg-noir/45 transition-opacity duration-300 lg:hidden ${
                sheetOpen ? "pointer-events-auto opacity-100" : "opacity-0"
              }`}
            />
          ) : null}

          <div
            role={isPhone ? "dialog" : undefined}
            aria-label={isPhone ? (isSignup ? "Create your account" : "Sign in") : undefined}
            inert={isPhone && !sheetOpen}
            className={`lg:contents max-lg:pointer-events-auto max-lg:absolute max-lg:inset-x-0 max-lg:bottom-0 max-lg:top-[calc(env(safe-area-inset-top)+4.25rem)] max-lg:flex max-lg:flex-col max-lg:rounded-t-[28px] max-lg:bg-ivory max-lg:shadow-[0_-12px_40px_rgba(0,0,0,0.35)] max-lg:transition-transform max-lg:duration-500 max-lg:ease-[cubic-bezier(0.22,1,0.36,1)] ${
              sheetOpen ? "" : "max-lg:translate-y-[calc(100%+2rem)]"
            }`}
          >
            {/* Phone: the sheet's handle, and the role it was opened for. */}
            <div className="shrink-0 px-4 pb-1 pt-2.5 lg:hidden">
              <span aria-hidden="true" className="mx-auto block h-1 w-10 rounded-full bg-neutral-300" />
              {picksRole ? (
                <div className="mt-1.5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => chooseRole(null)}
                    aria-label="Choose another account type"
                    className="flex h-10 w-10 items-center justify-center rounded-full text-noir active:bg-neutral-200"
                  >
                    <Icon name="arrow_back" size={22} />
                  </button>
                  {choice ? (
                    <span className="flex min-w-0 items-center gap-1.5 text-[13px] text-neutral-500">
                      {isSignup ? "Joining as" : "Signing in as"}
                      <span className="flex items-center gap-1 rounded-full bg-gold/15 px-2.5 py-1 font-semibold text-brand-600">
                        <Icon name={choice.icon} size={15} />
                        {choice.label}
                      </span>
                    </span>
                  ) : null}
                </div>
              ) : null}
              {/* Phone: Login and Sign up side by side, for the account types that can join (staff
                  accounts are made by an administrator, so theirs only signs in). */}
              {picksRole && choice?.signup ? (
                <div className="mx-2 mt-2 grid grid-cols-2 gap-1 rounded-full bg-neutral-200/70 p-1">
                  {[
                    { label: "Login", active: !isSignup },
                    { label: "Sign up", active: isSignup },
                  ].map((b) => (
                    <button
                      key={b.label}
                      type="button"
                      aria-pressed={b.active}
                      onClick={b.active ? undefined : switchPage}
                      className={`rounded-full py-2.5 text-[14px] font-semibold transition-colors ${
                        b.active ? "bg-noir text-ivory shadow-sm" : "text-neutral-600 active:bg-neutral-300/60"
                      }`}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            <div
              ref={sheetBody}
              className="lg:contents max-lg:flex-1 max-lg:overflow-y-auto max-lg:overscroll-contain max-lg:px-6 max-lg:pb-[calc(env(safe-area-inset-bottom)+2rem)] max-lg:pt-3 sm:max-lg:px-12"
            >
              <motion.div
                key={pathname}
                className="w-full max-w-[420px] max-lg:mx-auto"
                initial={reduce ? false : { opacity: 0, x: mirrored ? -36 : 36 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1], delay: reduce ? 0 : 0.3 }}
              >
                {children}
              </motion.div>
            </div>
          </div>
        </motion.main>
      </div>
      </RoleContext.Provider>
    </AuthSceneContext.Provider>
  );
}
