import { LayoutDashboard, LogOut, ShieldCheck } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useSignOut } from "@/components/SignOutDialog";

/** Public-site header control: "Sign in" when signed out, a portal link + sign out when signed in. */
export default function AuthMenu() {
  const { user, loading } = useAuth();
  const signOut = useSignOut("/");

  if (loading) return <span className="inline-block h-9 w-20" aria-hidden />;

  if (!user) {
    const here = window.location.pathname + window.location.search;
    const href = here === "/" ? "/login" : `/login?redirect=${encodeURIComponent(here)}`;
    return (
      <a
        href={href}
        className="inline-flex text-sm font-medium px-3 py-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors"
      >
        Sign in
      </a>
    );
  }

  const admin = !!user.is_admin;
  const initials = `${user.first_name?.[0] ?? ""}${user.last_name?.[0] ?? ""}`.toUpperCase();

  return (
    <div className="flex items-center gap-1.5">
      <a
        href={admin ? "/admin" : "/dashboard"}
        title={`${user.first_name} ${user.last_name} · ${user.email}`}
        className="flex items-center gap-2 rounded-xl border border-slate-200/80 dark:border-slate-700/70 bg-white/70 dark:bg-slate-800/70 py-1 pl-1 pr-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500/50 transition-colors"
      >
        <span
          className={`flex h-7 w-7 items-center justify-center rounded-lg text-[11px] font-bold text-white ${
            admin ? "bg-gradient-to-br from-amber-500 to-orange-600" : "bg-gradient-to-br from-blue-500 to-indigo-600"
          }`}
          aria-hidden
        >
          {initials}
        </span>
        {admin ? <ShieldCheck className="h-3.5 w-3.5 text-amber-600 sm:hidden" /> : <LayoutDashboard className="h-3.5 w-3.5 text-blue-600 sm:hidden" />}
        <span className="hidden sm:inline">{admin ? "Admin console" : "My dashboard"}</span>
      </a>
      {signOut.dialog}
      <button
        type="button"
        onClick={signOut.ask}
        aria-label="Sign out"
        title="Sign out"
        className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 cursor-pointer"
      >
        <LogOut className="w-4 h-4" />
      </button>
    </div>
  );
}
