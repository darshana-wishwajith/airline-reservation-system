import { useState, type InputHTMLAttributes, type ReactNode } from "react";
import { GoogleLogin } from "@react-oauth/google";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2, Moon, Plane, ShieldCheck, Sun } from "lucide-react";
import { useTheme } from "@/components/ui/theme-provider";
import { GOOGLE_CLIENT_ID, postJson, type AuthUser } from "@/lib/auth";

// ---------------------------------------------------------------------------
// Theme helper (same logic as the LandingPage header)
// ---------------------------------------------------------------------------
export function useIsDark() {
  const { theme, setTheme } = useTheme();
  const isDark =
    theme === "dark" ||
    (theme === "system" && typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  return { isDark, toggleTheme: () => setTheme(isDark ? "light" : "dark") };
}

// ---------------------------------------------------------------------------
// Page shell: SkyTrust header, ambient orbs and a frosted glass card
// ---------------------------------------------------------------------------
export function AuthLayout({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const { isDark, toggleTheme } = useIsDark();

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#F8FAFC] dark:bg-[#0B0F19] text-slate-900 dark:text-slate-100 font-sans transition-colors duration-200 selection:bg-blue-500/20 selection:text-blue-600">
      {/* Ambient gradient orbs */}
      <div className="pointer-events-none absolute inset-0 -z-0 overflow-hidden">
        <div className="absolute -top-28 -left-20 h-[550px] w-[550px] rounded-full bg-gradient-to-br from-blue-600/25 via-sky-400/15 to-transparent blur-3xl animate-pulse [animation-duration:8s]" />
        <div className="absolute -top-16 -right-20 h-[520px] w-[520px] rounded-full bg-gradient-to-bl from-indigo-600/25 via-blue-500/15 to-transparent blur-3xl" />
        <div className="absolute -bottom-10 right-16 h-80 w-80 rounded-full bg-gradient-to-tl from-blue-600/20 via-indigo-500/15 to-transparent blur-3xl" />
        <div className="absolute bottom-10 left-12 h-72 w-72 rounded-full bg-gradient-to-tr from-cyan-400/20 via-blue-500/10 to-transparent blur-2xl" />
      </div>

      {/* Header */}
      <header className="relative z-10 w-full border-b border-slate-200/80 bg-white/70 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#0B0F19]/70">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <a href="/" className="group flex items-center gap-3 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-blue-500/30 bg-blue-600/10 text-blue-600 shadow-sm shadow-blue-500/10 transition-all duration-300 group-hover:bg-blue-600 group-hover:text-white dark:bg-blue-500/15 dark:text-blue-400">
              <Plane className="h-5 w-5 -rotate-45 transition-transform duration-300 group-hover:scale-110" />
            </div>
            <div className="flex flex-col">
              <span className="flex items-center gap-1.5 text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                SkyTrust
                <span className="rounded bg-blue-100 px-1.5 py-0.5 text-xs font-semibold tracking-wider text-blue-700 dark:bg-blue-950/70 dark:text-blue-300">
                  AIRLINES
                </span>
              </span>
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Airline Reservation System</span>
            </div>
          </a>
          <button
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-slate-600" />}
          </button>
        </div>
      </header>

      {/* Glass card */}
      <main className="relative z-10 flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-10">
        <div className="w-full max-w-md">
          <div className="relative overflow-hidden rounded-2xl border border-white/60 bg-white/70 p-7 shadow-xl shadow-blue-900/5 backdrop-blur-xl dark:border-slate-700/60 dark:bg-slate-900/60 dark:shadow-black/30 sm:p-8">
            {/* Specular top-edge sheen */}
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/80 to-transparent dark:via-slate-400/30" />

            <div className="mb-6">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">{title}</h1>
              {subtitle && <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>}
            </div>
            {children}
          </div>

          {footer && <div className="mt-5 text-center text-sm text-slate-600 dark:text-slate-400">{footer}</div>}

          <p className="mt-6 flex items-center justify-center gap-1.5 text-xs text-slate-500 dark:text-slate-500">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
            Secured with encrypted sessions and verified email
          </p>
        </div>
      </main>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Form building blocks
// ---------------------------------------------------------------------------
export const inputClass =
  "h-11 w-full rounded-lg border border-slate-200 bg-white/80 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-colors focus:border-blue-500 focus:ring-3 focus:ring-blue-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950/50 dark:text-slate-100 dark:placeholder:text-slate-500";

export function Field({
  label,
  hint,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  const id = props.id || props.name;
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm font-medium text-slate-700 dark:text-slate-300">
        {label}
      </label>
      <input id={id} className={inputClass} {...props} />
      {hint && <p className="text-xs text-slate-500 dark:text-slate-400">{hint}</p>}
    </div>
  );
}

export function PasswordField({
  label,
  hint,
  aside,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string; aside?: ReactNode }) {
  const [visible, setVisible] = useState(false);
  const id = props.id || props.name;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label htmlFor={id} className="text-sm font-medium text-slate-700 dark:text-slate-300">
          {label}
        </label>
        {aside}
      </div>
      <div className="relative">
        <input id={id} type={visible ? "text" : "password"} className={`${inputClass} pr-11`} {...props} />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Hide password" : "Show password"}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {hint && <p className="text-xs text-slate-500 dark:text-slate-400">{hint}</p>}
    </div>
  );
}

export function SubmitButton({ loading, children }: { loading: boolean; children: ReactNode }) {
  return (
    <button
      type="submit"
      disabled={loading}
      className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white shadow-sm shadow-blue-500/20 transition-all hover:bg-blue-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

export function Notice({ kind, children }: { kind: "error" | "success"; children: ReactNode }) {
  if (!children) return null;
  const styles =
    kind === "error"
      ? "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300"
      : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300";
  const Icon = kind === "error" ? AlertCircle : CheckCircle2;
  return (
    <div role={kind === "error" ? "alert" : "status"} className={`flex items-start gap-2 rounded-lg border px-3.5 py-2.5 text-sm ${styles}`}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{children}</span>
    </div>
  );
}

export function Divider({ label = "or" }: { label?: string }) {
  return (
    <div className="flex items-center gap-3 text-xs uppercase tracking-wider text-slate-400 dark:text-slate-500">
      <span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
      {label}
      <span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
    </div>
  );
}

export function CodeField(props: InputHTMLAttributes<HTMLInputElement> & { label?: string }) {
  const { label = "6-digit code", ...rest } = props;
  return (
    <Field
      label={label}
      inputMode="numeric"
      autoComplete="one-time-code"
      pattern="[0-9]{6}"
      maxLength={6}
      placeholder="••••••"
      className={`${inputClass} text-center font-mono text-lg tracking-[0.5em]`}
      {...rest}
    />
  );
}

/** Official Google button; hidden when VITE_GOOGLE_CLIENT_ID isn't set. */
export function GoogleSignInButton({
  onSuccess,
  onError,
  text = "continue_with",
}: {
  onSuccess: (user: AuthUser) => void;
  onError: (message: string) => void;
  text?: "signin_with" | "signup_with" | "continue_with";
}) {
  const { isDark } = useIsDark();
  if (!GOOGLE_CLIENT_ID) return null;
  return (
    <div className="flex justify-center [&>div]:w-full">
      <GoogleLogin
        text={text}
        shape="rectangular"
        size="large"
        width="380"
        theme={isDark ? "filled_black" : "outline"}
        onSuccess={async (response) => {
          try {
            const data = await postJson<{ user: AuthUser }>("/api/auth/google", { credential: response.credential });
            onSuccess(data.user);
          } catch (e) {
            onError((e as Error).message);
          }
        }}
        onError={() => onError("Google sign-in was cancelled or failed. Please try again.")}
      />
    </div>
  );
}

export const linkClass = "font-medium text-blue-600 hover:text-blue-700 hover:underline dark:text-blue-400 dark:hover:text-blue-300";
