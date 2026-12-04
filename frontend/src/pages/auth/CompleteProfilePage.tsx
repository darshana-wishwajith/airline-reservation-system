import { useEffect, useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { AuthLayout, Field, Notice, SubmitButton } from "@/components/auth/AuthLayout";
import { postJson, safeRedirect, useAuth, type AuthUser } from "@/lib/auth";
import { useGo } from "@/lib/navigation";

/** Google sign-ups arrive without passport/mobile; both are needed to book. */
export default function CompleteProfilePage() {
  const { user, loading: authLoading, signingOut, setUser } = useAuth();
  const go = useGo();
  const [form, setForm] = useState({ first_name: "", last_name: "", mobile: "", passport: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const target = safeRedirect(new URLSearchParams(window.location.search).get("redirect"), "/flights");

  // Signed out → sign in first; profile done (now or before) → continue to the target
  useEffect(() => {
    if (authLoading || signingOut) return;
    if (!user) {
      go(`/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`, { replace: true });
    } else if (user.profile_complete) {
      go(target, { replace: true });
    } else {
      setForm({
        first_name: user.first_name ?? "",
        last_name: user.last_name ?? "",
        mobile: user.mobile ?? "",
        passport: user.passport ?? "",
      });
    }
  }, [authLoading, signingOut, user, target, go]);

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await postJson<{ user: AuthUser }>("/api/auth/complete-profile", form);
      setUser(data.user);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  if (authLoading || !user || user.profile_complete) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] dark:bg-[#0B0F19]">
        <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <AuthLayout
      title="Complete your profile"
      subtitle={`Signed in as ${user.email}. We need these details for your boarding pass.`}
    >
      <form onSubmit={submit} className="space-y-4">
        <Notice kind="error">{error}</Notice>
        <div className="grid grid-cols-2 gap-3">
          <Field label="First name" name="first_name" value={form.first_name} onChange={set("first_name")} required maxLength={50} />
          <Field label="Last name" name="last_name" value={form.last_name} onChange={set("last_name")} required maxLength={50} />
        </div>
        <Field label="Mobile" name="mobile" type="tel" autoComplete="tel" placeholder="+94771234567" value={form.mobile} onChange={set("mobile")} required maxLength={15} autoFocus />
        <Field
          label="Passport no."
          name="passport"
          placeholder="N1234567"
          value={form.passport}
          onChange={set("passport")}
          required
          maxLength={20}
          hint="Must match the passport you will travel with. It can't be changed later."
        />
        <SubmitButton loading={loading}>Save and continue</SubmitButton>
      </form>
    </AuthLayout>
  );
}
