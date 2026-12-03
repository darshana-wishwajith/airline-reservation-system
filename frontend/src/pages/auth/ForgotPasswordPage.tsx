import { useState, type FormEvent } from "react";
import { AuthLayout, CodeField, Field, Notice, PasswordField, SubmitButton, linkClass } from "@/components/auth/AuthLayout";
import { postJson } from "@/lib/auth";

export default function ForgotPasswordPage() {
  const [step, setStep] = useState<"request" | "reset" | "done">("request");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);

  async function requestCode(e?: FormEvent) {
    e?.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await postJson<{ message: string }>("/api/auth/forgot-password", { email });
      setInfo(data.message);
      setStep("reset");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function resetPassword(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (password !== confirm) return setError("Passwords don't match.");
    setLoading(true);
    try {
      await postJson("/api/auth/reset-password", { email, otp, new_password: password });
      setStep("done");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  const footer = (
    <>
      Remembered it?{" "}
      <a href="/login" className={linkClass}>
        Back to sign in
      </a>
    </>
  );

  if (step === "done") {
    return (
      <AuthLayout title="Password updated" footer={footer}>
        <div className="space-y-4">
          <Notice kind="success">Your password has been reset and every other session was signed out.</Notice>
          <a
            href="/login"
            className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-blue-600 text-sm font-semibold text-white shadow-sm shadow-blue-500/20 hover:bg-blue-700"
          >
            Sign in with your new password
          </a>
        </div>
      </AuthLayout>
    );
  }

  if (step === "reset") {
    return (
      <AuthLayout title="Enter your reset code" subtitle={`Sent to ${email}. It expires in 10 minutes.`} footer={footer}>
        <form onSubmit={resetPassword} className="space-y-4">
          <Notice kind="success">{info}</Notice>
          <Notice kind="error">{error}</Notice>
          <CodeField name="otp" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} required autoFocus />
          <PasswordField
            label="New password"
            name="new_password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            maxLength={128}
            hint="At least 8 characters, with letters and numbers or symbols"
          />
          <PasswordField label="Confirm new password" name="confirm" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required maxLength={128} />
          <SubmitButton loading={loading}>Reset password</SubmitButton>
          <p className="text-center text-sm text-slate-600 dark:text-slate-400">
            No code?{" "}
            <button type="button" onClick={() => requestCode()} className={linkClass} disabled={loading}>
              Send a new one
            </button>
          </p>
        </form>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Forgot your password?" subtitle="Enter your email and we'll send you a 6-digit reset code." footer={footer}>
      <form onSubmit={requestCode} className="space-y-4">
        <Notice kind="error">{error}</Notice>
        <Field label="Email" name="email" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
        <SubmitButton loading={loading}>Send reset code</SubmitButton>
      </form>
    </AuthLayout>
  );
}
