import { LogoMark } from "@/components/brand/Logo";
import { useAuth } from "@/lib/auth";

/** Footer shared by the public pages (landing, search, seat selection, boarding pass). */
export default function SiteFooter({ onBaggage, className = "" }: { onBaggage?: () => void; className?: string }) {
  const { user } = useAuth();
  const link = "hover:text-blue-600 dark:hover:text-blue-400 transition-colors";

  return (
    <footer className={`border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-500 dark:text-slate-400 text-xs py-10 transition-colors ${className}`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-3">
          <LogoMark className="h-7 w-7" />
          <span>© {new Date().getFullYear()} SkyTrust Airlines. All rights reserved.</span>
        </div>

        <nav aria-label="Footer" className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 font-medium">
          <a href="/flights" className={link}>Search flights</a>
          {onBaggage && (
            <button type="button" onClick={onBaggage} className={`${link} cursor-pointer`}>
              Baggage policy
            </button>
          )}
          {user ? (
            <a href={user.is_admin ? "/admin" : "/dashboard"} className={link}>
              {user.is_admin ? "Admin console" : "My dashboard"}
            </a>
          ) : (
            <>
              <a href="/login" className={link}>Passenger sign in</a>
              <a href="/admin/login" className={link}>Staff sign in</a>
            </>
          )}
        </nav>
      </div>
    </footer>
  );
}
