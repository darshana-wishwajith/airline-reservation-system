import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Armchair,
  ArrowRight,
  CalendarClock,
  Loader2,
  Plane,
  Search,
  Ticket,
  Wallet,
  X,
} from "lucide-react";
import { AppShell, FullPageSpinner, GlassCard, formatDateTime, money, useRequireUser } from "@/components/AppShell";
import { Notice } from "@/components/auth/AuthLayout";
import { apiFetch, postJson } from "@/lib/auth";

/** One row of GET /api/my-bookings: the passenger's seats on one flight with one status. */
interface Itinerary {
  flight_id: number;
  status: "CONFIRMED" | "CANCELLED";
  origin_code: string;
  origin_city: string;
  destination_code: string;
  destination_city: string;
  departure_time: string;
  arrival_time: string;
  base_fare: number | string;
  departed: boolean;
  booking_ids: number[];
  seats: string[];
  seat_count: number;
  total_fare: number;
}

export default function DashboardPage() {
  const user = useRequireUser();
  const [items, setItems] = useState<Itinerary[] | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [cancelling, setCancelling] = useState<Itinerary | null>(null);

  const load = useCallback(async () => {
    setError("");
    try {
      const res = await apiFetch("/api/my-bookings");
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "We couldn't load your bookings.");
      setItems(data.data ?? []);
    } catch (err) {
      setError((err as Error).message || "We couldn't reach the server.");
      setItems([]);
    }
  }, []);

  useEffect(() => {
    if (user) load();
  }, [user, load]);

  const groups = useMemo(() => {
    const list = items ?? [];
    return {
      upcoming: list
        .filter((i) => i.status === "CONFIRMED" && !i.departed)
        .sort((a, b) => new Date(a.departure_time).getTime() - new Date(b.departure_time).getTime()),
      past: list.filter((i) => i.status === "CONFIRMED" && i.departed),
      cancelled: list.filter((i) => i.status === "CANCELLED"),
    };
  }, [items]);

  if (!user) return <FullPageSpinner />;

  const activeSeats = groups.upcoming.reduce((n, i) => n + i.seat_count, 0);
  const activeValue = groups.upcoming.reduce((n, i) => n + i.total_fare, 0);

  return (
    <AppShell subtitle="Passenger Dashboard" active="dashboard">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-8">
        <div>
          <p className="text-xs font-mono uppercase tracking-wider text-blue-600 dark:text-blue-400 mb-1">Itinerary Hub</p>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Welcome back, {user.first_name}</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">Your confirmed flights, boarding passes and cancellations.</p>
        </div>
        <a
          href="/flights"
          className="inline-flex items-center gap-2 self-start rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-blue-500/25 hover:bg-blue-700"
        >
          <Search className="h-4 w-4" /> Book a new flight
        </a>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <Metric Icon={Plane} label="Upcoming trips" value={String(groups.upcoming.length)} />
        <Metric Icon={Armchair} label="Reserved seats" value={String(activeSeats)} />
        <Metric Icon={Wallet} label="Active booking value" value={money(activeValue)} />
      </div>

      <div className="space-y-3 mb-6">
        <Notice kind="error">{error}</Notice>
        <Notice kind="success">{notice}</Notice>
      </div>

      {items === null ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
        </div>
      ) : (
        <div className="space-y-10">
          <Section title="Upcoming flights" empty="You have no upcoming flights. Explore the schedule to reserve your next trip.">
            {groups.upcoming.map((i) => (
              <ItineraryCard key={`${i.flight_id}-${i.status}`} item={i} onCancel={() => setCancelling(i)} />
            ))}
          </Section>
          {groups.past.length > 0 && (
            <Section title="Past flights">
              {groups.past.map((i) => (
                <ItineraryCard key={`${i.flight_id}-${i.status}`} item={i} />
              ))}
            </Section>
          )}
          {groups.cancelled.length > 0 && (
            <Section title="Cancelled seats">
              {groups.cancelled.map((i) => (
                <ItineraryCard key={`${i.flight_id}-${i.status}`} item={i} />
              ))}
            </Section>
          )}
        </div>
      )}

      {cancelling && (
        <CancelDialog
          item={cancelling}
          onClose={() => setCancelling(null)}
          onDone={async (message) => {
            setCancelling(null);
            setNotice(message);
            await load();
          }}
        />
      )}
    </AppShell>
  );
}

function Metric({ Icon, label, value }: { Icon: typeof Plane; label: string; value: string }) {
  return (
    <GlassCard className="p-5 flex items-center gap-4">
      <div className="w-11 h-11 rounded-xl bg-blue-600/10 dark:bg-blue-500/15 border border-blue-500/20 flex items-center justify-center text-blue-600 dark:text-blue-400">
        <Icon className="w-5 h-5" />
      </div>
      <div>
        <p className="text-xs font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">{label}</p>
        <p className="text-xl font-bold font-mono">{value}</p>
      </div>
    </GlassCard>
  );
}

function Section({ title, empty, children }: { title: string; empty?: string; children: React.ReactNode[] }) {
  return (
    <section>
      <h2 className="text-lg font-semibold mb-4">{title}</h2>
      {children.length === 0 ? (
        <GlassCard className="p-10 text-center">
          <Ticket className="mx-auto mb-3 h-8 w-8 text-blue-600 dark:text-blue-400" />
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-5">{empty}</p>
          <a href="/flights" className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">
            Explore available flights <ArrowRight className="h-4 w-4" />
          </a>
        </GlassCard>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">{children}</div>
      )}
    </section>
  );
}

