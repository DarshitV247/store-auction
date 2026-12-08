"use client";

import { authHref, buyerDestination, withTracking } from "@/lib/tracking/carry";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import Swal from "sweetalert2";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";
import { ResendVerificationForm } from "@/components/auth/ResendVerificationForm";
import { useAuthRole, useAuthScene } from "@/components/auth/AuthShell";
import {
  AuthHeading,
  BackLink,
  FormMessage,
  GoldLink,
  OrDivider,
  OtpInput,
  PasswordField,
  PrimaryButton,
  TrustFooter,
  UnderlineField,
} from "@/components/auth/AuthUI";
import { ApiRequestError } from "@/lib/api/client";
import { resolveErrorMessage } from "@/lib/api/errorMessages";
import { useAuth } from "@/lib/auth/session-context";
import { validateLogin, type LoginFieldErrors } from "@/lib/validation/authSchemas";
import type { LoginPayload, Session } from "@/types/auth";

const INITIAL_VALUES: LoginPayload = { email: "", password: "" };

/** Five wrong passwords block the email on the server for 10 minutes; say so in a modal. */
function showLockedAlert() {
  return Swal.fire({
    title: "Account temporarily blocked",
    html: "This account is temporarily blocked.<br />Try again after <strong>10 minutes</strong>.",
    iconHtml: '<span class="material-symbols-outlined" style="font-size:34px">lock_clock</span>',
    confirmButtonText: "Okay",
    buttonsStyling: false,
    customClass: {
      popup: "swal-provenix",
      icon: "swal-provenix-icon",
      title: "swal-provenix-title",
      htmlContainer: "swal-provenix-text",
      confirmButton: "swal-provenix-confirm",
    },
  });
}

function LoginPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login, loginWithGoogle, verifyMfaCode, session, isLoading } = useAuth();
  const [values, setValues] = useState<LoginPayload>(INITIAL_VALUES);
  const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [needsVerification, setNeedsVerification] = useState(false);
  // Wrong email or password: both fields turn into red boxes until either is edited.
  const [badCredentials, setBadCredentials] = useState(false);
  // Set after a correct password (2FA is mandatory): show the Google Authenticator code step.
  const [mfaToken, setMfaToken] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  // Set once they're being sent on to where they were going (see the effect below).
  const sentOn = useRef(false);
  // The two-factor step gets its own photograph in the split screen.
  const setScene = useAuthScene();
  // Phone: the account type picked before the form (null on a desktop). The server checks it.
  const { role: accountType } = useAuthRole();
  useEffect(() => {
    setScene(mfaToken ? "mfa" : null);
  }, [mfaToken, setScene]);

  function showError(error: unknown) {
    if (error instanceof ApiRequestError) {
      setFieldErrors((prev) => ({ ...prev, ...error.fieldErrors }));
      if (error.code === "account_locked") {
        setFormError(null);
        void showLockedAlert();
        return;
      }
      setFormError(resolveErrorMessage(error.code, error.message));
      if (error.code === "email_not_verified") setNeedsVerification(true);
    } else {
      setFormError("Something went wrong. Please try again.");
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setNeedsVerification(false);
    // Cleared first, so a repeat failure adds the class again and the shake replays.
    setBadCredentials(false);

    const errors = validateLogin(values);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setIsSubmitting(true);
    try {
      const result = await login(accountType ? { ...values, account_type: accountType } : values);
      if (result.status === "mfa_required") {
        setMfaToken(result.mfaToken);
        setMfaCode("");
        return;
      }
      sentOn.current = true;
      redirectAfterLogin(result.session);
    } catch (error) {
      showError(error);
      if (error instanceof ApiRequestError && error.status === 401) setBadCredentials(true);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleGoogleCredential(credential: string) {
    setFormError(null);
    setNeedsVerification(false);
    setFieldErrors({});
    setIsSubmitting(true);
    try {
      // Accounts with 2FA on still owe their authenticator code after Google.
      const result = await loginWithGoogle(credential, accountType ?? undefined);
      if (result.status === "mfa_required") {
        setMfaToken(result.mfaToken);
        setMfaCode("");
        return;
      }
      sentOn.current = true;
      redirectAfterLogin(result.session);
    } catch (error) {
      showError(error);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleMfaSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!mfaToken) return;
    setFormError(null);
    if (!/^\d{6}$/.test(mfaCode)) {
      setFormError("Enter the 6-digit code from Google Authenticator.");
      return;
    }
    setIsSubmitting(true);
    try {
      sentOn.current = true;
      redirectAfterLogin(await verifyMfaCode(mfaToken, mfaCode));
    } catch (error) {
      setMfaCode("");
      if (error instanceof ApiRequestError && error.status === 401) {
        // Challenge expired or was already used — back to the password step.
        setMfaToken(null);
      }
      showError(error);
    } finally {
      setIsSubmitting(false);
    }
  }


  function redirectAfterLogin(session: Session) {
      const isAgencyAdmin = session.roles.includes("agency_admin");
      const isMarketer = session.roles.includes("agency_marketer");
      const isInfluencer = session.roles.includes("influencer");
      const isStaff = session.roles.some((role) =>
        ["super_admin", "auction_manager", "marketing", "legal", "finance", "gemologist", "executive", "senior_admin", "director", "marketing_director", "c_level"].includes(role),
      );
      // A seller (who also holds the buyer role) who picked Buyer on a phone goes to the buyer side.
      const isSeller = session.roles.includes("seller") && accountType !== "buyer";
      const redirect = searchParams.get("redirect");

      let destination: string;
      if (session.roles.includes("escrow")) {
        destination = "/escrow-account";
      } else if (session.roles.includes("ledger")) {
        destination = "/ledger";
      } else if (isAgencyAdmin) {
        destination = "/agency-admin/dashboard";
      } else if (isMarketer) {
        destination = "/marketer/listings";
      } else if (isInfluencer) {
        destination = "/influencer/dashboard";
      } else if (isStaff) {
        if (redirect?.startsWith("/browse-properties/")) {
          destination = redirect.replace("/browse-properties/", "/admin/properties/");
        } else if (redirect?.startsWith("/live-auctions/")) {
          const auctionId = redirect.slice("/live-auctions/".length);
          const isAppraiserOrManager = session.roles.some((r) =>
            ["auction_manager", "gemologist"].includes(r),
          );
          destination = isAppraiserOrManager
            ? `/auctions?edit=${auctionId}`
            : `/auctions/${auctionId}`;
        } else {
          destination = "/dashboard";
        }
      } else if (isSeller) {
        destination = "/seller/dashboard";
                // destination = "/login";

      } else {
        // A buyer goes on to what they were doing, still carrying an influencer link's tracking.
        destination = withTracking(buyerDestination(redirect), searchParams);
      }

      router.push(destination);
      router.refresh();
  }

  // Already signed in (the browser's Back button brought them here, say): straight on to where
  // they were going, never the sign-in form. Once only, and not while a sign-in is in progress -
  // that redirects on its own.
  useEffect(() => {
    if (isLoading || !session || isSubmitting || mfaToken || sentOn.current) return;
    sentOn.current = true;
    redirectAfterLogin(session);
    // redirectAfterLogin reads the URL; it doesn't need to be a dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading, session, isSubmitting, mfaToken]);

  if (mfaToken) {
    return (
      <div className="flex flex-col gap-10">
        <div className="flex flex-col gap-5">
          <BackLink
            onClick={() => {
              setMfaToken(null);
              setMfaCode("");
              setFormError(null);
            }}
          >
            Back to sign in
          </BackLink>
          <AuthHeading eyebrow="Security check" title="Two-factor authentication">
            Enter the 6-digit code from Google Authenticator for{" "}
            <span className="font-medium text-noir">{values.email}</span>.
          </AuthHeading>
        </div>

        <form className="flex flex-col gap-8" onSubmit={handleMfaSubmit} noValidate>
          <OtpInput value={mfaCode} onChange={setMfaCode} disabled={isSubmitting} />
          <FormMessage message={formError} />
          <PrimaryButton isLoading={isSubmitting} disabled={!/^\d{6}$/.test(mfaCode)}>
            Verify &amp; continue
          </PrimaryButton>
        </form>

        <TrustFooter icon="verified_user">
          Lost your authenticator? Ask your administrator to reset two-factor
        </TrustFooter>
      </div>
    );
  }

  const googleEnabled = Boolean(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID);

  return (
    <div className="flex flex-col gap-9">
      <div className="flex flex-col gap-5">
        {/* Phone: the sheet has its own way back. */}
        <div className="hidden lg:block">
          <BackLink href="/">Back to home</BackLink>
        </div>
        <AuthHeading eyebrow="Welcome back" title="Sign in to the saleroom">
          Log in to continue to your account.
        </AuthHeading>
      </div>

      {googleEnabled && (
        <div className="flex flex-col gap-9">
          <div>
            <GoogleSignInButton onCredential={(credential) => void handleGoogleCredential(credential)} disabled={isSubmitting} />
            <p className="mt-2 text-center text-body-sm text-neutral-500">For existing accounts. No password or code needed.</p>
          </div>
          <OrDivider />
        </div>
      )}

      <form className="flex flex-col gap-7" onSubmit={handleSubmit} noValidate>
        <UnderlineField
          id="email"
          label="Email address"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={values.email}
          error={fieldErrors.email}
          invalid={badCredentials}
          onChange={(event) => {
            setValues((prev) => ({ ...prev, email: event.target.value }));
            setBadCredentials(false);
          }}
        />

        <PasswordField
          id="password"
          label="Password"
          autoComplete="current-password"
          placeholder="Enter password"
          value={values.password}
          error={fieldErrors.password}
          invalid={badCredentials}
          onChange={(event) => {
            setValues((prev) => ({ ...prev, password: event.target.value }));
            setBadCredentials(false);
          }}
          below={
            <div className="flex justify-end pt-1">
              <Link
                href="/forgot-password"
                className="label-caps border-b border-gold/50 text-brand-600 transition-colors hover:border-noir hover:text-noir"
              >
                Forgot password?
              </Link>
            </div>
          }
        />

        <FormMessage message={formError} />

        <div className="pt-2">
          <PrimaryButton isLoading={isSubmitting}>Sign in</PrimaryButton>
        </div>

        <p className="text-center text-body-sm text-neutral-500">
          New to Provenix?<GoldLink href={authHref("/signup", searchParams.get("redirect"), searchParams)}>Register</GoldLink>
        </p>
      </form>

      {needsVerification ? <ResendVerificationForm initialEmail={values.email} /> : null}

      <TrustFooter>Encrypted sign-in · KYC-verified bidders · Escrow-protected</TrustFooter>
    </div>
  );
}

// useSearchParams() needs a Suspense boundary above it, or `next build` fails to prerender
// this route (missing-suspense-with-csr-bailout).
export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginPageContent />
    </Suspense>
  );
}
