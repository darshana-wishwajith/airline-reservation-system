import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  DollarSign,
  Gauge,
  Loader2,
  Pencil,
  PlaneTakeoff,
  Plus,
  RefreshCw,
  Ticket,
  TicketX,
  Trash2,
  X,
} from "lucide-react";
import { AppShell, FullPageSpinner, GlassCard, PageHeader, formatDateTime, money, useRequireUser } from "@/components/AppShell";
import { Notice, inputClass } from "@/components/auth/AuthLayout";
import { apiFetch, postJson } from "@/lib/auth";
import { useGo } from "@/lib/navigation";
import { useRouterState } from "@tanstack/react-router";
import { FormSelect } from "@/components/ui/form-select";
import { DateTimePicker } from "@/components/ui/date-time-picker";
import { ConfirmDetail, ConfirmDialog } from "@/components/ConfirmDialog";

function FormField({ label, htmlFor, children }: { label: string; htmlFor: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="text-sm font-medium text-slate-700 dark:text-slate-300">{label}</label>
      {children}
    </div>
  );
}

/* =========================================================================
   Types matching the /api/admin/* responses
========================================================================= */
interface AdminFlight {
  flight_id: number;
  aircraft_id: number;
  origin_code: string;
  origin_city: string;
  destination_code: string;
  destination_city: string;
  departure_time: string;
  arrival_time: string;
  base_fare: number | string;
  aircraft_model: string;
  total_seats: number;
  booked_seats: number;
  remaining_seats: number;
  departed: boolean;
}

interface AdminBooking {
  booking_id: number;
  seat_no: string;
  status: "CONFIRMED" | "CANCELLED";
  booking_date: string;
  first_name: string;
  last_name: string;
  email: string;
  flight_id: number;
  origin_code: string;
  destination_code: string;
  departure_time: string;
  base_fare: number | string;
  cabin_code?: string | null;
  baggage_kg?: number | string | null;
  total_price?: number | string | null;
  departed: boolean;
}

interface RouteRank {
  route_rank: number;
  origin_code: string;
  origin_city: string;
  destination_code: string;
  destination_city: string;
  flight_count: number;
  seats_booked: number;
  revenue: number | string;
}

interface AuditEntry {
  id: number;
  booking_id: number;
  old_status: string;
  new_status: string;
  changed_at: string;
  seat_no: string;
  flight_id: number;
  origin_code: string;
  destination_code: string;
  first_name: string;
  last_name: string;
}

interface Meta {
  airports: { code: string; name: string; city: string }[];
  aircraft: { id: number; model: string; capacity: number }[];
}

type View = "overview" | "flights" | "bookings" | "ranking" | "audit";

const VIEWS: Record<View, { title: string; eyebrow: string; description: string }> = {
  overview: { title: "Overview", eyebrow: "Operations", description: "Upcoming flights, bookings and revenue." },
  flights: { title: "Flight schedule", eyebrow: "Operations", description: "Create, reschedule and remove flights. Flights with bookings can't be deleted." },
  bookings: { title: "Reservations", eyebrow: "Operations", description: "Every seat booked on SkyTrust, with administrator cancellation." },
  ranking: { title: "Route ranking", eyebrow: "Insights", description: "Routes ranked by the number of confirmed seats." },
  audit: { title: "Audit log", eyebrow: "Insights", description: "Every change to a booking's status, newest first." },
};

function viewFromSearch(search: string): View {
  const v = new URLSearchParams(search).get("view") as View | null;
  return v && v in VIEWS ? v : "overview";
}

/** GET a JSON admin endpoint, throwing the API's error message. */
async function getJson<T>(path: string): Promise<T> {
  const res = await apiFetch(path);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data as T;
}

