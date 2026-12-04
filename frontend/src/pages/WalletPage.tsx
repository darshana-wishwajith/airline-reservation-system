import { useCallback, useEffect, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Loader2, Search, ShieldCheck, Wallet } from "lucide-react";
import { AppShell, FullPageSpinner, GlassCard, PageHeader, formatDateTime, money, useRequireUser } from "@/components/AppShell";
import { Notice } from "@/components/auth/AuthLayout";
import { apiFetch } from "@/lib/auth";
import { useDocumentTitle } from "@/lib/navigation";

interface WalletTransaction {
  id: number;
  type: "REFUND" | "PAYMENT";
  amount: number;
  description: string;
  created_at: string;
  booking_id: number | null;
  flight_id: number | null;
  seat_no: string | null;
  origin_code: string | null;
  destination_code: string | null;
}

interface RefundTier {
  min_hours_before: number;
  refund_percent: number;
  label: string;
}

/** Passenger wallet: refund credit balance, how refunds are worked out, and every credit/debit. */
export default function WalletPage() {
  const user = useRequireUser({ role: "passenger" });
  useDocumentTitle("Wallet · SkyTrust");
  const [balance, setBalance] = useState<number | null>(null);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [policy, setPolicy] = useState<RefundTier[]>([]);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const [walletRes, policyRes] = await Promise.all([apiFetch("/api/wallet"), fetch("/api/refund-policy")]);
      const wallet = await walletRes.json().catch(() => ({}));
      if (!walletRes.ok) throw new Error(wallet.error || "We couldn't load your wallet.");
      setBalance(wallet.balance ?? 0);
      setTransactions(wallet.transactions ?? []);
      if (policyRes.ok) setPolicy(await policyRes.json());
    } catch (err) {
      setError((err as Error).message || "We couldn't reach the server.");
      setBalance(0);
    }
  }, []);

  useEffect(() => {
    if (user) load();
  }, [user, load]);

  if (!user) return <FullPageSpinner />;

  const refundedTotal = transactions.filter((t) => t.type === "REFUND").reduce((n, t) => n + t.amount, 0);
  const spentTotal = -transactions.filter((t) => t.type === "PAYMENT").reduce((n, t) => n + t.amount, 0);

  return (
    <AppShell portal="passenger" active="wallet" title="Wallet">
      <PageHeader
        title="SkyTrust Wallet"
        description="Refunds from cancelled seats are kept here and taken off the price of your next booking."
        actions={
          <a
            href="/flights"
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-blue-500/25 hover:bg-blue-700"
          >
            <Search className="h-4 w-4" /> Book a flight
          </a>
        }
      />

      {error && (
        <div className="mb-6">
          <Notice kind="error">{error}</Notice>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <GlassCard className="p-6 overflow-hidden relative">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-blue-600 dark:text-blue-400">Available balance</p>
                {balance === null ? (
                  <Loader2 className="mt-3 h-6 w-6 animate-spin text-blue-600" aria-label="Loading balance" />
                ) : (
                  <p className="mt-1 text-4xl font-bold font-mono tracking-tight">{money(balance)}</p>
                )}
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                  Choose <span className="font-semibold">Use wallet balance</span> at checkout to spend it.
                </p>
              </div>
              <div className="rounded-2xl bg-blue-600/10 p-3">
                <Wallet className="h-7 w-7 text-blue-600 dark:text-blue-400" />
              </div>
            </div>
            <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-slate-200/80 dark:border-slate-800 pt-4">
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Refunded to date</dt>
                <dd className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">{money(refundedTotal)}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Spent on bookings</dt>
                <dd className="font-mono font-semibold">{money(spentTotal)}</dd>
              </div>
            </dl>
          </GlassCard>

          <section aria-labelledby="wallet-history">
            <h3 id="wallet-history" className="text-sm font-semibold text-slate-500 dark:text-slate-400 mb-3">
              Transaction history
            </h3>
            <GlassCard className="divide-y divide-slate-200/80 dark:divide-slate-800">
              {balance === null ? (
                <div className="flex justify-center py-10" role="status" aria-label="Loading history">
                  <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
                </div>
              ) : transactions.length === 0 ? (
                <p className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                  No wallet activity yet. When you cancel a seat, the refund appears here.
                </p>
              ) : (
                transactions.map((t) => {
                  const credit = t.type === "REFUND";
                  return (
                    <div key={t.id} className="flex items-center gap-4 p-4">
                      <div
                        className={`rounded-full p-2 ${credit ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" : "bg-slate-500/10 text-slate-600 dark:text-slate-300"}`}
                        aria-hidden="true"
                      >
                        {credit ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium truncate">{t.description}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-mono">{formatDateTime(t.created_at)} UTC</span>
                          {t.origin_code && t.destination_code && (
                            <>
                              {" · "}
                              {t.origin_code} → {t.destination_code}
                            </>
                          )}
                        </p>
                      </div>
                      <span
                        className={`font-mono text-sm font-semibold whitespace-nowrap ${credit ? "text-emerald-700 dark:text-emerald-400" : ""}`}
                      >
                        {credit ? "+" : "−"}
                        {money(Math.abs(t.amount))}
                      </span>
                    </div>
                  );
                })
              )}
            </GlassCard>
          </section>
        </div>

        <aside aria-labelledby="refund-policy">
          <GlassCard className="p-5">
            <div className="flex items-center gap-2 mb-3">
              <ShieldCheck className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              <h3 id="refund-policy" className="font-semibold">Refund policy</h3>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
              Cancel any seat before departure from <a href="/trips" className="underline underline-offset-2">My trips</a>. The refund is a share of
              what you paid for that seat, including cabin, service and baggage charges.
            </p>
            <table className="w-full text-sm">
              <caption className="sr-only">Refund by notice given before departure</caption>
              <thead>
                <tr className="text-left text-xs text-slate-500 dark:text-slate-400">
                  <th scope="col" className="pb-2 font-medium">When you cancel</th>
                  <th scope="col" className="pb-2 font-medium text-right">Refund</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
                {policy.map((t) => (
                  <tr key={t.min_hours_before}>
                    <td className="py-2 pr-2">{t.label}</td>
                    <td className="py-2 text-right font-mono font-semibold">{t.refund_percent}%</td>
                  </tr>
                ))}
                <tr>
                  <td className="py-2 pr-2">Flight cancelled by SkyTrust</td>
                  <td className="py-2 text-right font-mono font-semibold">100%</td>
                </tr>
                <tr>
                  <td className="py-2 pr-2">After departure</td>
                  <td className="py-2 text-right font-mono font-semibold">0%</td>
                </tr>
              </tbody>
            </table>
            <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
              Refunds go straight to this wallet, so they're ready to use right away.
            </p>
          </GlassCard>
        </aside>
      </div>
    </AppShell>
  );
}
