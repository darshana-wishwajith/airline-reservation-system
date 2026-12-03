import { LogOut, ShieldCheck, Ticket, UserRound } from "lucide-react";
import { useAuth } from "@/lib/auth";

/** Header control: "Sign In" when signed out, the passenger's name + Sign out when signed in. */
export default function AuthMenu() {
  const { user, loading, logout } = useAuth();

  if (loading) return <span className="hidden h-9 w-20 sm:inline-block" aria-hidden />;

  if (!user) {
    const here = window.location.pathname + window.location.search;
    const href = here === "/" ? "/login" : `/login?redirect=${encodeURIComponent(here)}`;
    return (
      <a
        href={href}
        className="hidden sm:inline-flex text-sm font-medium px-3.5 py-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors"
      >
        Sign In
      </a>
    );
  }

  return (
    <div className="hidden sm:flex items-center gap-1.5">
      {user.is_admin && (
        <a
          href="/admin"
          title="Admin portal"
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-500/10 transition-colors"
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          Admin
        </a>
      )}
      <a
        href="/dashboard"
        title="My trips"
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors"
      >
        <Ticket className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
        My Trips
      </a>
      <a
        href="/profile"
        className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100/80 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70 text-xs text-slate-700 dark:text-slate-300 font-medium hover:border-blue-500/50 transition-colors"
        title={`${user.email} · Edit profile`}
      >
        <UserRound className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
        {user.first_name} {user.last_name}
      </a>
      <button
        type="button"
        onClick={async () => {
          await logout();
          window.location.assign("/");
        }}
        aria-label="Sign out"
        title="Sign out"
        className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 cursor-pointer"
      >
        <LogOut className="w-4 h-4" />
      </button>
    </div>
  );
}
