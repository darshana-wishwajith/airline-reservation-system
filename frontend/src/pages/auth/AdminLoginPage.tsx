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

function adminTarget() {
  const target = safeRedirect(new URLSearchParams(window.location.search).get("redirect"), "/admin");
  return target.startsWith("/admin") || target === "/profile" ? target : "/admin";
}

/**
 * Staff sign-in, separate from the passenger login. Google or email + password,
 * no self sign-up: the server only issues a session to existing ADMIN accounts.
 */
export default function AdminLoginPage() {
  const { user, loading: authLoading, signingOut, setUser } = useAuth();
  const go = useGo();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Signed in as staff (already, or just now) → straight into the console
  useEffect(() => {
    if (authLoading || signingOut || !user?.is_admin) return;
    go(adminTarget(), { replace: true });
  }, [authLoading, signingOut, user, go]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await postJson<{ user: AuthUser }>("/api/auth/admin/login", { email, password });
      setUser(data.user);
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  }

  const signedInPassenger = !!user && !user.is_admin;

  return (
    <AuthLayout
      variant="admin"
      title="Admin console"
      subtitle="Sign in with your SkyTrust staff account."
      footer={
        <>
          Travelling with us?{" "}
          <a href="/login" className={linkClass}>
            Passenger sign in
          </a>
        </>
      }
    >
      {signedInPassenger && (
        <div className="mb-4">
          <Notice kind="error">
            You're signed in as a passenger ({user.email}). Sign in below with a staff account to continue.
          </Notice>
        </div>
      )}
      <div className="space-y-5">
        <GoogleSignInButton
          text="signin_with"
          endpoint="/api/auth/admin/google"
          onSuccess={setUser}
          onError={setError}
        />
        {GOOGLE_CLIENT_ID && <Divider label="or sign in with email" />}

        <form onSubmit={submit} className="space-y-4">
          <Notice kind="error">{error}</Notice>
          <Field
            label="Staff email"
            name="email"
            type="email"
            autoComplete="username"
            placeholder="name@skytrust.example"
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
          <SubmitButton loading={loading}>Sign in to console</SubmitButton>
        </form>
      </div>
    </AuthLayout>
  );
}
