import { useEffect, type ReactNode } from "react";
import { Loader2, Moon, Plane, Search, Sun } from "lucide-react";
import AuthMenu from "@/components/auth/AuthMenu";
import { useIsDark } from "@/components/auth/AuthLayout";
import { useAuth, type AuthUser } from "@/lib/auth";

/** Shared SkyTrust page frame: sticky glass header + content column. */
export function AppShell({
  subtitle,
  active,
  children,
}: {
  subtitle: string;
  active?: "flights" | "dashboard" | "profile" | "admin";
  children: ReactNode;
}) {
  const { isDark, toggleTheme } = useIsDark();

  // My Trips / Profile / Admin links live in <AuthMenu />, shared with every page
  const links = [{ key: "flights", href: "/flights", label: "Search Flights", Icon: Search }];

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B0F19] text-slate-900 dark:text-slate-100 font-sans transition-colors duration-200">
      <header className="sticky top-0 z-40 w-full backdrop-blur-md bg-white/80 dark:bg-[#0B0F19]/80 border-b border-slate-200/80 dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <a href="/" className="flex items-center gap-3 group rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
            <div className="w-10 h-10 rounded-xl bg-blue-600/10 dark:bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-600 dark:text-blue-400 group-hover:bg-blue-600 group-hover:text-white transition-all">
              <Plane className="w-5 h-5 -rotate-45" />
            </div>
            <div className="flex flex-col">
              <span className="font-bold text-lg tracking-tight flex items-center gap-1.5 text-slate-900 dark:text-white">
                SkyTrust
                <span className="text-xs font-semibold px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 tracking-wider">
                  AIRLINES
                </span>
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">{subtitle}</span>
            </div>
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            {links.map(({ key, href, label, Icon }) => (
              <a
                key={key}
                href={href}
                className={`flex items-center gap-1.5 transition-colors ${
                  active === key
                    ? "text-blue-600 dark:text-blue-400 font-semibold"
                    : "hover:text-blue-600 dark:hover:text-blue-400"
                }`}
              >
                <Icon className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>{label}</span>
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            <button
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
            </button>
            <AuthMenu />
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">{children}</main>
    </div>
  );
}

/** Frosted glass card used by the dashboard, profile and admin pages. */
export function GlassCard({ className = "", children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={`rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-slate-900/70 backdrop-blur-xl shadow-sm ${className}`}
    >
      {children}
    </div>
  );
}

export function FullPageSpinner() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] dark:bg-[#0B0F19]">
      <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
    </div>
  );
}

/**
 * Redirects to /login when signed out (and to / when `admin` is required but
 * the user is not an administrator). Returns the user once it is allowed in.
 */
export function useRequireUser(options: { admin?: boolean } = {}): AuthUser | null {
  const { user, loading } = useAuth();
  const allowed = !!user && (!options.admin || user.is_admin);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      window.location.assign(`/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`);
    } else if (options.admin && !user.is_admin) {
      window.location.assign("/");
    }
  }, [loading, user, options.admin]);

  return loading || !allowed ? null : user;
}

export function formatDateTime(value?: string | null) {
  if (!value) return "—";
  const d = new Date(value);
  if (isNaN(d.getTime())) return value;
  return d.toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "UTC",
  });
}

export function money(value: number | string | null | undefined) {
  return `$${Number(value ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
