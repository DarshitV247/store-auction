"use client";

import { useEffect, useRef, useState } from "react";

// Google Identity Services: https://developers.google.com/identity/gsi/web
const GSI_SCRIPT_SRC = "https://accounts.google.com/gsi/client";
const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";

interface GoogleCredentialResponse {
  credential: string;
}

interface GoogleAccountsId {
  initialize: (config: {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void;
    ux_mode?: "popup" | "redirect";
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
  }) => void;
  renderButton: (parent: HTMLElement, options: Record<string, string | number>) => void;
}

declare global {
  interface Window {
    google?: { accounts: { id: GoogleAccountsId } };
  }
}

let scriptPromise: Promise<void> | null = null;

function loadGsiScript(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = GSI_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      scriptPromise = null;
      reject(new Error("Failed to load Google sign-in."));
    };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

interface Props {
  /** Receives Google's ID token; the caller exchanges it with the backend. */
  onCredential: (credential: string) => void;
  disabled?: boolean;
  /** Google's button wording: "continue_with" (login) or "signup_with" (sign-up). */
  text?: "continue_with" | "signup_with" | "signin_with";
}

/** Official "Continue with Google" button. Renders nothing when no Client ID is configured. */
export function GoogleSignInButton({ onCredential, disabled = false, text = "continue_with" }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const callbackRef = useRef(onCredential);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    callbackRef.current = onCredential;
  }, [onCredential]);

  useEffect(() => {
    if (!CLIENT_ID) return;
    let cancelled = false;
    loadGsiScript()
      .then(() => {
        const container = containerRef.current;
        const gsi = window.google?.accounts?.id;
        if (cancelled || !container || !gsi) return;
        gsi.initialize({
          client_id: CLIENT_ID,
          callback: (response) => callbackRef.current(response.credential),
          ux_mode: "popup",
          cancel_on_tap_outside: true,
        });
        container.innerHTML = "";
        gsi.renderButton(container, {
          type: "standard",
          theme: "outline",
          size: "large",
          text,
          shape: "rectangular",
          logo_alignment: "center",
          width: Math.min(400, container.offsetWidth || 400),
        });
      })
      .catch((err: Error) => !cancelled && setLoadError(err.message));
    return () => {
      cancelled = true;
    };
  }, [text]);

  if (!CLIENT_ID) return null;

  return (
    <div>
      <div
        ref={containerRef}
        className={`flex min-h-[44px] w-full justify-center ${disabled ? "pointer-events-none opacity-60" : ""}`}
        aria-busy={disabled}
      />
      {loadError ? <p className="mt-2 text-center text-xs text-danger-600">{loadError}</p> : null}
    </div>
  );
}
