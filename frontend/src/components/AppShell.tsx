import { useEffect, useState, type MouseEvent, type ReactNode } from "react";
import {
  BarChart3,
  ClipboardList,
  ExternalLink,
  History,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Moon,
  PlaneTakeoff,
  Search,
  Sun,
  Ticket,
  UserRound,
  X,
  type LucideIcon,
} from "lucide-react";
import { BrandLockup } from "@/components/brand/Logo";
import { useIsDark } from "@/components/auth/AuthLayout";
import { useAuth, type AuthUser } from "@/lib/auth";

export type Portal = "passenger" | "admin";

interface NavItem {
  key: string;
  label: string;
  href: string;
  Icon: LucideIcon;
}

const NAV: Record<Portal, { section: string; items: NavItem[] }[]> = {
  passenger: [
    {
      section: "Travel",
      items: [
        { key: "overview", label: "Overview", href: "/dashboard", Icon: LayoutDashboard },
        { key: "trips", label: "My trips", href: "/trips", Icon: Ticket },
        { key: "book", label: "Book a flight", href: "/flights", Icon: Search },
      ],
    },
    {
      section: "Account",
      items: [{ key: "profile", label: "Profile & security", href: "/profile", Icon: UserRound }],
    },
  ],
  admin: [
    {
      section: "Operations",
      items: [
        { key: "overview", label: "Overview", href: "/admin", Icon: LayoutDashboard },
        { key: "flights", label: "Flight schedule", href: "/admin?view=flights", Icon: PlaneTakeoff },
        { key: "bookings", label: "Reservations", href: "/admin?view=bookings", Icon: ClipboardList },
      ],
    },
    {
      section: "Insights",
      items: [
        { key: "ranking", label: "Route ranking", href: "/admin?view=ranking", Icon: BarChart3 },
        { key: "audit", label: "Audit log", href: "/admin?view=audit", Icon: History },
      ],
    },
    {
      section: "Account",
      items: [{ key: "profile", label: "My account", href: "/profile", Icon: UserRound }],
    },
  ],
};

/**
 * Signed-in portal frame: a persistent sidebar (drawer on mobile) with the
 * portal's sections, the signed-in user and sign-out, plus a slim top bar
 * that names the current page.
 */
