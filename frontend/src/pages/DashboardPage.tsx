import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Armchair,
  CalendarClock,
  CircleAlert,
  Loader2,
  Plane,
  PlaneLanding,
  Search,
  Ticket,
  UserRound,
  Wallet,
  X,
} from "lucide-react";
import { AppShell, FullPageSpinner, GlassCard, PageHeader, formatDateTime, money, useRequireUser } from "@/components/AppShell";
import { Notice } from "@/components/auth/AuthLayout";
import { apiFetch, postJson, useAuth } from "@/lib/auth";
import { useGo } from "@/lib/navigation";
import { useRouterState } from "@tanstack/react-router";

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
  /** Price of each seat, same order as `seats` */
  seat_prices: number[];
  /** Amount credited to the wallet for these seats (cancelled groups) */
  refunded: number;
  /** Percent a cancellation made now would refund (Refund_Policy) */
  refund_percent: number;
}

interface RefundTier {
  min_hours_before: number;
  refund_percent: number;
  label: string;
}

type TripFilter = "upcoming" | "past" | "cancelled";

const primaryButton =
  "inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-blue-500/25 hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

function daysUntil(value: string) {
  const ms = new Date(value).getTime() - Date.now();
  return Math.max(0, Math.ceil(ms / 86_400_000));
}

/** Passenger portal: "overview" (/dashboard) or "trips" (/trips). */
export default function DashboardPage({ view = "overview" }: { view?: "overview" | "trips" }) {
  const user = useRequireUser({ role: "passenger" });
  const [items, setItems] = useState<Itinerary[] | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [cancelling, setCancelling] = useState<Itinerary | null>(null);
  const { reload: reloadUser } = useAuth();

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

  const dialog = cancelling && (
    <CancelDialog
      item={cancelling}
      onClose={() => setCancelling(null)}
      onDone={async (message) => {
        setCancelling(null);
        setNotice(message);
        await Promise.all([load(), reloadUser()]);
      }}
    />
  );

  const messages = (error || notice) && (
    <div className="space-y-3 mb-6">
      <Notice kind="error">{error}</Notice>
      <Notice kind="success">{notice}</Notice>
    </div>
  );

  if (view === "trips") {
    return (
      <AppShell portal="passenger" active="trips" title="My trips">
        <TripsView groups={groups} loading={items === null} messages={messages} onCancel={setCancelling} />
        {dialog}
      </AppShell>
    );
  }

  const next = groups.upcoming[0];
  const activeSeats = groups.upcoming.reduce((n, i) => n + i.seat_count, 0);

  return (
    <AppShell portal="passenger" active="overview" title="Overview">
      <PageHeader
        eyebrow={greeting()}
        title={`Welcome back, ${user.first_name}`}
        description="Here's a summary of your upcoming travel with SkyTrust."
        actions={
          <a href="/flights" className={primaryButton}>
            <Search className="h-4 w-4" /> Book a flight
          </a>
        }
      />

      {!user.profile_complete && (
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4">
          <CircleAlert className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
          <p className="flex-1 text-sm text-amber-800 dark:text-amber-200">
            Add your passport and mobile number before booking. They're printed on your boarding pass.
          </p>
          <a href="/complete-profile?redirect=/dashboard" className="text-sm font-semibold text-amber-800 dark:text-amber-200 underline underline-offset-4">
            Complete profile
          </a>
        </div>
      )}

      {messages}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <Metric Icon={Plane} label="Upcoming trips" value={String(groups.upcoming.length)} />
        <Metric Icon={Armchair} label="Reserved seats" value={String(activeSeats)} />
        <a href="/wallet" className="rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
          <Metric Icon={Wallet} label="Wallet balance" value={money(user.wallet_balance ?? 0)} />
        </a>
        <Metric Icon={PlaneLanding} label="Flights taken" value={String(groups.past.length)} />
      </div>

      {items === null ? (
        <div className="flex justify-center py-16" role="status" aria-label="Loading bookings">
          <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <section aria-labelledby="next-trip">
              <h3 id="next-trip" className="text-sm font-semibold text-slate-500 dark:text-slate-400 mb-3">Next departure</h3>
              {next ? <NextTripCard item={next} /> : <EmptyState message="You have no upcoming flights. Find a route and reserve your seat in a few steps." />}
            </section>

            {groups.upcoming.length > 1 && (
              <section aria-labelledby="later-trips">
                <div className="flex items-center justify-between mb-3">
                  <h3 id="later-trips" className="text-sm font-semibold text-slate-500 dark:text-slate-400">Later this season</h3>
                  <a href="/trips" className="text-sm font-semibold text-blue-600 dark:text-blue-400 hover:underline">View all trips</a>
                </div>
                <GlassCard className="divide-y divide-slate-200/80 dark:divide-slate-800">
                  {groups.upcoming.slice(1, 4).map((i) => (
                    <a key={i.flight_id} href={`/ticket/${i.flight_id}`} className="flex items-center gap-4 px-5 py-3.5 hover:bg-blue-500/5">
                      <span className="font-mono text-sm font-bold w-28">{i.origin_code} → {i.destination_code}</span>
                      <span className="flex-1 font-mono text-xs text-slate-500 dark:text-slate-400">{formatDateTime(i.departure_time)} UTC</span>
                      <span className="text-xs text-slate-500">{i.seat_count} seat{i.seat_count === 1 ? "" : "s"}</span>
                      <ArrowRight className="h-4 w-4 text-slate-400" />
                    </a>
                  ))}
                </GlassCard>
              </section>
            )}
          </div>

          <aside className="space-y-4" aria-label="Quick actions">
            <h3 className="text-sm font-semibold text-slate-500 dark:text-slate-400">Quick actions</h3>
            <QuickAction href="/flights" Icon={Search} title="Search flights" text="Browse the live schedule and pick seats." />
            <QuickAction href="/trips" Icon={Ticket} title="Manage trips" text="Boarding passes and cancellations." />
            <QuickAction href="/profile" Icon={UserRound} title="Profile & security" text="Personal details and password." />
          </aside>
        </div>
      )}
      {dialog}
    </AppShell>
  );
}

