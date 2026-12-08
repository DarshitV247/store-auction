"use client";

import { authHref, buyerDestination, withTracking } from "@/lib/tracking/carry";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

import {
  AuthHeading,
  BackLink,
  FormMessage,
  GoldLink,
  PasswordField,
  PrimaryButton,
  StrengthMeter,
  TrustFooter,
  UnderlineField,
} from "@/components/auth/AuthUI";
import { useAuthRole, type AuthRole } from "@/components/auth/AuthShell";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";
import { ResendVerificationForm } from "@/components/auth/ResendVerificationForm";
import Icon from "@/components/public/Icon/Icon";

import { register } from "@/lib/api/auth";
import { ApiRequestError } from "@/lib/api/client";
import { lookupReferral, lookupSellerCode, type ReferralInfo, type SellerCodeInfo } from "@/lib/api/influencers";
import { accountLinksFor } from "@/lib/auth/accountLinks";
import { useAuth } from "@/lib/auth/session-context";
import { storedReferral } from "@/lib/tracking/referral";
import { resolveErrorMessage } from "@/lib/api/errorMessages";
import { validatePasswordConfirmation, validateRegister } from "@/lib/validation/authSchemas";
import type { RegisterPayload } from "@/types/auth";

const INITIAL_VALUES: RegisterPayload = {
  email: "",
  password: "",
  full_name: "",
  role: "buyer",
  country: "",
  business_name: "",
  phone: "",
  accepted_accuracy_agreement: false,
};

const ROLES: { value: RegisterPayload["role"]; label: string; icon: string }[] = [
  { value: "buyer", label: "Buy items", icon: "shopping_bag" },
  { value: "seller", label: "Sell items", icon: "sell" },
  { value: "influencer", label: "Promote items", icon: "campaign" },
];

function roleFromQuery(value: string | null): RegisterPayload["role"] {
  return value === "seller" || value === "influencer" ? value : "buyer";
}

function SignupPageContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { signupWithGoogle } = useAuth();
  const initialRole = roleFromQuery(searchParams.get("role"));
  // Sign-in keeps where the visitor was going and an influencer link's tracking.
  const loginHref = authHref("/login", searchParams.get("redirect"), searchParams);
  // An influencer's link (?ref=CODE, on this page or remembered from the landing page earlier): the
  // new buyer or seller is recorded against that influencer. Not rendered, so reading the browser's
  // storage here cannot cause a hydration mismatch.
  const [referralCode] = useState<string | null>(
    () => searchParams.get("ref")?.trim() || (typeof window === "undefined" ? null : storedReferral()),
  );
  const [referral, setReferral] = useState<ReferralInfo | null>(null);
  const [referralInvalid, setReferralInvalid] = useState(false);

  const [values, setValues] = useState<RegisterPayload>({ ...INITIAL_VALUES, role: initialRole });
  const [confirmPassword, setConfirmPassword] = useState("");
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [termsError, setTermsError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null);
  // Influencers: an optional seller's code (?seller_code= on a seller's invite link).
  const [sellerCode, setSellerCode] = useState(() => searchParams.get("seller_code")?.trim().toUpperCase() ?? "");
  const [sellerInfo, setSellerInfo] = useState<SellerCodeInfo | null>(null);
  const [sellerCodeError, setSellerCodeError] = useState<string | null>(null);
  const isInfluencer = values.role === "influencer";

  // Phone: the account type is picked on the first screen (AuthShell) and fills in the form's role.
  const { role: pickedRole, chooseRole } = useAuthRole();
  // Starts empty, so a role picked on the sign-in page before coming here is applied too.
  const [appliedPick, setAppliedPick] = useState<AuthRole | null>(null);
  if (pickedRole !== appliedPick) {
    setAppliedPick(pickedRole);
    if (pickedRole && pickedRole !== "staff") setValues((prev) => ({ ...prev, role: pickedRole }));
  }
  // A link that names the role (?role=seller) skips the picker and opens the form with it chosen.
  const queryRole = searchParams.get("role") ? initialRole : null;
  useEffect(() => {
    if (queryRole) chooseRole(queryRole);
  }, [queryRole, chooseRole]);

  useEffect(() => {
    if (!referralCode) return;
    lookupReferral(referralCode)
      .then(setReferral)
      .catch(() => setReferralInvalid(true));
  }, [referralCode]);

  // Look the seller code up as it's typed, so the influencer sees whose code it is.
  useEffect(() => {
    setSellerInfo(null);
    setSellerCodeError(null);
    const code = sellerCode.trim();
    if (!isInfluencer || code.length < 6) return;
    const timer = setTimeout(() => {
      lookupSellerCode(code)
        .then(setSellerInfo)
        .catch(() => setSellerCodeError("That seller code is not valid."));
    }, 350);
    return () => clearTimeout(timer);
  }, [sellerCode, isInfluencer]);

  /** Errors in what the chosen role needs (auction house, seller code), shared by both sign-ups. */
  function roleErrors(): Record<string, string> {
    const errors: Record<string, string> = {};
    if (isInfluencer && sellerCode.trim() && !sellerInfo) {
      errors.seller_code = sellerCodeError ?? "Check the seller code, or leave it empty.";
    }
    return errors;
  }

  /**
   * Sign up with Google: the role and its details come from this form, the name and email from
   * Google. The account is active at once (no verification email) and the user lands in their portal.
   */
  async function handleGoogleCredential(credential: string) {
    setFormError(null);
    setTermsError(agreedToTerms ? null : "You must agree to the Terms of Use.");
    const errors = roleErrors();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0 || !agreedToTerms) return;

    setIsSubmitting(true);
    try {
      const result = await signupWithGoogle({
        credential,
        role: values.role,
        country: values.country || null,
        business_name: values.role === "seller" ? values.business_name?.trim() || null : null,
        accepted_accuracy_agreement: true,
        referral_code: referral && !isInfluencer ? referral.referral_code : null,
        seller_code: isInfluencer && sellerInfo ? sellerInfo.seller_code : null,
      });
      if (result.status === "signed_in") {
        // A new buyer goes on to the item they came for, still carrying the link's tracking.
        const isBuyerOnly = result.session.roles.every((r) => r === "buyer");
        router.replace(
          isBuyerOnly && searchParams.get("redirect")
            ? withTracking(buyerDestination(searchParams.get("redirect")), searchParams)
            : accountLinksFor(result.session).dashboard,
        );
      } else router.replace(loginHref);
    } catch (error) {
      if (error instanceof ApiRequestError) {
        setFieldErrors((prev) => ({ ...prev, ...error.fieldErrors }));
        setFormError(resolveErrorMessage(error.code, error.message));
      } else {
        setFormError("Google sign-up failed. Please try again.");
      }
      setIsSubmitting(false);
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    setTermsError(agreedToTerms ? null : "You must agree to the Terms of Use.");

    const errors: Record<string, string> = { ...validateRegister(values) };
    const confirmError = validatePasswordConfirmation(values.password, confirmPassword);
    if (confirmError) errors.confirm_password = confirmError;
    Object.assign(errors, roleErrors());
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0 || !agreedToTerms) return;

    setIsSubmitting(true);
    try {
      const payload: RegisterPayload = {
        ...values,
        country: values.country || null,
        business_name: values.role === "seller" ? values.business_name?.trim() || null : null,
        phone: values.phone?.trim() || null,
        accepted_accuracy_agreement: agreedToTerms,
        referral_code: referral && !isInfluencer ? referral.referral_code : null,
        seller_code: isInfluencer && sellerInfo ? sellerInfo.seller_code : null,
      };
      const created = await register(payload);
      setRegisteredEmail(created.email);
    } catch (error) {
      if (error instanceof ApiRequestError) {
        setFieldErrors((prev) => ({ ...prev, ...error.fieldErrors }));
        setFormError(resolveErrorMessage(error.code, error.message));
      } else {
        setFormError("Something went wrong. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  if (registeredEmail) {
    return (
      <div className="flex flex-col gap-8">
        <span className="flex h-16 w-16 items-center justify-center border border-gold">
          <Icon name="mail" size={30} weight={300} className="text-gold" />
        </span>
        <AuthHeading eyebrow="Almost there" title="Check your inbox">
          We sent a verification link to <span className="font-medium text-noir">{registeredEmail}</span>. Confirm
          your email to activate your account, then sign in.
          {values.role === "seller" ? (
            <>
              {" "}
              Then set up your seller profile: choose the auction houses you want to publish with and add any
              business documents.
            </>
          ) : null}
          {isInfluencer ? (
            <>
              {" "}
              Then set up your influencer profile: once it is verified you get your referral link and can
              start promoting items.
            </>
          ) : null}
        </AuthHeading>
        <ResendVerificationForm initialEmail={registeredEmail} />
        <Link
          href={loginHref}
          className="label-caps self-start border-b border-gold pb-0.5 text-brand-600 transition-colors hover:border-noir hover:text-noir"
        >
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-5">
        {/* Phone: the sheet has its own way back. */}
        <div className="hidden lg:block">
          <BackLink href="/">Back to home</BackLink>
        </div>
        <AuthHeading eyebrow="Register to bid" title="Create your account">
          Get started buying and selling on the platform.
        </AuthHeading>
        {referral && !isInfluencer ? (
          <p className="border-l-2 border-gold pl-3 text-body-sm text-neutral-600">
            Invited by <span className="font-medium text-noir">{referral.influencer_name}</span>
            {referral.auction_house ? <> of {referral.auction_house}</> : null}.
          </p>
        ) : null}
        {referralInvalid && !isInfluencer ? (
          <p className="border-l-2 border-neutral-300 pl-3 text-body-sm text-neutral-500">
            This invitation link is no longer valid. You can still create an account.
          </p>
        ) : null}
      </div>

      {/* I want to: buy or sell. Text options with a gold underline, not boxes. On a phone it was
          chosen on the first screen and shows at the top of the sheet. */}
      <div className="flex flex-col gap-2.5 max-lg:hidden">
        <p className="label-caps text-neutral-500">I want to</p>
        <div role="radiogroup" aria-label="I want to" className="flex flex-wrap items-center gap-x-8 gap-y-2">
          {ROLES.map((role) => {
            const active = values.role === role.value;
            return (
              <button
                key={role.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setValues((prev) => ({ ...prev, role: role.value }))}
                className={`relative flex items-center gap-2.5 pb-2 text-body-md font-medium transition-colors ${
                  active ? "text-noir" : "text-neutral-500 hover:text-noir"
                }`}
              >
                <Icon name={role.icon} size={17} className={active ? "text-gold" : "text-neutral-500"} />
                {role.label}
                {active && (
                  <motion.span
                    layoutId="signup-role-underline"
                    className="absolute inset-x-0 bottom-0 h-[2px] bg-gold"
                    transition={{ type: "spring", stiffness: 420, damping: 36 }}
                  />
                )}
              </button>
            );
          })}
        </div>
        <FormMessage message={fieldErrors.role} />
      </div>

      <form className="flex flex-col gap-6" onSubmit={handleSubmit} noValidate>
        <UnderlineField
          id="full_name"
          label="Full name"
          autoComplete="name"
          placeholder="Enter your name"
          value={values.full_name}
          error={fieldErrors.full_name}
          onChange={(e) => setValues((prev) => ({ ...prev, full_name: e.target.value }))}
        />

        {/* Sellers: an optional business name. Auction houses are chosen after sign-up, in the
            seller's profile set-up. */}
        <AnimatePresence initial={false}>
          {values.role === "seller" && (
            <motion.div
              key="business-name"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden"
            >
              <UnderlineField
                id="business_name"
                label="Business name (optional)"
                autoComplete="organization"
                placeholder="Your business or trading name"
                value={values.business_name ?? ""}
                error={fieldErrors.business_name}
                onChange={(e) => setValues((prev) => ({ ...prev, business_name: e.target.value }))}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Influencers: an optional seller code. Without one they join the platform-wide pool. */}
        <AnimatePresence initial={false}>
          {isInfluencer && (
            <motion.div
              key="seller-code"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden"
            >
              <UnderlineField
                id="seller_code"
                label="Seller code (optional)"
                autoComplete="off"
                placeholder="From the seller you work with"
                value={sellerCode}
                error={fieldErrors.seller_code ?? sellerCodeError ?? undefined}
                onChange={(e) => setSellerCode(e.target.value.toUpperCase())}
              />
              <p className="mt-2 text-body-sm text-neutral-500">
                {sellerInfo ? (
                  <>
                    Working with <span className="font-medium text-noir">{sellerInfo.seller_name}</span>
                    {sellerInfo.auction_house ? <> of {sellerInfo.auction_house}</> : null}.
                  </>
                ) : (
                  "No code? You join as an independent influencer, open to every auction house."
                )}
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        <UnderlineField
          id="email"
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={values.email}
          error={fieldErrors.email}
          onChange={(e) => setValues((prev) => ({ ...prev, email: e.target.value }))}
        />

        {/* For winning-bid confirmations by WhatsApp and SMS. Optional here: it is verified with a
            code after sign-up, and the account asks for it until then. */}
        <UnderlineField
          id="phone"
          label="Mobile number (optional)"
          type="tel"
          autoComplete="tel"
          placeholder="+852 9123 4567"
          value={values.phone ?? ""}
          error={fieldErrors.phone}
          onChange={(e) => setValues((prev) => ({ ...prev, phone: e.target.value }))}
        />

        <PasswordField
          id="password"
          label="Password"
          autoComplete="new-password"
          placeholder="At least 12 characters"
          value={values.password}
          error={fieldErrors.password}
          onChange={(e) => setValues((prev) => ({ ...prev, password: e.target.value }))}
          below={<StrengthMeter password={values.password} />}
        />

        <PasswordField
          id="confirm_password"
          label="Confirm password"
          autoComplete="new-password"
          placeholder="Re-enter your password"
          value={confirmPassword}
          error={fieldErrors.confirm_password}
          onChange={(e) => setConfirmPassword(e.target.value)}
        />

        {/* Terms: a square noir box with a gold check. */}
        <div className="flex flex-col gap-1.5 pt-1">
          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              className="peer sr-only"
              checked={agreedToTerms}
              onChange={(e) => {
                setAgreedToTerms(e.target.checked);
                if (e.target.checked) setTermsError(null);
              }}
            />
            <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center border border-noir transition-colors peer-checked:bg-noir peer-focus-visible:ring-2 peer-focus-visible:ring-gold/50">
              {agreedToTerms && <Icon name="check" size={12} weight={700} className="text-gold" />}
            </span>
            <span className="text-body-sm text-neutral-500">
              I agree to the{" "}
              <Link href="/terms" className="border-b border-noir text-noir">
                Terms of Use
              </Link>{" "}
              and{" "}
              <Link href="/terms" className="border-b border-noir text-noir">
                Conditions of Sale
              </Link>
              , and have read the{" "}
              <Link href="/privacy" className="border-b border-noir text-noir">
                Privacy Policy
              </Link>
            </span>
          </label>
          <FormMessage message={termsError} />
        </div>

        <FormMessage message={formError} />

        <div className="pt-1">
          <PrimaryButton isLoading={isSubmitting}>Create account</PrimaryButton>
        </div>

        {/* Or sign up with Google: same role, details and terms; name and email come from Google. */}
        <div className="flex items-center gap-4 text-body-sm text-neutral-400">
          <span className="h-px flex-1 bg-neutral-200" />
          or
          <span className="h-px flex-1 bg-neutral-200" />
        </div>
        <div className="flex flex-col gap-2">
          <GoogleSignInButton
            text="signup_with"
            disabled={!agreedToTerms || isSubmitting}
            onCredential={(credential) => void handleGoogleCredential(credential)}
          />
          {!agreedToTerms ? (
            <p className="text-center text-body-sm text-neutral-500">Choose your role and accept the terms to sign up with Google.</p>
          ) : null}
        </div>

        <p className="text-center text-body-sm text-neutral-500">
          Already registered?<GoldLink href={loginHref}>Sign in</GoldLink>
        </p>
      </form>

      <TrustFooter icon="verified_user">
        Identity verification (KYC) is completed after sign-up, before your first bid
      </TrustFooter>
    </div>
  );
}

// useSearchParams() needs a Suspense boundary above it, or `next build` fails to prerender
// this route (missing-suspense-with-csr-bailout).
export default function SignupPage() {
  return (
    <Suspense fallback={null}>
      <SignupPageContent />
    </Suspense>
  );
}