/* =========================================================================
   PAGE
========================================================================= */
export default function AdminPage() {
  const user = useRequireUser({ role: "admin" });
  // The section lives in ?view=, read from the router so sidebar links,
  // back and forward all switch sections without reloading the page.
  const search = useRouterState({ select: (s) => s.location.searchStr });
  const view = viewFromSearch(search);
  const go = useGo();

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [view]);

  if (!user) return <FullPageSpinner />;
  const meta = VIEWS[view];

  return (
    <AppShell portal="admin" active={view} title={meta.title}>
      <PageHeader eyebrow={meta.eyebrow} title={meta.title} description={meta.description} />
      {view === "overview" && <OverviewView onOpen={(v) => go(`/admin?view=${v}`)} />}
      {view === "flights" && <FlightsTab />}
      {view === "bookings" && <BookingsTab />}
      {view === "ranking" && <RankingTab />}
      {view === "audit" && <AuditTab />}
    </AppShell>
  );
}

/* =========================================================================
   OVERVIEW: KPIs derived from the live admin endpoints
========================================================================= */
function OverviewView({ onOpen }: { onOpen: (v: View) => void }) {
  const flights = useLoader<AdminFlight[]>("/api/admin/flights");
  const bookings = useLoader<AdminBooking[]>("/api/admin/bookings");
  const ranking = useLoader<RouteRank[]>("/api/admin/route-ranking");

  const stats = useMemo(() => {
    if (!flights.data || !bookings.data) return null;
    const upcoming = flights.data.filter((f) => !f.departed);
    const seats = upcoming.reduce((n, f) => n + f.total_seats, 0);
    const booked = upcoming.reduce((n, f) => n + f.booked_seats, 0);
    const confirmed = bookings.data.filter((b) => b.status === "CONFIRMED");
    return {
      upcoming,
      loadFactor: seats ? Math.round((booked / seats) * 100) : 0,
      confirmed: confirmed.length,
      cancelled: bookings.data.length - confirmed.length,
      revenue: confirmed.reduce((n, b) => n + Number(b.total_price ?? b.base_fare), 0),
    };
  }, [flights.data, bookings.data]);

  const error = flights.error || bookings.error || ranking.error;
  const nextFlights = (stats?.upcoming ?? [])
    .slice()
    .sort((a, b) => new Date(a.departure_time).getTime() - new Date(b.departure_time).getTime())
    .slice(0, 5);

  return (
    <div className="space-y-6">
      <Notice kind="error">{error}</Notice>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Kpi Icon={PlaneTakeoff} label="Upcoming flights" value={stats ? String(stats.upcoming.length) : "–"} />
        <Kpi Icon={Gauge} label="Avg. load factor" value={stats ? `${stats.loadFactor}%` : "–"} hint="Seats booked on upcoming flights" />
        <Kpi Icon={Ticket} label="Confirmed seats" value={stats ? String(stats.confirmed) : "–"} hint={stats ? `${stats.cancelled} cancelled` : undefined} />
        <Kpi Icon={DollarSign} label="Booked revenue" value={stats ? money(stats.revenue) : "–"} hint="Confirmed seats" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <GlassCard className="lg:col-span-3 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200/80 dark:border-slate-800">
            <h3 className="font-semibold">Next departures</h3>
            <button onClick={() => onOpen("flights")} className="text-sm font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer">Manage schedule</button>
          </div>
          {!stats ? (
            <Loading />
          ) : nextFlights.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-slate-500">
              No upcoming flights.{" "}
              <button onClick={() => onOpen("flights")} className="font-semibold text-blue-600 hover:underline cursor-pointer">Add one</button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-200/80 dark:divide-slate-800">
              {nextFlights.map((f) => {
                const pct = f.total_seats ? Math.round((f.booked_seats / f.total_seats) * 100) : 0;
                return (
                  <li key={f.flight_id} className="flex items-center gap-4 px-5 py-3">
                    <div className="w-32">
                      <p className="font-mono text-sm font-bold">{f.origin_code} → {f.destination_code}</p>
                      <p className="font-mono text-[11px] text-slate-500">#ST-{f.flight_id}</p>
                    </div>
                    <p className="flex-1 font-mono text-xs text-slate-600 dark:text-slate-400">{formatDateTime(f.departure_time)}</p>
                    <div className="hidden sm:flex items-center gap-2 w-36">
                      <div className="h-1.5 flex-1 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <div className={`h-full ${pct >= 85 ? "bg-amber-500" : "bg-blue-600"}`} style={{ width: `${pct}%` }} />
                      </div>
                      <span className="font-mono text-[11px] text-slate-500 w-9 text-right">{pct}%</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </GlassCard>

        <GlassCard className="lg:col-span-2 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200/80 dark:border-slate-800">
            <h3 className="font-semibold">Top routes</h3>
            <button onClick={() => onOpen("ranking")} className="text-sm font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer">Full ranking</button>
          </div>
          {!ranking.data ? (
            <Loading />
          ) : (
            <ol className="divide-y divide-slate-200/80 dark:divide-slate-800">
              {ranking.data.slice(0, 5).map((r) => (
                <li key={`${r.origin_code}-${r.destination_code}`} className="flex items-center gap-3 px-5 py-3">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600/10 font-mono text-xs font-bold text-blue-600 dark:text-blue-400">{r.route_rank}</span>
                  <span className="flex-1 font-mono text-sm font-bold">{r.origin_code} → {r.destination_code}</span>
                  <span className="font-mono text-xs text-slate-500">{r.seats_booked} seats</span>
                </li>
              ))}
              {ranking.data.length === 0 && <li className="px-5 py-10 text-center text-sm text-slate-500">No routes yet.</li>}
            </ol>
          )}
        </GlassCard>
      </div>
    </div>
  );
}

function Kpi({ Icon, label, value, hint }: { Icon: typeof PlaneTakeoff; label: string; value: string; hint?: string }) {
  return (
    <GlassCard className="p-4 sm:p-5">
      <div className="flex items-center justify-between mb-3">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
        <Icon className="w-4 h-4 text-blue-600 dark:text-blue-400" />
      </div>
      <p className="text-2xl font-bold font-mono tracking-tight">{value}</p>
      {hint && <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{hint}</p>}
    </GlassCard>
  );
}

/* =========================================================================
   Shared table helpers
========================================================================= */
const th = "px-4 py-3 text-left text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400";
const td = "px-4 py-3 text-sm whitespace-nowrap";

function useLoader<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setError("");
    try {
      setData(await getJson<T>(path));
    } catch (err) {
      setError((err as Error).message);
    }
  }, [path]);
  useEffect(() => {
    load();
  }, [load]);
  return { data, error, load };
}

function TableCard({ title, onRefresh, actions, children }: { title: string; onRefresh: () => void; actions?: React.ReactNode; children: React.ReactNode }) {
  return (
    <GlassCard className="overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-200/80 dark:border-slate-800">
        <h2 className="font-semibold">{title}</h2>
        <div className="flex items-center gap-2">
          {actions}
          <button onClick={onRefresh} aria-label="Refresh" className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>
      <div className="overflow-x-auto">{children}</div>
    </GlassCard>
  );
}

function Loading() {
  return (
    <div className="flex justify-center py-12">
      <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
    </div>
  );
}

function StatusPill({ status, departed }: { status: string; departed?: boolean }) {
  const style =
    status === "CANCELLED"
      ? "bg-slate-200 dark:bg-slate-800 text-slate-500 border-slate-300/50 dark:border-slate-700"
      : departed
        ? "bg-slate-500/10 text-slate-600 dark:text-slate-300 border-slate-500/20"
        : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20";
  return (
    <span className={`font-mono text-[11px] font-semibold tracking-wider px-2 py-0.5 rounded-full border ${style}`}>
      {status === "CONFIRMED" && departed ? "DEPARTED" : status}
    </span>
  );
}

/* =========================================================================
   FLIGHTS: Create / Read / Update / Delete (FR-4.1)
========================================================================= */
function FlightsTab() {
  const { data, error, load } = useLoader<AdminFlight[]>("/api/admin/flights");
  const meta = useLoader<Meta>("/api/admin/meta");
  const [editing, setEditing] = useState<AdminFlight | "new" | null>(null);
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");
  const [deleting, setDeleting] = useState<number | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<AdminFlight | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [dialogError, setDialogError] = useState("");

  function askRemove(f: AdminFlight) {
    setDialogError("");
    setConfirmDelete(f);
    setDeleteOpen(true);
  }

  async function remove(f: AdminFlight) {
    setDeleting(f.flight_id);
    setNotice("");
    setActionError("");
    setDialogError("");
    try {
      const res = await apiFetch(`/api/admin/flights/${f.flight_id}`, { method: "DELETE" });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "The flight could not be deleted.");
      setDeleteOpen(false);
      setNotice(body.message);
      await load();
    } catch (err) {
      // Keep the dialog open so the reason (e.g. flight has bookings) is shown in context
      setDialogError((err as Error).message);
    } finally {
      setDeleting(null);
    }
  }

  return (
    <div className="space-y-4">
      <Notice kind="error">{error || meta.error || actionError}</Notice>
      <Notice kind="success">{notice}</Notice>
      <TableCard
        title={`Flights${data ? ` (${data.length})` : ""}`}
        onRefresh={load}
        actions={
          <button
            onClick={() => setEditing("new")}
            disabled={!meta.data}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add flight
          </button>
        }
      >
        {!data ? (
          <Loading />
        ) : (
          <table className="w-full">
            <thead className="bg-slate-50/80 dark:bg-slate-900/60">
              <tr>
                <th className={th}>Flight</th>
                <th className={th}>Route</th>
                <th className={th}>Departure (UTC)</th>
                <th className={th}>Aircraft</th>
                <th className={th}>Seats</th>
                <th className={th}>Fare</th>
                <th className={th} />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
              {data.map((f) => (
                <tr key={f.flight_id} className={`hover:bg-blue-500/5 ${f.departed ? "opacity-60" : ""}`}>
                  <td className={`${td} font-mono font-semibold`}>#ST-{f.flight_id}</td>
                  <td className={`${td} font-mono font-bold tracking-wide`}>
                    {f.origin_code} → {f.destination_code}
                    <span className="block font-sans font-normal text-xs text-slate-500">{f.origin_city} – {f.destination_city}</span>
                  </td>
                  <td className={`${td} font-mono text-xs`}>
                    {formatDateTime(f.departure_time)}
                    {f.departed && <span className="block text-slate-500">departed</span>}
                  </td>
                  <td className={td}>{f.aircraft_model}</td>
                  <td className={`${td} font-mono text-xs`}>
                    {f.booked_seats} / {f.total_seats}
                    <span className="block text-slate-500">{f.remaining_seats} left</span>
                  </td>
                  <td className={`${td} font-mono`}>{money(f.base_fare)}</td>
                  <td className={`${td} text-right`}>
                    <div className="inline-flex gap-1">
                      <button onClick={() => setEditing(f)} disabled={!meta.data} aria-label={`Edit flight ${f.flight_id}`} className="w-8 h-8 rounded-lg flex items-center justify-center text-blue-600 hover:bg-blue-500/10 cursor-pointer">
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button onClick={() => askRemove(f)} disabled={deleting === f.flight_id} aria-label={`Delete flight ${f.flight_id}`} className="w-8 h-8 rounded-lg flex items-center justify-center text-red-600 hover:bg-red-500/10 cursor-pointer disabled:opacity-50">
                        {deleting === f.flight_id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {data.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-500">No flights scheduled yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </TableCard>

      {editing && meta.data && (
        <FlightDialog
          flight={editing === "new" ? null : editing}
          meta={meta.data}
          onClose={() => setEditing(null)}
          onSaved={async (message) => {
            setEditing(null);
            setActionError("");
            setNotice(message);
            await load();
          }}
        />
      )}

      <ConfirmDialog
        open={deleteOpen}
        Icon={Trash2}
        title={confirmDelete ? `Delete flight #ST-${confirmDelete.flight_id}?` : "Delete flight?"}
        description="The flight is removed from the schedule. This can't be undone."
        confirmLabel="Delete flight"
        busyLabel="Deleting…"
        cancelLabel="Keep flight"
        busy={!!confirmDelete && deleting === confirmDelete.flight_id}
        error={dialogError}
        onConfirm={() => confirmDelete && remove(confirmDelete)}
        onClose={() => setDeleteOpen(false)}
      >
        {confirmDelete && (
          <dl className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 px-4 py-2 divide-y divide-slate-200/80 dark:divide-slate-800">
            <ConfirmDetail label="Route">
              <span className="font-mono font-bold">{confirmDelete.origin_code} → {confirmDelete.destination_code}</span>
              <span className="block text-xs font-normal text-slate-500">{confirmDelete.origin_city} to {confirmDelete.destination_city}</span>
            </ConfirmDetail>
            <ConfirmDetail label="Departure (UTC)">
              <span className="font-mono text-xs">{formatDateTime(confirmDelete.departure_time)}</span>
            </ConfirmDetail>
            <ConfirmDetail label="Aircraft">{confirmDelete.aircraft_model}</ConfirmDetail>
            <ConfirmDetail label="Seats booked">
              <span className="font-mono">{confirmDelete.booked_seats} / {confirmDelete.total_seats}</span>
            </ConfirmDetail>
          </dl>
        )}
        {confirmDelete && confirmDelete.booked_seats > 0 && !dialogError && (
          <p className="mt-3 text-xs text-amber-700 dark:text-amber-400">
            This flight has bookings, so the database will refuse to delete it. Cancel its reservations first.
          </p>
        )}
      </ConfirmDialog>
    </div>
  );
}

/** DB DATETIME (sent as an RFC date in UTC) -> value for <input type="datetime-local"> */
function toInputDateTime(value?: string) {
  if (!value) return "";
  const d = new Date(value);
  return isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 16);
}

function FlightDialog({
  flight,
  meta,
  onClose,
  onSaved,
}: {
  flight: AdminFlight | null;
  meta: Meta;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [form, setForm] = useState({
    aircraft_id: String(flight?.aircraft_id ?? meta.aircraft[0]?.id ?? ""),
    origin_code: flight?.origin_code ?? "",
    destination_code: flight?.destination_code ?? "",
    departure_time: toInputDateTime(flight?.departure_time),
    arrival_time: toInputDateTime(flight?.arrival_time),
    base_fare: flight ? String(Number(flight.base_fare)) : "",
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!form.origin_code || !form.destination_code || !form.departure_time || !form.arrival_time || !form.aircraft_id) {
      setError("Please fill in every field.");
      return;
    }
    if (form.origin_code === form.destination_code) {
      setError("Origin and destination must be different airports.");
      return;
    }
    if (form.arrival_time <= form.departure_time) {
      setError("Arrival time must be after the departure time.");
      return;
    }
    setBusy(true);
    try {
      const res = await apiFetch(flight ? `/api/admin/flights/${flight.flight_id}` : "/api/admin/flights", {
        method: flight ? "PUT" : "POST",
        body: JSON.stringify({ ...form, aircraft_id: Number(form.aircraft_id), base_fare: Number(form.base_fare) }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "The flight could not be saved.");
      onSaved(body.message);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  const setValue = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));
  const airportOptions = meta.airports.map((a) => ({ value: a.code, label: `${a.city} (${a.code})`, hint: a.name }));
  const aircraftOptions = meta.aircraft.map((a) => ({ value: String(a.id), label: a.model, hint: `${a.capacity} seats` }));
  const todayUtc = new Date().toISOString().slice(0, 10);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40 dark:bg-black/60 backdrop-blur-md" role="dialog" aria-modal="true">
      <form onSubmit={submit} className="w-full max-w-xl rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl shadow-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">{flight ? `Edit flight #ST-${flight.flight_id}` : "Add a new flight"}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="text-slate-400 hover:text-slate-600 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <Notice kind="error">{error}</Notice>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-4">
          <FormField label="Origin" htmlFor="f-origin">
            <FormSelect id="f-origin" value={form.origin_code} onChange={setValue("origin_code")} options={airportOptions} placeholder="Select airport" />
          </FormField>
          <FormField label="Destination" htmlFor="f-destination">
            <FormSelect
              id="f-destination"
              value={form.destination_code}
              onChange={setValue("destination_code")}
              options={airportOptions}
              placeholder="Select airport"
              disabledValues={form.origin_code ? [form.origin_code] : []}
            />
          </FormField>
          <FormField label="Departure (UTC)" htmlFor="f-departure">
            <DateTimePicker id="f-departure" value={form.departure_time} onChange={setValue("departure_time")} minDate={flight ? undefined : todayUtc} />
          </FormField>
          <FormField label="Arrival (UTC)" htmlFor="f-arrival">
            <DateTimePicker
              id="f-arrival"
              value={form.arrival_time}
              onChange={setValue("arrival_time")}
              minDate={form.departure_time ? form.departure_time.slice(0, 10) : flight ? undefined : todayUtc}
              invalid={!!form.arrival_time && !!form.departure_time && form.arrival_time <= form.departure_time}
            />
          </FormField>
          <FormField label="Aircraft" htmlFor="f-aircraft">
            <FormSelect id="f-aircraft" value={form.aircraft_id} onChange={setValue("aircraft_id")} options={aircraftOptions} placeholder="Select aircraft" />
          </FormField>
          <FormField label="Base fare (USD)" htmlFor="f-fare">
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-sm text-slate-400">$</span>
              <input id="f-fare" type="number" min="0.01" step="0.01" inputMode="decimal" className={`${inputClass} pl-7 font-mono`} value={form.base_fare} onChange={set("base_fare")} required />
            </div>
          </FormField>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm font-semibold border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
            Cancel
          </button>
          <button type="submit" disabled={busy} className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 cursor-pointer">
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            {flight ? "Save changes" : "Create flight"}
          </button>
        </div>
      </form>
    </div>
  );
}

/* =========================================================================
   ALL BOOKINGS (FR-4.2) with admin cancellation
========================================================================= */
function BookingsTab() {
  const { data, error, load } = useLoader<AdminBooking[]>("/api/admin/bookings");
  const [filter, setFilter] = useState("");
  const [busy, setBusy] = useState<number | null>(null);
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");

  const rows = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!data || !q) return data;
    return data.filter((b) =>
      [b.booking_id, b.seat_no, b.first_name, b.last_name, b.email, b.origin_code, b.destination_code, b.flight_id, b.status]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [data, filter]);

  const [confirmCancel, setConfirmCancel] = useState<AdminBooking | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [dialogError, setDialogError] = useState("");

  function askCancel(b: AdminBooking) {
    setDialogError("");
    setConfirmCancel(b);
    setCancelOpen(true);
  }

  async function cancel(b: AdminBooking) {
    setBusy(b.booking_id);
    setNotice("");
    setActionError("");
    setDialogError("");
    try {
      const res = await postJson<{ message: string }>("/api/admin/cancel-booking", { booking_ids: [b.booking_id] });
      setCancelOpen(false);
      setNotice(res.message);
      await load();
    } catch (err) {
      setDialogError((err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-4">
      <Notice kind="error">{error || actionError}</Notice>
      <Notice kind="success">{notice}</Notice>
      <TableCard
        title={`Reservations${data ? ` (${data.length})` : ""}`}
        onRefresh={load}
        actions={
          <input
            placeholder="Filter by name, email, route, seat…"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className={`${inputClass} h-9 w-56`}
          />
        }
      >
        {!rows ? (
          <Loading />
        ) : (
          <table className="w-full">
            <thead className="bg-slate-50/80 dark:bg-slate-900/60">
              <tr>
                <th className={th}>Ref</th>
                <th className={th}>Passenger</th>
                <th className={th}>Flight</th>
                <th className={th}>Seat</th>
                <th className={th}>Paid</th>
                <th className={th}>Departure (UTC)</th>
                <th className={th}>Booked</th>
                <th className={th}>Status</th>
                <th className={th} />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
              {rows.map((b) => (
                <tr key={b.booking_id} className="hover:bg-blue-500/5">
                  <td className={`${td} font-mono`}>#{b.booking_id}</td>
                  <td className={td}>
                    {b.first_name} {b.last_name}
                    <span className="block text-xs text-slate-500">{b.email}</span>
                  </td>
                  <td className={`${td} font-mono`}>
                    #ST-{b.flight_id} <span className="font-bold">{b.origin_code} → {b.destination_code}</span>
                  </td>
                  <td className={`${td} font-mono font-semibold`}>
                    {b.seat_no}
                    {b.cabin_code && <span className="block text-[11px] font-sans font-medium capitalize text-slate-500">{b.cabin_code.toLowerCase()}</span>}
                  </td>
                  <td className={`${td} font-mono`}>
                    {money(b.total_price ?? b.base_fare)}
                    {b.baggage_kg != null && <span className="block text-[11px] text-slate-500">{Number(b.baggage_kg)} kg bag</span>}
                  </td>
                  <td className={`${td} font-mono text-xs`}>{formatDateTime(b.departure_time)}</td>
                  <td className={`${td} font-mono text-xs`}>{formatDateTime(b.booking_date)}</td>
                  <td className={td}><StatusPill status={b.status} departed={b.departed} /></td>
                  <td className={`${td} text-right`}>
                    {b.status === "CONFIRMED" && (
                      <button
                        onClick={() => askCancel(b)}
                        disabled={busy === b.booking_id}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-red-600 dark:text-red-400 border border-red-500/30 hover:bg-red-500/10 disabled:opacity-50 cursor-pointer"
                      >
                        {busy === b.booking_id && <Loader2 className="w-3 h-3 animate-spin" />} Cancel
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-sm text-slate-500">No reservations match.</td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </TableCard>

      <ConfirmDialog
        open={cancelOpen}
        Icon={TicketX}
        title={confirmCancel ? `Cancel booking #${confirmCancel.booking_id}?` : "Cancel booking?"}
        description="The seat is released for other passengers straight away. This can't be undone."
        confirmLabel="Cancel booking"
        busyLabel="Cancelling…"
        cancelLabel="Keep booking"
        busy={!!confirmCancel && busy === confirmCancel.booking_id}
        error={dialogError}
        onConfirm={() => confirmCancel && cancel(confirmCancel)}
        onClose={() => setCancelOpen(false)}
      >
        {confirmCancel && (
          <>
            <dl className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 px-4 py-2 divide-y divide-slate-200/80 dark:divide-slate-800">
              <ConfirmDetail label="Passenger">
                {confirmCancel.first_name} {confirmCancel.last_name}
                <span className="block text-xs font-normal text-slate-500">{confirmCancel.email}</span>
              </ConfirmDetail>
              <ConfirmDetail label="Flight">
                <span className="font-mono">#ST-{confirmCancel.flight_id} <span className="font-bold">{confirmCancel.origin_code} → {confirmCancel.destination_code}</span></span>
              </ConfirmDetail>
              <ConfirmDetail label="Seat">
                <span className="font-mono">{confirmCancel.seat_no}</span>
                {confirmCancel.cabin_code && <span className="capitalize text-slate-500 font-normal"> · {confirmCancel.cabin_code.toLowerCase()}</span>}
              </ConfirmDetail>
              <ConfirmDetail label="Departure (UTC)">
                <span className="font-mono text-xs">{formatDateTime(confirmCancel.departure_time)}</span>
              </ConfirmDetail>
            </dl>
            <div className="mt-3 flex items-baseline justify-between gap-3 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-3">
              <span className="text-sm text-emerald-900 dark:text-emerald-200">
                <span className="font-semibold">100% refund</span> to the passenger's SkyTrust Wallet
              </span>
              <span className="font-mono text-lg font-bold text-emerald-800 dark:text-emerald-300">
                {money(confirmCancel.total_price ?? confirmCancel.base_fare)}
              </span>
            </div>
          </>
        )}
      </ConfirmDialog>
    </div>
  );
}

/* =========================================================================
   ROUTE RANKING (vw_RouteRanking, RANK() window function)
========================================================================= */
function RankingTab() {
  const { data, error, load } = useLoader<RouteRank[]>("/api/admin/route-ranking");
  const max = Math.max(1, ...(data ?? []).map((r) => r.seats_booked));
  return (
    <div className="space-y-4">
      <Notice kind="error">{error}</Notice>
      <TableCard title="Most popular routes" onRefresh={load}>
        {!data ? (
          <Loading />
        ) : (
          <table className="w-full">
            <thead className="bg-slate-50/80 dark:bg-slate-900/60">
              <tr>
                <th className={th}>Rank</th>
                <th className={th}>Route</th>
                <th className={th}>Flights</th>
                <th className={th}>Seats booked</th>
                <th className={th}>Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
              {data.map((r) => (
                <tr key={`${r.origin_code}-${r.destination_code}`} className="hover:bg-blue-500/5">
                  <td className={`${td} font-mono font-bold text-blue-600 dark:text-blue-400`}>#{r.route_rank}</td>
                  <td className={td}>
                    <span className="font-mono font-bold tracking-wide">{r.origin_code} → {r.destination_code}</span>
                    <span className="block text-xs text-slate-500">{r.origin_city} – {r.destination_city}</span>
                  </td>
                  <td className={`${td} font-mono`}>{r.flight_count}</td>
                  <td className={`${td} font-mono`}>
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-32 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <div className="h-full bg-blue-600" style={{ width: `${(r.seats_booked / max) * 100}%` }} />
                      </div>
                      {r.seats_booked}
                    </div>
                  </td>
                  <td className={`${td} font-mono`}>{money(r.revenue)}</td>
                </tr>
              ))}
              {data.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-sm text-slate-500">No routes yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </TableCard>
    </div>
  );
}

/* =========================================================================
   AUDIT LOG (Booking_Audit_Log, written by trg_AfterBookingUpdate)
========================================================================= */
function AuditTab() {
  const { data, error, load } = useLoader<AuditEntry[]>("/api/admin/audit-log");
  return (
    <div className="space-y-4">
      <Notice kind="error">{error}</Notice>
      <TableCard title="Booking status changes" onRefresh={load}>
        {!data ? (
          <Loading />
        ) : (
          <table className="w-full">
            <thead className="bg-slate-50/80 dark:bg-slate-900/60">
              <tr>
                <th className={th}>When (UTC)</th>
                <th className={th}>Booking</th>
                <th className={th}>Passenger</th>
                <th className={th}>Flight</th>
                <th className={th}>Change</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
              {data.map((a) => (
                <tr key={a.id} className="hover:bg-blue-500/5">
                  <td className={`${td} font-mono text-xs`}>{formatDateTime(a.changed_at)}</td>
                  <td className={`${td} font-mono`}>#{a.booking_id} · {a.seat_no}</td>
                  <td className={td}>{a.first_name} {a.last_name}</td>
                  <td className={`${td} font-mono`}>#ST-{a.flight_id} {a.origin_code} → {a.destination_code}</td>
                  <td className={`${td} font-mono text-xs`}>
                    <StatusPill status={a.old_status} /> → <StatusPill status={a.new_status} />
                  </td>
                </tr>
              ))}
              {data.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-sm text-slate-500">No status changes recorded yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </TableCard>
    </div>
  );
}