function TripsView({
  groups,
  loading,
  messages,
  onCancel,
}: {
  groups: Record<TripFilter, Itinerary[]>;
  loading: boolean;
  messages: ReactNode;
  onCancel: (i: Itinerary) => void;
}) {
  // The open tab lives in ?tab= so it survives back/forward and sharing a link
  const search = useRouterState({ select: (s) => s.location.searchStr });
  const go = useGo();
  const requested = new URLSearchParams(search).get("tab") as TripFilter | null;
  const filter: TripFilter = requested && ["upcoming", "past", "cancelled"].includes(requested) ? requested : "upcoming";

  function choose(f: TripFilter) {
    go(f === "upcoming" ? "/trips" : `/trips?tab=${f}`, { replace: true });
  }

  const tabs: { key: TripFilter; label: string }[] = [
    { key: "upcoming", label: "Upcoming" },
    { key: "past", label: "Past" },
    { key: "cancelled", label: "Cancelled" },
  ];
  const list = groups[filter];
  const empty = {
    upcoming: "You have no upcoming flights. Find a route and reserve your seat in a few steps.",
    past: "Flights you've taken will appear here after departure.",
    cancelled: "You haven't cancelled any seats.",
  }[filter];

  return (
    <>
      <PageHeader
        eyebrow="Itinerary"
        title="My trips"
        description="Boarding passes, seat details and cancellations for every booking."
        actions={
          <a href="/flights" className={primaryButton}>
            <Search className="h-4 w-4" /> Book a flight
          </a>
        }
      />
      {messages}
      <div role="tablist" aria-label="Trip status" className="mb-6 inline-flex rounded-xl border border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/60 p-1">
        {tabs.map(({ key, label }) => (
          <button
            key={key}
            role="tab"
            aria-selected={filter === key}
            onClick={() => choose(key)}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
              filter === key ? "bg-blue-600 text-white shadow-sm" : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            {label}
            <span className={`rounded-full px-1.5 text-[11px] font-mono ${filter === key ? "bg-white/20" : "bg-slate-200 dark:bg-slate-800"}`}>
              {loading ? "–" : groups[key].length}
            </span>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-16" role="status" aria-label="Loading bookings">
          <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
        </div>
      ) : list.length === 0 ? (
        <EmptyState message={empty} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {list.map((i) => (
            <ItineraryCard key={`${i.flight_id}-${i.status}`} item={i} onCancel={filter === "upcoming" ? () => onCancel(i) : undefined} />
          ))}
        </div>
      )}
    </>
  );
}

function NextTripCard({ item }: { item: Itinerary }) {
  const days = daysUntil(item.departure_time);
  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-800 p-6 text-white shadow-lg shadow-blue-900/20">
      <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
      <div className="relative flex items-center justify-between mb-6">
        <span className="font-mono text-xs tracking-wider text-blue-100">FLIGHT #ST-{item.flight_id}</span>
        <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
          {days === 0 ? "Departs today" : `In ${days} day${days === 1 ? "" : "s"}`}
        </span>
      </div>
      <div className="relative flex items-center justify-between gap-4 mb-6">
        <div>
          <p className="font-mono text-4xl font-bold tracking-wide">{item.origin_code}</p>
          <p className="text-sm text-blue-100">{item.origin_city}</p>
        </div>
        <div className="flex-1 flex items-center gap-2 text-white/40">
          <div className="h-px flex-1 border-t border-dashed border-current" />
          <Plane className="h-5 w-5 text-white" />
          <div className="h-px flex-1 border-t border-dashed border-current" />
        </div>
        <div className="text-right">
          <p className="font-mono text-4xl font-bold tracking-wide">{item.destination_code}</p>
          <p className="text-sm text-blue-100">{item.destination_city}</p>
        </div>
      </div>
      <div className="relative flex flex-wrap items-center justify-between gap-4 border-t border-white/15 pt-4">
        <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <span className="flex items-center gap-2"><CalendarClock className="h-4 w-4 text-blue-200" /> <span className="font-mono">{formatDateTime(item.departure_time)} UTC</span></span>
          <span className="flex items-center gap-2"><Armchair className="h-4 w-4 text-blue-200" /> <span className="font-mono">{item.seats.join(", ")}</span></span>
        </div>
        <a href={`/ticket/${item.flight_id}`} className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-white">
          <Ticket className="h-4 w-4" /> Boarding pass
        </a>
      </div>
    </div>
  );
}

