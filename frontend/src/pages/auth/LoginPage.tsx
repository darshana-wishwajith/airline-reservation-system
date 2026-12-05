import { useEffect, useState, type FormEvent } from "react";
import {
  AuthLayout,
  Divider,
  Field,
  GoogleSignInButton,
  Notice,
  PasswordField,
  SubmitButton,
  linkClass,
} from "@/components/auth/AuthLayout";
import { GOOGLE_CLIENT_ID, postJson, safeRedirect, useAuth, type AuthUser } from "@/lib/auth";
import { useGo } from "@/lib/navigation";
import VerifyEmailStep from "./VerifyEmailStep";

const ADMIN_HINT = "__admin_account__";

function redirectTarget() {
  return safeRedirect(new URLSearchParams(window.location.search).get("redirect"), "/dashboard");
}

/** Where to send a signed-in user: admins go to the console; passengers complete their profile first. */
export function targetAfterLogin(user: AuthUser) {
  if (user.is_admin) return "/admin";
  const target = redirectTarget();
  return user.profile_complete ? target : `/complete-profile?redirect=${encodeURIComponent(target)}`;
}

/**
 * Leaves the sign-in/sign-up page as soon as someone is signed in, whether
 * they arrived signed in or just finished signing in (setUser).
 */
export function useLeaveWhenSignedIn() {
  const { user, loading, signingOut } = useAuth();
  const go = useGo();
  useEffect(() => {
    if (!loading && !signingOut && user) go(targetAfterLogin(user), { replace: true });
  }, [loading, signingOut, user, go]);
}

export default function LoginPage() {
  const { setUser } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [verifyEmail, setVerifyEmail] = useState<string | null>(null);
  useLeaveWhenSignedIn();

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await postJson<{ user: AuthUser }>("/api/auth/login", { email, password });
      setUser(data.user);
    } catch (err) {
      const apiErr = err as Error & { data?: { code?: string } };
      if (apiErr.data?.code === "admin_account") {
        setError(ADMIN_HINT);
      } else if (apiErr.data?.code === "email_not_verified") {
        await postJson("/api/auth/resend-verification", { email }).catch(() => undefined);
        setVerifyEmail(email.trim().toLowerCase());
      } else {
        setError(apiErr.message);
      }
    } finally {
      setLoading(false);
    }
  }

  if (verifyEmail) {
    return (
      <AuthLayout title="Verify your email" subtitle="One more step before you can sign in.">
        <VerifyEmailStep
          email={verifyEmail}
          initialMessage={`Your email isn't verified yet. We sent a new code to ${verifyEmail}.`}
          onVerified={setUser}
        />
      </AuthLayout>
    );
  }

  const signupHref = `/signup${window.location.search}`;

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to book flights and manage your trips."
      footer={
        <>
          New to SkyTrust?{" "}
          <a href={signupHref} className={linkClass}>
            Create an account
          </a>
        </>
      }
    >
      <div className="space-y-5">
        <GoogleSignInButton
          text="signin_with"
          onSuccess={setUser}
          onError={(m) => setError(/admin console/i.test(m) ? ADMIN_HINT : m)}
        />
        {GOOGLE_CLIENT_ID && <Divider label="or sign in with email" />}

        <form onSubmit={submit} className="space-y-4">
          <Notice kind="error">
            {error === ADMIN_HINT ? (
              <>
                This is a staff account.{" "}
                <a href="/admin/login" className="font-semibold underline underline-offset-2">
                  Sign in through the admin console
                </a>
                .
              </>
            ) : (
              error
            )}
          </Notice>
          <Field
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoFocus
          />
          <PasswordField
            label="Password"
            name="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            aside={
              <a href="/forgot-password" className={`text-xs ${linkClass}`}>
                Forgot password?
              </a>
            }
          />
          <SubmitButton loading={loading}>Sign in</SubmitButton>
        </form>
      </div>
    </AuthLayout>
  );
}
