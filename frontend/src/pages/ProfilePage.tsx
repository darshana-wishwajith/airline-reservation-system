import { useEffect, useState, type FormEvent } from "react";
import { KeyRound, ShieldCheck, UserRound } from "lucide-react";
import { AppShell, FullPageSpinner, GlassCard, PageHeader, useRequireUser } from "@/components/AppShell";
import { Field, Notice, PasswordField, SubmitButton } from "@/components/auth/AuthLayout";
import { postJson, useAuth, type AuthUser } from "@/lib/auth";

/** Passenger profile: Update personal details (CRUD "U") and change password. */
export default function ProfilePage() {
  const user = useRequireUser({ role: "any" });
  if (!user) return <FullPageSpinner />;
  const admin = !!user.is_admin;

  return (
    <AppShell portal={admin ? "admin" : "passenger"} active="profile" title={admin ? "My account" : "Profile & security"}>
      <PageHeader
        eyebrow="Account"
        title={admin ? "My account" : "Profile & security"}
        description={
          <>
            Signed in as <span className="font-mono">{user.email}</span>
            {user.created_at && <> · member since {formatDate(user.created_at)}</>}
          </>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {admin ? <AdminAccountCard user={user} /> : <DetailsForm user={user} />}
        <PasswordForm user={user} />
      </div>
    </AppShell>
  );
}

function formatDate(value: string) {
  const d = new Date(value);
  return isNaN(d.getTime()) ? value : d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

function AdminAccountCard({ user }: { user: AuthUser }) {
  const rows: [string, string][] = [
    ["Name", `${user.first_name} ${user.last_name}`],
    ["Email", user.email],
    ["Role", "Administrator"],
    ["Signed in via", "Admin console (email + password)"],
  ];
  return (
    <GlassCard className="p-6">
      <h2 className="flex items-center gap-2 text-lg font-semibold mb-1">
        <ShieldCheck className="w-5 h-5 text-amber-600 dark:text-amber-400" /> Staff account
      </h2>
      <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">Administrator roles are granted in the database by another administrator.</p>
      <dl className="divide-y divide-slate-200/80 dark:divide-slate-800">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 py-2.5 text-sm">
            <dt className="text-slate-500 dark:text-slate-400">{k}</dt>
            <dd className="font-medium text-right">{v}</dd>
          </div>
        ))}
      </dl>
    </GlassCard>
  );
}

function DetailsForm({ user }: { user: AuthUser }) {
  const { setUser } = useAuth();
  const [form, setForm] = useState({ first_name: "", last_name: "", mobile: "", passport: "" });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setForm({
      first_name: user.first_name ?? "",
      last_name: user.last_name ?? "",
      mobile: user.mobile ?? "",
      passport: user.passport ?? "",
    });
  }, [user]);

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);
    try {
      const data = await postJson<{ user: AuthUser }>("/api/auth/update-profile", form);
      setUser(data.user);
      setSuccess("Your profile has been updated.");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <GlassCard className="p-6">
      <h2 className="flex items-center gap-2 text-lg font-semibold mb-1">
        <UserRound className="w-5 h-5 text-blue-600 dark:text-blue-400" /> Personal details
      </h2>
      <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">These appear on your boarding passes.</p>
      <form onSubmit={submit} className="space-y-4">
        <Notice kind="error">{error}</Notice>
        <Notice kind="success">{success}</Notice>
        <div className="grid grid-cols-2 gap-3">
          <Field label="First name" name="first_name" value={form.first_name} onChange={set("first_name")} required maxLength={50} />
          <Field label="Last name" name="last_name" value={form.last_name} onChange={set("last_name")} required maxLength={50} />
        </div>
        <Field label="Email" name="email" value={user.email} disabled hint="Your sign-in email can't be changed." />
        <Field label="Mobile" name="mobile" type="tel" autoComplete="tel" placeholder="+94771234567" value={form.mobile} onChange={set("mobile")} required maxLength={15} />
        <Field
          label="Passport no."
          name="passport"
          value={form.passport}
          onChange={set("passport")}
          disabled={!!user.passport}
          required
          maxLength={20}
          hint={user.passport ? "Your passport number is locked once set." : "Must match the passport you will travel with."}
        />
        <SubmitButton loading={loading}>Save changes</SubmitButton>
      </form>
    </GlassCard>
  );
}

function PasswordForm({ user }: { user: AuthUser }) {
  const { setUser } = useAuth();
  const [form, setForm] = useState({ current_password: "", new_password: "", confirm: "" });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess("");
    if (form.new_password !== form.confirm) {
      setError("The new passwords don't match.");
      return;
    }
    setLoading(true);
    try {
      const data = await postJson<{ user?: AuthUser }>("/api/auth/change-password", {
        current_password: form.current_password,
        new_password: form.new_password,
      });
      if (data.user) setUser(data.user);
      setForm({ current_password: "", new_password: "", confirm: "" });
      setSuccess("Password changed. Other devices have been signed out.");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <GlassCard className="p-6">
      <h2 className="flex items-center gap-2 text-lg font-semibold mb-1">
        <KeyRound className="w-5 h-5 text-blue-600 dark:text-blue-400" /> {user.has_password ? "Change password" : "Set a password"}
      </h2>
      <p className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mb-5">
        <ShieldCheck className="w-3.5 h-3.5" /> Stored only as a salted hash. Changing it signs out your other sessions.
      </p>
      <form onSubmit={submit} className="space-y-4">
        <Notice kind="error">{error}</Notice>
        <Notice kind="success">{success}</Notice>
        {user.has_password && (
          <PasswordField label="Current password" name="current_password" autoComplete="current-password" value={form.current_password} onChange={set("current_password")} required />
        )}
        <PasswordField label="New password" name="new_password" autoComplete="new-password" value={form.new_password} onChange={set("new_password")} required minLength={8} />
        <PasswordField label="Confirm new password" name="confirm" autoComplete="new-password" value={form.confirm} onChange={set("confirm")} required minLength={8} />
        <SubmitButton loading={loading}>{user.has_password ? "Change password" : "Set password"}</SubmitButton>
      </form>
    </GlassCard>
  );
}