function QuickAction({ href, Icon, title, text }: { href: string; Icon: typeof Plane; title: string; text: string }) {
  return (
    <a href={href} className="group block focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-2xl">
      <GlassCard className="flex items-center gap-4 p-4 transition-colors group-hover:border-blue-500/40">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600/10 text-blue-600 dark:text-blue-400">
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{title}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">{text}</p>
        </div>
        <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5" />
      </GlassCard>
    </a>
  );
}

function Metric({ Icon, label, value }: { Icon: typeof Plane; label: string; value: string }) {
  return (
    <GlassCard className="p-4 sm:p-5">
      <div className="flex items-center justify-between mb-3">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
        <Icon className="w-4 h-4 text-blue-600 dark:text-blue-400" />
      </div>
      <p className="text-2xl font-bold font-mono tracking-tight">{value}</p>
    </GlassCard>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <GlassCard className="p-10 text-center">
      <Ticket className="mx-auto mb-3 h-8 w-8 text-blue-600 dark:text-blue-400" />
      <p className="text-sm text-slate-600 dark:text-slate-400 mb-5 max-w-sm mx-auto">{message}</p>
      <a href="/flights" className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">
        Explore available flights <ArrowRight className="h-4 w-4" />
      </a>
    </GlassCard>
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
        <span className="text-sm">
          <span className="text-slate-500 dark:text-slate-400">{cancelled ? "Was" : "Paid"} </span>
          <span className="font-mono font-semibold">{money(item.total_fare)}</span>
          <span className="text-xs text-slate-500 dark:text-slate-400"> · {item.seat_count} {item.seat_count === 1 ? "seat" : "seats"}</span>
          {cancelled && item.refunded > 0 && (
            <span className="block text-xs mt-1 text-emerald-700 dark:text-emerald-400">
              Refunded <span className="font-mono font-semibold">{money(item.refunded)}</span> to your{" "}
              <a href="/wallet" className="underline underline-offset-2">wallet</a>
            </span>
          )}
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

/** Cancel some or all seats. The API runs the CancelBookingWithRefund procedure for each seat. */
function CancelDialog({
  item,
  onClose,
  onDone,
}: {
  item: Itinerary;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const seats = item.seats.map((seat, i) => ({ seat, id: item.booking_ids[i], price: item.seat_prices[i] ?? 0 }));
  const [selected, setSelected] = useState<number[]>(seats.map((s) => s.id));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [policy, setPolicy] = useState<RefundTier[]>([]);

  useEffect(() => {
    fetch("/api/refund-policy")
      .then((r) => (r.ok ? r.json() : []))
      .then((rows: RefundTier[]) => setPolicy(Array.isArray(rows) ? rows : []))
      .catch(() => setPolicy([]));
  }, []);

  const percent = item.refund_percent;
  const tier = policy.find((t) => t.refund_percent === percent);
  const selectedTotal = seats.filter((s) => selected.includes(s.id)).reduce((n, s) => n + s.price, 0);
  // Same rounding as CancelBookingWithRefund: per seat, to the cent
  const refund = seats
    .filter((s) => selected.includes(s.id))
    .reduce((n, s) => n + Math.round(s.price * percent) / 100, 0);

  const toggle = (id: number) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  async function submit() {
    setBusy(true);
    setError("");
    try {
      const data = await postJson<{ message: string; refunded?: number }>("/api/cancel-booking", { booking_ids: selected });
      const credited = data.refunded ?? 0;
      onDone(
        credited > 0
          ? `${selected.length === 1 ? "Seat" : "Seats"} cancelled. ${money(credited)} was added to your wallet; use it on your next booking.`
          : data.message || "Seats released.",
      );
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
          {seats.map(({ seat, id, price }) => (
            <label key={id} className="flex items-center gap-3 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60">
              <input type="checkbox" checked={selected.includes(id)} onChange={() => toggle(id)} disabled={busy} className="h-4 w-4 accent-red-600" />
              <span className="font-mono text-sm font-semibold">Seat {seat}</span>
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400">Ref #{id}</span>
              <span className="font-mono text-xs text-slate-600 dark:text-slate-300 ml-auto">{money(price)}</span>
            </label>
          ))}
        </div>

        <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 p-3 mb-3" aria-live="polite">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-sm font-semibold text-emerald-800 dark:text-emerald-300">Refund to your wallet</span>
            <span className="font-mono text-lg font-bold text-emerald-800 dark:text-emerald-300">{money(refund)}</span>
          </div>
          <p className="text-xs text-emerald-900/80 dark:text-emerald-200/80 mt-1">
            {percent}% of {money(selectedTotal)} paid
            {tier ? ` · ${tier.label.charAt(0).toLowerCase()}${tier.label.slice(1)}` : ""}. Wallet credit is applied at checkout on your next booking.
          </p>
          {policy.length > 0 && (
            <p className="text-[11px] text-emerald-900/70 dark:text-emerald-200/70 mt-2">
              Policy: {policy.map((t) => `${t.refund_percent}% ${t.label.charAt(0).toLowerCase()}${t.label.slice(1)}`).join(" · ")}.{" "}
              <a href="/wallet" className="underline underline-offset-2">Details</a>
            </p>
          )}
        </div>

        <p className="text-xs text-slate-600 dark:text-slate-400 rounded-lg bg-amber-500/10 border border-amber-500/20 p-3 mb-4">
          Cancelled seats are released straight away and can be booked by other passengers. This can't be undone.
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
