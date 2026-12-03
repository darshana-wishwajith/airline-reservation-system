import { useState, type FormEvent } from "react";
import { CodeField, Notice, SubmitButton, linkClass } from "@/components/auth/AuthLayout";
import { postJson, type AuthUser } from "@/lib/auth";

/** Enter the 6-digit code emailed at signup. Signs the user in on success. */
export default function VerifyEmailStep({
  email,
  onVerified,
  initialMessage,
}: {
  email: string;
  onVerified: (user: AuthUser) => void;
  initialMessage?: string;
}) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState(initialMessage ?? `We sent a 6-digit code to ${email}.`);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await postJson<{ user: AuthUser }>("/api/auth/verify-email", { email, code });
      onVerified(data.user);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function resend() {
    setError("");
    setResending(true);
    try {
      const data = await postJson<{ message: string }>("/api/auth/resend-verification", { email });
      setInfo(data.message);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setResending(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Notice kind="success">{info}</Notice>
      <Notice kind="error">{error}</Notice>
      <CodeField name="code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} autoFocus required />
      <SubmitButton loading={loading}>Verify email</SubmitButton>
      <p className="text-center text-sm text-slate-600 dark:text-slate-400">
        Didn't get it? Check spam, or{" "}
        <button type="button" onClick={resend} disabled={resending} className={linkClass}>
          {resending ? "sending…" : "resend the code"}
        </button>
      </p>
    </form>
  );
}
