import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Download,
  Eye,
  EyeOff,
  Loader2,
  Luggage,
  Moon,
  Plane,
  Printer,
  ShieldCheck,
  Sun,
} from "lucide-react";
import { apiFetch } from "@/lib/auth";
import { useTheme } from "@/components/ui/theme-provider";
import { BrandLockup, LogoMark } from "@/components/brand/Logo";
import SiteFooter from "@/components/SiteFooter";
import AuthMenu from "@/components/auth/AuthMenu";
import { useDocumentTitle, useGo } from "@/lib/navigation";
import {
  BOARDING_OPENS_MIN,
  GATE_CLOSES_MIN,
  boardingGroup,
  dateOf,
  downloadTicketPdf,
  duration,
  flightNumber,
  longDateOf,
  maskPassport,
  minutesBefore,
  money,
  qrDataUrl,
  receipt,
  timeOf,
  type Ticket,
} from "@/lib/ticket";

/* =========================================================================
   PRINT: only the pass and the receipt, always in light colours
========================================================================= */
const PRINT_CSS = `
@media print {
  @page { size: A4; margin: 12mm; }
  html, body { background: #fff !important; }
  .ticket-print { box-shadow: none !important; break-inside: avoid; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .ticket-print * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
}`;

/** Dark mode would print light text on white paper: switch to light for the print, then back. */
function usePrintInLightMode() {
  useEffect(() => {
    const root = document.documentElement;
    let wasDark = false;
    const before = () => {
      wasDark = root.classList.contains("dark");
      if (wasDark) root.classList.replace("dark", "light");
    };
    const after = () => {
      if (wasDark) root.classList.replace("light", "dark");
    };
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, []);
}

const label = "text-[10.5px] font-semibold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400";

/* =========================================================================
   PASS VIEW
========================================================================= */
function BoardingPassView({ ticket }: { ticket: Ticket }) {
  const { theme, setTheme } = useTheme();
  const isDark =
    theme === "dark" || (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  const [showPassport, setShowPassport] = useState(false);
  const [qr, setQr] = useState<string | null>(null);
  const [pdfState, setPdfState] = useState<"idle" | "busy" | "error">("idle");
  usePrintInLightMode();

  useEffect(() => {
    let alive = true;
    qrDataUrl(ticket).then((url) => alive && setQr(url)).catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [ticket]);

  const r = useMemo(() => receipt(ticket), [ticket]);
  const group = boardingGroup(ticket);
  const departed = new Date(ticket.departure_time).getTime() <= Date.now();
  const seatList = ticket.seats.map((s) => s.seat_no).join(" · ");
  const fn = flightNumber(ticket);

  async function downloadPdf() {
    setPdfState("busy");
    try {
      await downloadTicketPdf(ticket);
      setPdfState("idle");
    } catch {
      setPdfState("error");
    }
  }

  const button =
    "inline-flex h-10 items-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:opacity-60";

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#0B0F19] text-slate-900 dark:text-slate-100 print:bg-white">
      <style>{PRINT_CSS}</style>

      <header className="sticky top-0 z-40 w-full border-b border-slate-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-[#0B0F19]/80 backdrop-blur-md print:hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <BrandLockup />
          <div className="flex items-center gap-2">
            <button
              onClick={() => setTheme(isDark ? "light" : "dark")}
              aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
              className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <AuthMenu />
          </div>
        </div>
      </header>

      <main className="w-full max-w-4xl mx-auto flex-1 px-4 sm:px-6 py-8 space-y-6 print:p-0 print:max-w-none">
        {/* Title + actions */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between print:hidden">
          <div>
            <a href="/trips" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white">
              <ArrowLeft className="h-4 w-4" /> My trips
            </a>
            <h1 className="mt-2 text-2xl font-bold tracking-tight">
              {ticket.origin_city} to {ticket.destination_city}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {fn} · {longDateOf(ticket.departure_time)} · {ticket.seats.length} {ticket.seats.length === 1 ? "seat" : "seats"}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className={`${button} border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800`}
            >
              <Printer className="h-4 w-4" /> Print
            </button>
            <button
              type="button"
              onClick={downloadPdf}
              disabled={pdfState === "busy"}
              className={`${button} bg-blue-600 text-white hover:bg-blue-700 shadow-sm shadow-blue-600/25`}
            >
              {pdfState === "busy" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              Download PDF
            </button>
          </div>
        </div>

        {pdfState === "error" && (
          <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300 print:hidden">
            The PDF couldn't be created. Please try again, or use Print and choose "Save as PDF".
          </p>
        )}
        {departed && (
          <p className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-200 print:hidden">
            <AlertTriangle className="h-4 w-4 shrink-0" /> This flight has already departed. The pass is kept for your records.
          </p>
        )}

        {/* ================= THE PASS ================= */}
        <article
          aria-label={`Boarding pass for flight ${fn}`}
          className="ticket-print overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl shadow-slate-900/5"
        >
          {/* Header band */}
          <div className="flex items-center justify-between gap-4 bg-gradient-to-r from-blue-600 to-blue-800 px-5 sm:px-7 py-4 text-white">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white shadow-sm">
                <LogoMark className="h-8 w-8" />
              </span>
              <div className="leading-tight">
                <p className="text-lg font-extrabold tracking-tight">SkyTrust Airlines</p>
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.3em] text-blue-100">Boarding pass</p>
              </div>
            </div>
            <div className="text-right leading-tight">
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-blue-100">Flight</p>
              <p className="font-mono text-xl font-bold">{fn}</p>
            </div>
          </div>

          <div className="grid md:grid-cols-[1fr_auto]">
            {/* Main part */}
            <div className="p-5 sm:p-7 space-y-6">
              {/* Route */}
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                <div>
                  <p className="text-4xl font-black tracking-tight">{ticket.origin_code}</p>
                  <p className="text-sm font-semibold">{ticket.origin_city}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{ticket.origin_airport}</p>
                </div>
                <div className="flex min-w-24 flex-col items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                  <span>{duration(ticket.departure_time, ticket.arrival_time)}</span>
                  <span className="flex w-full items-center gap-1.5">
                    <span className="h-px flex-1 border-t border-dashed border-slate-300 dark:border-slate-600" />
                    <Plane className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden />
                    <span className="h-px flex-1 border-t border-dashed border-slate-300 dark:border-slate-600" />
                  </span>
                  <span className="text-center">{ticket.aircraft_model}</span>
                </div>
                <div className="text-right">
                  <p className="text-4xl font-black tracking-tight">{ticket.destination_code}</p>
                  <p className="text-sm font-semibold">{ticket.destination_city}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{ticket.destination_airport}</p>
                </div>
              </div>

              {/* Times */}
              <dl className="grid grid-cols-3 gap-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 px-4 py-3">
                <div>
                  <dt className={label}>Departs</dt>
                  <dd className="font-mono text-xl font-bold">{timeOf(ticket.departure_time)}</dd>
                </div>
                <div>
                  <dt className={label}>Arrives</dt>
                  <dd className="font-mono text-xl font-bold">{timeOf(ticket.arrival_time)}</dd>
                </div>
                <div>
                  <dt className={label}>Date</dt>
                  <dd className="text-sm font-semibold pt-1">{dateOf(ticket.departure_time)}</dd>
                </div>
              </dl>

              {/* Passenger */}
              <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                <div className="col-span-2 sm:col-span-1 min-w-0">
                  <dt className={label}>Passenger</dt>
                  <dd className="truncate font-semibold capitalize">
                    {ticket.first_name} {ticket.last_name}
                  </dd>
                </div>
                <div>
                  <dt className={`${label} flex items-center gap-1.5`}>
                    Passport
                    <button
                      type="button"
                      onClick={() => setShowPassport((v) => !v)}
                      aria-label={showPassport ? "Hide passport number" : "Show passport number"}
                      aria-pressed={showPassport}
                      className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer print:hidden"
                    >
                      {showPassport ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                  </dt>
                  <dd className="font-mono font-semibold tracking-wider">
                    {showPassport ? ticket.passport ?? "Not on file" : maskPassport(ticket.passport)}
                  </dd>
                </div>
                <div>
                  <dt className={label}>Boarding group</dt>
                  <dd className="font-semibold">{group ? `Group ${group}` : "—"}</dd>
                </div>
              </dl>

              {/* Seats */}
              <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-sm">
                  <caption className="sr-only">Seats on this booking</caption>
                  <thead className="bg-slate-50 dark:bg-slate-800/50">
                    <tr className="text-left">
                      <th scope="col" className={`${label} px-4 py-2`}>Seat</th>
                      <th scope="col" className={`${label} px-4 py-2`}>Cabin</th>
                      <th scope="col" className={`${label} px-4 py-2`}>Baggage</th>
                      <th scope="col" className={`${label} px-4 py-2 text-right`}>Ref</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {ticket.seats.map((s) => (
                      <tr key={s.booking_reference}>
                        <td className="px-4 py-2.5 font-mono text-base font-bold text-blue-600 dark:text-blue-400">{s.seat_no}</td>
                        <td className="px-4 py-2.5">{s.cabin_name ?? "—"}</td>
                        <td className="px-4 py-2.5">{Number(s.baggage_kg)} kg</td>
                        <td className="px-4 py-2.5 text-right font-mono text-slate-500 dark:text-slate-400">#{s.booking_reference}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Stub: dashed tear line + QR */}
            <aside
              aria-label="Gate information"
              className="relative flex flex-col items-center gap-4 border-t-2 border-dashed border-slate-200 dark:border-slate-700 md:border-t-0 md:border-l-2 p-5 sm:p-7 md:w-60"
            >
              <span className="absolute -left-3 -top-3 hidden h-6 w-6 rounded-full bg-[#F8FAFC] dark:bg-[#0B0F19] md:block print:hidden" aria-hidden />
              <span className="absolute -left-3 -bottom-3 hidden h-6 w-6 rounded-full bg-[#F8FAFC] dark:bg-[#0B0F19] md:block print:hidden" aria-hidden />
              <div className="rounded-xl bg-white p-2 ring-1 ring-slate-200">
                {qr ? (
                  <img src={qr} alt={`QR code for ${fn}, seats ${seatList}`} className="h-40 w-40" />
                ) : (
                  <div className="h-40 w-40 animate-pulse rounded-lg bg-slate-100" />
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 text-center">Scan at security and the gate</p>
              <dl className="grid w-full grid-cols-2 gap-3 text-center">
                <div className="rounded-lg bg-slate-50 dark:bg-slate-800/50 py-2">
                  <dt className={label}>Boarding</dt>
                  <dd className="font-mono text-lg font-bold">{timeOf(minutesBefore(ticket.departure_time, BOARDING_OPENS_MIN))}</dd>
                </div>
                <div className="rounded-lg bg-slate-50 dark:bg-slate-800/50 py-2">
                  <dt className={label}>Gate closes</dt>
                  <dd className="font-mono text-lg font-bold">{timeOf(minutesBefore(ticket.departure_time, GATE_CLOSES_MIN))}</dd>
                </div>
              </dl>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">All times UTC</p>
            </aside>
          </div>
        </article>

        {/* ================= RECEIPT ================= */}
        <section
          aria-labelledby="receipt-title"
          className="ticket-print rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-7"
        >
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="receipt-title" className="text-base font-bold">Payment receipt</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Booked {dateOf(ticket.booking_date)}</p>
          </div>
          <dl className="mt-4 space-y-2 text-sm">
            <Line name={`Air fare (${ticket.seats.length} × ${money(ticket.seats[0]?.fare ?? 0)})`} amount={money(r.fares)} />
            {r.upgrades.map((u) => (
              <Line key={u.name} name={`${u.name} upgrade (${u.count} × ${money(u.amount / u.count)})`} amount={money(u.amount)} />
            ))}
            <Line name={`Airport & security fee (${ticket.seats.length} × ${money(ticket.seats[0]?.service_fee ?? 0)})`} amount={money(r.fees)} />
            <Line
              name={r.excessKg > 0 ? `Excess baggage (${r.excessKg} kg over the free 20 kg per seat)` : "Baggage (20 kg per seat included)"}
              amount={money(r.baggageFee)}
            />
            <div className="flex items-baseline justify-between border-t border-slate-200 dark:border-slate-800 pt-3 mt-3">
              <dt className="font-bold">Total paid</dt>
              <dd className="font-mono text-2xl font-black text-blue-600 dark:text-blue-400">{money(r.total)}</dd>
            </div>
            {r.wallet > 0 && (
              <>
                <Line name="Paid from SkyTrust Wallet" amount={money(r.wallet)} />
                <Line name="Paid by card" amount={money(r.card)} />
              </>
            )}
          </dl>
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">Demo payment. No card was charged.</p>
        </section>

        {/* ================= BEFORE YOU FLY ================= */}
        <section aria-label="Before you fly" className="grid gap-4 sm:grid-cols-2 print:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <p className="flex items-center gap-2 text-sm font-semibold">
              <Luggage className="h-4 w-4 text-blue-600 dark:text-blue-400" /> Bag drop
            </p>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Counters open 3 hours before departure and close 60 minutes before. {r.excessKg > 0 ? `Your excess baggage (${r.excessKg} kg) is already paid.` : "20 kg per seat is included."}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <p className="flex items-center gap-2 text-sm font-semibold">
              <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" /> Passport
            </p>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Bring the passport used for this booking. Boarding starts {BOARDING_OPENS_MIN} minutes before departure.
            </p>
          </div>
        </section>
      </main>

      <SiteFooter className="print:hidden" />
    </div>
  );
}

function Line({ name, amount }: { name: string; amount: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-slate-600 dark:text-slate-400">{name}</dt>
      <dd className="font-mono">{amount}</dd>
    </div>
  );
}

/* =========================================================================
   LOADER: only ever show a pass for a real, confirmed booking
========================================================================= */
function flightIdFromUrl(): number | null {
  const pathMatch = window.location.pathname.match(/\/ticket\/(\d+)/);
  const raw = pathMatch?.[1] ?? new URLSearchParams(window.location.search).get("flight_id");
  const id = raw ? parseInt(raw, 10) : NaN;
  return Number.isInteger(id) && id > 0 ? id : null;
}

export default function BoardingPassReceiptPage() {
  useDocumentTitle("Boarding pass · SkyTrust Airlines");
  const go = useGo();
  const flightId = useMemo(() => flightIdFromUrl(), []);
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [error, setError] = useState<string | null>(flightId ? null : "No flight was selected.");

  useEffect(() => {
    if (!flightId) return;
    let alive = true;
    (async () => {
      try {
        const res = await apiFetch(`/api/view-ticket/${flightId}`);
        const json = await res.json().catch(() => ({}));
        if (!alive) return;
        if (res.status === 401) {
          go(`/login?redirect=${encodeURIComponent(window.location.pathname)}`, { replace: true });
        } else if (res.status === 404) {
          setError("You have no confirmed seats on this flight. Cancelled bookings don't have a boarding pass.");
        } else if (!res.ok || !json?.data) {
          setError(json.error || "We couldn't load your boarding pass. Please try again.");
        } else {
          setTicket({ ...json.data, base_fare: Number(json.data.base_fare) });
        }
      } catch {
        if (alive) setError("We couldn't reach the server. Check your connection and try again.");
      }
    })();
    return () => {
      alive = false;
    };
  }, [flightId, go]);

  if (ticket) return <BoardingPassView ticket={ticket} />;

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] dark:bg-[#0B0F19] px-4">
      {error ? (
        <div className="max-w-md w-full rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900 p-8 text-center shadow-xl">
          <h1 className="text-lg font-bold text-slate-900 dark:text-white">Boarding pass unavailable</h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{error}</p>
          <a href="/trips" className="mt-6 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">
            Go to My trips
          </a>
        </div>
      ) : (
        <Loader2 className="h-6 w-6 animate-spin text-blue-600" aria-label="Loading boarding pass" />
      )}
    </div>
  );
}
