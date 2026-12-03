import { useEffect, useState, type FormEvent } from "react";
import { AuthLayout, Field, Notice, PasswordField, SubmitButton, linkClass } from "@/components/auth/AuthLayout";
import { postJson, safeRedirect, useAuth, type AuthUser } from "@/lib/auth";

function adminTarget() {
  const target = safeRedirect(new URLSearchParams(window.location.search).get("redirect"), "/admin");
  return target.startsWith("/admin") || target === "/profile" ? target : "/admin";
}

/**
 * Staff sign-in, separate from the passenger login. Email + password only
 * (no Google, no self sign-up); the server only issues a session to ADMIN accounts.
 */
export default function AdminLoginPage() {
  const { user, loading: authLoading } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (authLoading || !user) return;
    if (user.is_admin) window.location.assign(adminTarget());
  }, [authLoading, user]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await postJson<{ user: AuthUser }>("/api/auth/admin/login", { email, password });
      window.location.assign(adminTarget());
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
    </AuthLayout>
  );
}