function ItineraryCard({ item, onCancel }: { item: Itinerary; onCancel?: () => void }) {
  const cancelled = item.status === "CANCELLED";
  const badge = cancelled
    ? "bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-300/50 dark:border-slate-700"
    : item.departed
      ? "bg-slate-500/10 text-slate-600 dark:text-slate-300 border-slate-500/20"
      : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20";
  const label = cancelled ? "CANCELLED" : item.departed ? "DEPARTED" : "CONFIRMED";

  return (
    <GlassCard className={`p-5 ${cancelled ? "opacity-75" : ""}`}>
      <div className="flex items-center justify-between mb-4">
        <span className="font-mono text-xs tracking-wider text-slate-500 dark:text-slate-400">FLIGHT #ST-{item.flight_id}</span>
        <span className={`font-mono text-[11px] font-semibold tracking-wider px-2 py-0.5 rounded-full border ${badge}`}>● {label}</span>
      </div>

      <div className="flex items-center justify-between gap-3 mb-4">
        <div>
          <p className="font-mono text-2xl font-bold tracking-wide">{item.origin_code}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">{item.origin_city}</p>
        </div>
        <div className="flex-1 flex items-center gap-2 text-slate-300 dark:text-slate-700">
          <div className="h-px flex-1 bg-current" />
          <Plane className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          <div className="h-px flex-1 bg-current" />
        </div>
        <div className="text-right">
          <p className="font-mono text-2xl font-bold tracking-wide">{item.destination_code}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">{item.destination_city}</p>
        </div>
      </div>

      <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 mb-3">
        <CalendarClock className="w-3.5 h-3.5" />
        <span className="font-mono">{formatDateTime(item.departure_time)} UTC</span>
      </div>

      <div className="flex flex-wrap gap-1.5 mb-4">
        {item.seats.map((s) => (
          <span key={s} className="font-mono text-xs font-semibold px-2 py-1 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            {s}
          </span>
        ))}
      </div>

      <div className="flex items-center justify-between pt-4 border-t border-slate-200/80 dark:border-slate-800">
        <span className="font-mono text-sm font-semibold">
          {item.seat_count} × {money(item.base_fare)} = {money(item.total_fare)}
        </span>
        {!cancelled && (
          <div className="flex gap-2">
            {onCancel && (
              <button
                onClick={onCancel}
                className="rounded-lg px-3 py-1.5 text-xs font-semibold text-red-600 dark:text-red-400 border border-red-500/30 hover:bg-red-500/10 cursor-pointer"
              >
                Cancel seat(s)
              </button>
            )}
            <a
              href={`/ticket/${item.flight_id}`}
              className="rounded-lg px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700"
            >
              View ticket
            </a>
          </div>
        )}
      </div>
    </GlassCard>
  );
}

/** Multi-seat cancellation: runs the CancelBooking stored procedure for each selected seat. */
function CancelDialog({
  item,
  onClose,
  onDone,
}: {
  item: Itinerary;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const seats = item.seats.map((seat, i) => ({ seat, id: item.booking_ids[i] }));
  const [selected, setSelected] = useState<number[]>(seats.map((s) => s.id));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const toggle = (id: number) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  async function submit() {
    setBusy(true);
    setError("");
    try {
      const data = await postJson<{ message: string }>("/api/cancel-booking", { booking_ids: selected });
      onDone(data.message || "Seats released.");
    } catch (err) {
      const e = err as Error & { data?: { message?: string } };
      setError(e.data?.message || e.message);
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40 dark:bg-black/60 backdrop-blur-md" role="dialog" aria-modal="true">
      <div className="w-full max-w-md rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white/90 dark:bg-slate-900/90 backdrop-blur-2xl shadow-2xl p-6">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-red-500 mt-0.5" />
            <div>
              <h2 className="text-lg font-semibold text-red-600 dark:text-red-400">Confirm seat cancellation</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                FLIGHT #ST-{item.flight_id} • {item.origin_code} → {item.destination_code}
              </p>
            </div>
          </div>
          <button onClick={onClose} disabled={busy} aria-label="Close" className="text-slate-400 hover:text-slate-600 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-2 mb-4">
          {seats.map(({ seat, id }) => (
            <label key={id} className="flex items-center gap-3 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60">
              <input type="checkbox" checked={selected.includes(id)} onChange={() => toggle(id)} disabled={busy} className="h-4 w-4 accent-red-600" />
              <span className="font-mono text-sm font-semibold">Seat {seat}</span>
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400 ml-auto">Ref #{id}</span>
            </label>
          ))}
        </div>

        <p className="text-xs text-slate-600 dark:text-slate-400 rounded-lg bg-amber-500/10 border border-amber-500/20 p-3 mb-4">
          This runs the <span className="font-mono">CancelBooking</span> stored procedure in one atomic transaction. Released seats return to the schedule immediately and cannot be restored.
        </p>

        {error && <div className="mb-4"><Notice kind="error">{error}</Notice></div>}

        <div className="flex justify-end gap-2">
          <button onClick={onClose} disabled={busy} className="rounded-lg px-4 py-2 text-sm font-semibold border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
            Keep my seats
          </button>
          <button
            onClick={submit}
            disabled={busy || selected.length === 0}
            className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            {busy ? "Cancelling…" : `Release ${selected.length} seat${selected.length === 1 ? "" : "s"}`}
          </button>
        </div>
      </div>
    </div>
  );
}
