"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import toast from "react-hot-toast";
import {
  getMe,
  login as apiLogin,
  loginWithGoogle as apiLoginWithGoogle,
  registerWithGoogle as apiRegisterWithGoogle,
  loginWithMfaCode,
  logout as apiLogout,
  refresh as apiRefresh,
  updateMyProfile,
} from "@/lib/api/auth";
import { ApiRequestError } from "@/lib/api/client";
import { getSessionSettings } from "@/lib/api/platformSettings";
import { forgetChats } from "@/lib/assistant-chat";
import { forgetPushDevice } from "@/lib/push";
import type { AccessToken, LoginPayload, LoginResponse, LoginResult, Session } from "@/types/auth";

// Inactivity logout. The timeout comes from the Super Admin's Settings → Security and applies to
// every signed-in user (staff, buyers, sellers). Last activity is kept in localStorage so all open
// tabs share it: activity in one tab keeps the others alive, and a timeout logs every tab out.
const DEFAULT_SESSION_TIMEOUT_MINUTES = 60;
const LAST_ACTIVITY_KEY = "provenix:last-activity";
const ACTIVITY_WRITE_THROTTLE_MS = 15_000;
const IDLE_CHECK_INTERVAL_MS = 30_000;
const ACTIVITY_EVENTS = ["mousedown", "mousemove", "keydown", "scroll", "touchstart", "wheel"] as const;
const TIMEOUT_CHANGED_EVENT = "provenix:session-timeout-changed";

