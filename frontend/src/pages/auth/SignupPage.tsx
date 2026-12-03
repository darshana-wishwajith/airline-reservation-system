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
import { GOOGLE_CLIENT_ID, postJson, useAuth } from "@/lib/auth";
import { goAfterLogin } from "./LoginPage";
import VerifyEmailStep from "./VerifyEmailStep";

function passwordProblem(pw: string) {
  if (pw.length < 8) return "At least 8 characters";
  if (/^\d+$/.test(pw) || /^[A-Za-z]+$/.test(pw)) return "Mix letters with numbers or symbols";
  return "";
}

export default function SignupPage() {
  const { user, loading: authLoading } = useAuth();
  const [form, setForm] = useState({
    first_name: "",
    last_name: "",
    email: "",
    mobile: "",
    passport: "",
    password: "",
    confirm: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [verifyEmail, setVerifyEmail] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && user) goAfterLogin(user);
  }, [authLoading, user]);

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    const problem = passwordProblem(form.password);
    if (problem) return setError(`Password: ${problem.toLowerCase()}.`);
    if (form.password !== form.confirm) return setError("Passwords don't match.");

    setLoading(true);
    try {
      const { confirm: _confirm, ...payload } = form;
      void _confirm;
      const data = await postJson<{ email: string }>("/api/auth/signup", payload);
      setVerifyEmail(data.email);
    } catch (err) {
      const apiErr = err as Error & { data?: { code?: string; email?: string } };
      if (apiErr.data?.code === "email_failed" && apiErr.data.email) {
        setVerifyEmail(apiErr.data.email);
      } else {
        setError(apiErr.message);
      }
    } finally {
      setLoading(false);
    }
  }

  if (verifyEmail) {
    return (
      <AuthLayout title="Check your email" subtitle="Enter the code to activate your account.">
        <VerifyEmailStep email={verifyEmail} onVerified={goAfterLogin} />
      </AuthLayout>
    );
  }

  const strength = form.password ? passwordProblem(form.password) : "";

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Book seats, keep your boarding passes, and manage trips in one place."
      footer={
        <>
          Already have an account?{" "}
          <a href={`/login${window.location.search}`} className={linkClass}>
            Sign in
          </a>
        </>
      }
    >
      <div className="space-y-5">
        <GoogleSignInButton text="signup_with" onSuccess={goAfterLogin} onError={setError} />
        {GOOGLE_CLIENT_ID && <Divider label="or sign up with email" />}

        <form onSubmit={submit} className="space-y-4">
          <Notice kind="error">{error}</Notice>
          <div className="grid grid-cols-2 gap-3">
            <Field label="First name" name="first_name" autoComplete="given-name" value={form.first_name} onChange={set("first_name")} required maxLength={50} />
            <Field label="Last name" name="last_name" autoComplete="family-name" value={form.last_name} onChange={set("last_name")} required maxLength={50} />
          </div>
          <Field label="Email" name="email" type="email" autoComplete="email" placeholder="you@example.com" value={form.email} onChange={set("email")} required maxLength={100} />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Mobile" name="mobile" type="tel" autoComplete="tel" placeholder="+94771234567" value={form.mobile} onChange={set("mobile")} required maxLength={15} />
            <Field label="Passport no." name="passport" placeholder="N1234567" value={form.passport} onChange={set("passport")} required maxLength={20} />
          </div>
          <PasswordField
            label="Password"
            name="password"
            autoComplete="new-password"
            value={form.password}
            onChange={set("password")}
            required
            maxLength={128}
            hint={form.password ? (strength ? `Needs: ${strength.toLowerCase()}` : "Looks good") : "At least 8 characters, with letters and numbers or symbols"}
          />
          <PasswordField label="Confirm password" name="confirm" autoComplete="new-password" value={form.confirm} onChange={set("confirm")} required maxLength={128} />
          <SubmitButton loading={loading}>Create account</SubmitButton>
        </form>
      </div>
    </AuthLayout>
  );
}
