import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { GoogleOAuthProvider } from "@react-oauth/google";
import { useRouter } from "@tanstack/react-router";
import { API_BASE_URL } from "./api";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
export interface AuthUser {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  mobile: string | null;
  passport: string | null;
  created_at?: string;
  email_verified: boolean;
  has_password: boolean;
  google_linked: boolean;
  profile_complete: boolean;
  role?: "PASSENGER" | "ADMIN";
  is_admin?: boolean;
  /** Credit from refunds, spendable at checkout */
  wallet_balance?: number;
}

export interface ApiError {
  error?: string;
  code?: string;
  email?: string;
}

export const GOOGLE_CLIENT_ID: string = import.meta.env.VITE_GOOGLE_CLIENT_ID || "";

// ---------------------------------------------------------------------------
// apiFetch: sends cookies and the CSRF header, and renews an expired session once
// ---------------------------------------------------------------------------
function readCookie(name: string): string | undefined {
  return document.cookie
    .split("; ")
    .find((c) => c.startsWith(`${name}=`))
    ?.split("=")[1];
}

// Endpoints where a 401 means "wrong credentials", not "session expired"
const NO_REFRESH = [
  "/api/auth/refresh",
  "/api/auth/login",
  "/api/auth/signup",
  "/api/auth/verify-email",
  "/api/auth/google",
  "/api/auth/forgot-password",
  "/api/auth/reset-password",
  "/api/auth/logout",
  "/api/auth/admin/",
];

let refreshInFlight: Promise<boolean> | null = null;

function refreshSession(): Promise<boolean> {
  if (!refreshInFlight) {
    refreshInFlight = rawFetch("/api/auth/refresh", { method: "POST" }, "csrf_refresh_token")
      .then((r) => r.ok)
      .catch(() => false)
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

function rawFetch(path: string, init: RequestInit, csrfCookie = "csrf_access_token") {
  const method = (init.method || "GET").toUpperCase();
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  if (method !== "GET" && method !== "HEAD") {
    const csrf = readCookie(csrfCookie);
    if (csrf) headers.set("X-CSRF-TOKEN", decodeURIComponent(csrf));
  }
  return fetch(`${API_BASE_URL}${path}`, { ...init, headers, credentials: "include" });
}

/** fetch() for the Flask API. Use this for every /api call. */
export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const res = await rawFetch(path, init);
  if (res.status !== 401 || NO_REFRESH.some((p) => path.startsWith(p))) return res;

  const refreshed = await refreshSession();
  return refreshed ? rawFetch(path, init) : res;
}

/** POST JSON and parse the JSON reply. Throws an Error with the API message. */
export async function postJson<T = Record<string, unknown>>(path: string, body: unknown): Promise<T> {
  const res = await apiFetch(path, { method: "POST", body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error((data as ApiError).error || `Request failed (${res.status})`) as Error & {
      status: number;
      data: ApiError;
    };
    err.status = res.status;
    err.data = data as ApiError;
    throw err;
  }
  return data as T;
}

/** Only allow redirects to paths inside this app (no open redirects). */
export function safeRedirect(target: unknown, fallback = "/"): string {
  return typeof target === "string" && target.startsWith("/") && !target.startsWith("//") ? target : fallback;
}

// ---------------------------------------------------------------------------
// AuthProvider / useAuth
// ---------------------------------------------------------------------------
interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  /** True while logout() is moving to its destination; guards wait instead of redirecting. */
  signingOut: boolean;
  setUser: (user: AuthUser | null) => void;
  reload: () => Promise<AuthUser | null>;
  /** Ends the session, navigates (client-side) to redirectTo, then clears the user. */
  logout: (redirectTo?: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [signingOut, setSigningOut] = useState(false);
  const router = useRouter();

  const reload = useCallback(async () => {
    try {
      const res = await apiFetch("/api/auth/me");
      const data = res.ok ? await res.json() : null;
      const next: AuthUser | null = data?.user ?? null;
      setUser(next);
      return next;
    } catch {
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(
    async (redirectTo?: string) => {
      setSigningOut(true);
      try {
        await rawFetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
        if (redirectTo) await router.navigate({ href: redirectTo, replace: true });
      } finally {
        setUser(null);
        setSigningOut(false);
      }
    },
    [router],
  );

  useEffect(() => {
    reload();
  }, [reload]);

  const value = useMemo(
    () => ({ user, loading, signingOut, setUser, reload, logout }),
    [user, loading, signingOut, reload, logout],
  );

  const tree = <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
  // Google sign-in is optional: without a client ID the button is hidden
  return GOOGLE_CLIENT_ID ? <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID} locale="en">{tree}</GoogleOAuthProvider> : tree;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}