function readLastActivity(): number | null {
  try {
    const value = Number(localStorage.getItem(LAST_ACTIVITY_KEY));
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

function writeLastActivity(timestamp: number) {
  try {
    localStorage.setItem(LAST_ACTIVITY_KEY, String(timestamp));
  } catch {}
}

/** Tell the running auth provider that the Super Admin just changed the timeout. */
export function notifySessionTimeoutChanged(minutes: number) {
  window.dispatchEvent(new CustomEvent<number>(TIMEOUT_CHANGED_EVENT, { detail: minutes }));
}

interface AuthContextValue {
  session: Session | null;
  accessToken: string | null;
  isLoading: boolean;
  /** Password step. Signs in directly, or resolves to an mfa_required challenge when the user has 2FA on. */
  login: (payload: LoginPayload) => Promise<LoginResult>;
  /** Sign in with Google (no password, no authenticator code). */
  loginWithGoogle: (credential: string, accountType?: LoginPayload["account_type"]) => Promise<LoginResult>;
  /** Sign up with Google (role details from the sign-up form) and sign straight in. */
  signupWithGoogle: (payload: Parameters<typeof apiRegisterWithGoogle>[0]) => Promise<LoginResult>;
  /** Second step for 2FA accounts: the 6-digit code from the authenticator app. */
  verifyMfaCode: (mfaToken: string, code: string) => Promise<Session>;
  /** Re-read the signed-in user (e.g. after turning 2FA on/off). */
  reloadSession: () => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (payload: { fullName: string; avatarUrl: string | null }) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

let refreshInFlightPromise: Promise<string | null> | null = null;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearRefreshTimer = useCallback(() => {
    if (refreshTimer.current) {
      clearTimeout(refreshTimer.current);
      refreshTimer.current = null;
    }
  }, []);

  const scheduleRefresh = useCallback(
    (expiresInSeconds: number) => {
      clearRefreshTimer();
      const delayMs = Math.max((expiresInSeconds - 60) * 1000, 5_000);
      refreshTimer.current = setTimeout(() => {
        void runRefresh();
      }, delayMs);
    },
    [clearRefreshTimer],
  );

  const runRefresh = useCallback(async (): Promise<string | null> => {
    if (refreshInFlightPromise) return refreshInFlightPromise;

    const task = (async () => {
      try {
        const token = await apiRefresh();
        setAccessToken(token.access_token);
        scheduleRefresh(token.expires_in);
        const me = await getMe(token.access_token);
        setSession(me);
        return token.access_token;
      } catch (error) {
        // Signed out (the session ended without a logout here): this browser must stop getting
        // the old account's notifications. Not on a network blip - only when the server says so.
        if (error instanceof ApiRequestError && error.status === 401) {
          void forgetPushDevice().catch(() => undefined);
          // And the old account's AI chat (a guest's own chat stays: every guest page load gets here).
          forgetChats({ keepGuest: true });
        }
        setAccessToken(null);
        setSession(null);
        return null;
      } finally {
        refreshInFlightPromise = null;
      }
    })();

    refreshInFlightPromise = task;
    return task;
  }, [scheduleRefresh]);

  useEffect(() => {
    void runRefresh().finally(() => setIsLoading(false));
    return clearRefreshTimer;
  }, []);

  const startSession = useCallback(
    async (token: AccessToken): Promise<Session> => {
      writeLastActivity(Date.now());
      setAccessToken(token.access_token);
      scheduleRefresh(token.expires_in);
      const me = await getMe(token.access_token);
      setSession(me);
      return me;
    },
    [scheduleRefresh],
  );

  const finishLogin = useCallback(
    async (result: LoginResponse): Promise<LoginResult> => {
      if (result.mfa_required && result.mfa_token) {
        return { status: "mfa_required", mfaToken: result.mfa_token };
      }
      if (!result.access_token || result.expires_in == null) {
        throw new ApiRequestError(500, "unknown_error", "Login failed. Please try again.");
      }
      const session = await startSession({
        access_token: result.access_token,
        token_type: "bearer",
        expires_in: result.expires_in,
      });
      return { status: "signed_in", session };
    },
    [startSession],
  );

  const login = useCallback(
    async (payload: LoginPayload) => finishLogin(await apiLogin(payload)),
    [finishLogin],
  );

  const loginWithGoogle = useCallback(
    async (credential: string, accountType?: LoginPayload["account_type"]) =>
      finishLogin(await apiLoginWithGoogle(credential, accountType)),
    [finishLogin],
  );

  const signupWithGoogle = useCallback(
    async (payload: Parameters<typeof apiRegisterWithGoogle>[0]) => finishLogin(await apiRegisterWithGoogle(payload)),
    [finishLogin],
  );

  const verifyMfaCode = useCallback(
    async (mfaToken: string, code: string) => startSession(await loginWithMfaCode(mfaToken, code)),
    [startSession],
  );

  const reloadSession = useCallback(async () => {
    if (!accessToken) return;
    setSession(await getMe(accessToken));
  }, [accessToken]);

  const logout = useCallback(async () => {
    clearRefreshTimer();
    // Before the token goes: the server forgets this browser, so no notifications after logout.
    await forgetPushDevice(accessToken).catch(() => undefined);
    try {
      if (accessToken) await apiLogout(accessToken);
    } catch (error) {
      if (!(error instanceof ApiRequestError)) throw error;
    } finally {
      // The AI chat starts afresh after a logout.
      forgetChats();
      setAccessToken(null);
      setSession(null);
    }
  }, [accessToken, clearRefreshTimer]);

  // null until the tenant's value is known, so a longer configured timeout isn't cut short by the default.
  const [timeoutMinutes, setTimeoutMinutes] = useState<number | null>(null);
  const isSignedIn = !!session && !!accessToken;

  useEffect(() => {
    if (!accessToken) return;
    getSessionSettings(accessToken)
      .then((s) => setTimeoutMinutes(s.session_timeout_minutes))
      .catch(() => setTimeoutMinutes(DEFAULT_SESSION_TIMEOUT_MINUTES));
    // Only refetch per user, not on every token refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.id]);

  useEffect(() => {
    function onChanged(e: Event) {
      const minutes = (e as CustomEvent<number>).detail;
      if (minutes > 0) setTimeoutMinutes(minutes);
    }
    window.addEventListener(TIMEOUT_CHANGED_EVENT, onChanged);
    return () => window.removeEventListener(TIMEOUT_CHANGED_EVENT, onChanged);
  }, []);

  useEffect(() => {
    if (!isSignedIn || timeoutMinutes === null) return;
    const timeoutMs = timeoutMinutes * 60_000;
    let lastWrite = 0;
    let expired = false;

    function expire() {
      if (expired) return;
      expired = true;
      try {
        localStorage.removeItem(LAST_ACTIVITY_KEY);
      } catch {}
      void logout()
        .catch(() => null)
        .finally(() => {
          toast.error("You were logged out after a period of inactivity.");
          window.location.assign("/login");
        });
    }

    function check() {
      const last = readLastActivity();
      if (last !== null && Date.now() - last >= timeoutMs) expire();
    }

    function onActivity() {
      const now = Date.now();
      if (now - lastWrite < ACTIVITY_WRITE_THROTTLE_MS) return;
      // Don't let activity revive a session that already went idle past the limit (e.g. a laptop waking up).
      const last = readLastActivity();
      if (last !== null && now - last >= timeoutMs) return expire();
      lastWrite = now;
      writeLastActivity(now);
    }

    // A session restored on page load counts as idle since the last recorded activity.
    if (readLastActivity() === null) writeLastActivity(Date.now());
    check();

    ACTIVITY_EVENTS.forEach((name) => window.addEventListener(name, onActivity, { passive: true }));
    const interval = setInterval(check, IDLE_CHECK_INTERVAL_MS);
    document.addEventListener("visibilitychange", check);
    return () => {
      ACTIVITY_EVENTS.forEach((name) => window.removeEventListener(name, onActivity));
      clearInterval(interval);
      document.removeEventListener("visibilitychange", check);
    };
  }, [isSignedIn, timeoutMinutes, logout]);

  const updateProfile = useCallback(async ({ fullName, avatarUrl }: { fullName: string; avatarUrl: string | null }) => {
    if (!accessToken) throw new Error("You must be signed in.");
    const updated = await updateMyProfile(accessToken, { full_name: fullName, avatar_url: avatarUrl });
    setSession(updated);
  }, [accessToken]);

  return (
    <AuthContext.Provider
      value={{ session, accessToken, isLoading, login, loginWithGoogle, signupWithGoogle, verifyMfaCode, reloadSession, logout, updateProfile }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}