export function AppShell({
  portal,
  active,
  title,
  onNavigate,
  children,
}: {
  portal: Portal;
  active: string;
  title: string;
  /** Return true to handle a sidebar link in-page (no full reload). */
  onNavigate?: (href: string) => boolean;
  children: ReactNode;
}) {
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useIsDark();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const isAdmin = portal === "admin";

  useEffect(() => {
    document.title = `${title} · SkyTrust ${isAdmin ? "Admin" : "Airlines"}`;
  }, [title, isAdmin]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawerOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  const follow = (href: string) => (e: MouseEvent) => {
    setDrawerOpen(false);
    if (onNavigate?.(href)) e.preventDefault();
  };

  async function signOut() {
    await logout();
    window.location.assign(isAdmin ? "/admin/login" : "/");
  }

  const initials = `${user?.first_name?.[0] ?? ""}${user?.last_name?.[0] ?? ""}`.toUpperCase() || "?";

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between px-5 border-b border-slate-200/80 dark:border-slate-800/80">
        <BrandLockup
          href={isAdmin ? "/admin" : "/dashboard"}
          tag={isAdmin ? "Admin console" : "Passenger portal"}
          tagClassName={isAdmin ? "text-amber-600 dark:text-amber-400" : "text-slate-500 dark:text-slate-400"}
        />
        <button
          onClick={() => setDrawerOpen(false)}
          aria-label="Close menu"
          className="lg:hidden w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav aria-label={isAdmin ? "Admin console" : "Passenger portal"} className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
        {NAV[portal].map(({ section, items }) => (
          <div key={section}>
            <p className="px-3 mb-2 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-slate-400 dark:text-slate-500">{section}</p>
            <ul className="space-y-0.5">
              {items.map(({ key, label, href, Icon }) => {
                const current = key === active;
                return (
                  <li key={key}>
                    <a
                      href={href}
                      onClick={follow(href)}
                      aria-current={current ? "page" : undefined}
                      className={`group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                        current
                          ? "bg-blue-600 text-white shadow-sm shadow-blue-600/25"
                          : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white"
                      }`}
                    >
                      <Icon className={`w-4 h-4 shrink-0 ${current ? "text-white" : "text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400"}`} />
                      {label}
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-slate-200/80 dark:border-slate-800/80 p-3 space-y-2">
        <a
          href="/"
          className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white"
        >
          <ExternalLink className="w-4 h-4" /> SkyTrust website
        </a>
        <div className="flex items-center gap-3 rounded-xl bg-slate-100/80 dark:bg-slate-800/60 px-3 py-2.5">
          <span
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ${
              isAdmin ? "bg-gradient-to-br from-amber-500 to-orange-600" : "bg-gradient-to-br from-blue-500 to-indigo-600"
            }`}
            aria-hidden
          >
            {initials}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{user ? `${user.first_name} ${user.last_name}` : ""}</p>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">{user?.email}</p>
          </div>
          <button
            onClick={signOut}
            aria-label="Sign out"
            title="Sign out"
            className="w-8 h-8 shrink-0 rounded-lg flex items-center justify-center text-slate-500 hover:text-red-600 hover:bg-red-500/10 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B0F19] text-slate-900 dark:text-slate-100 font-sans transition-colors duration-200">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-blue-600 focus:px-4 focus:py-2 focus:text-white">
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside className="hidden lg:block fixed inset-y-0 left-0 z-30 w-64 border-r border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-slate-950">
        {sidebar}
      </aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Navigation">
          <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-sm" onClick={() => setDrawerOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85%] bg-white dark:bg-slate-950 shadow-2xl">{sidebar}</aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 h-16 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-[#0B0F19]/80 backdrop-blur-md">
          <div className="flex h-full items-center gap-3 px-4 sm:px-6 lg:px-8">
            <button
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
              className="lg:hidden w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {isAdmin ? "Admin console" : "Passenger portal"}
              </p>
              <h1 className="truncate text-base font-semibold leading-tight">{title}</h1>
            </div>
            {isAdmin && (
              <span className="hidden sm:inline-flex items-center rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                Staff access
              </span>
            )}
            <button
              onClick={toggleTheme}
              aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
              className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main id="main" className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}

/** Page heading used at the top of each portal screen. */
export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-6">
      <div>
        {eyebrow && <p className="text-xs font-semibold uppercase tracking-[0.14em] text-blue-600 dark:text-blue-400 mb-1">{eyebrow}</p>}
        <h2 className="text-2xl md:text-[1.75rem] font-bold tracking-tight">{title}</h2>
        {description && <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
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
    <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] dark:bg-[#0B0F19]" role="status" aria-label="Loading">
      <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
    </div>
  );
}

/**
 * Guards a portal page and returns the user once allowed in.
 * - signed out → the matching sign-in page
 * - "admin" pages reject passengers; "passenger" pages send staff to the admin console
 */
export function useRequireUser(options: { role?: "passenger" | "admin" | "any" } = {}): AuthUser | null {
  const { user, loading } = useAuth();
  const role = options.role ?? "passenger";
  const allowed = !!user && (role === "any" || (role === "admin" ? !!user.is_admin : !user.is_admin));

  useEffect(() => {
    if (loading) return;
    const here = encodeURIComponent(window.location.pathname + window.location.search);
    if (!user) {
      window.location.assign(role === "admin" ? `/admin/login?redirect=${here}` : `/login?redirect=${here}`);
    } else if (role === "admin" && !user.is_admin) {
      window.location.assign("/dashboard");
    } else if (role === "passenger" && user.is_admin) {
      window.location.assign("/admin");
    }
  }, [loading, user, role]);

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
