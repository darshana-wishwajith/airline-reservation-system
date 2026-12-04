import QRCode from "qrcode";

/* =========================================================================
   Boarding pass data (GET /api/view-ticket/:flight_id) and helpers shared
   by the ticket page and the PDF download.
========================================================================= */

export interface TicketSeat {
  booking_reference: number;
  seat_no: string;
  cabin_code: string | null;
  cabin_name: string | null;
  boarding_group: number | null;
  fare: number;
  cabin_surcharge: number;
  service_fee: number;
  baggage_kg: number;
  baggage_fee: number;
  total_price: number;
}

export interface Ticket {
  flight_id: number;
  first_name: string;
  last_name: string;
  passport: string | null;
  email: string;
  origin_code: string;
  origin_airport: string;
  origin_city: string;
  destination_code: string;
  destination_airport: string;
  destination_city: string;
  departure_time: string;
  arrival_time: string;
  base_fare: number;
  aircraft_model: string;
  status: string;
  booking_date: string;
  seats: TicketSeat[];
  total_paid: number;
  /** Part of the total paid from wallet credit (refunds) */
  wallet_paid?: number;
}

/** Boarding opens 45 minutes before departure; the gate closes 20 minutes before. */
export const BOARDING_OPENS_MIN = 45;
export const GATE_CLOSES_MIN = 20;

// Schedule times are stored and shown in UTC across the whole app.
const utc = (iso: string, opts: Intl.DateTimeFormatOptions) =>
  new Date(iso).toLocaleString("en-US", { ...opts, timeZone: "UTC" });

export const timeOf = (iso: string) => utc(iso, { hour: "2-digit", minute: "2-digit", hour12: false });
export const dateOf = (iso: string) => utc(iso, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
export const longDateOf = (iso: string) => utc(iso, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
export const minutesBefore = (iso: string, minutes: number) =>
  new Date(new Date(iso).getTime() - minutes * 60_000).toISOString();

export function duration(depIso: string, arrIso: string) {
  const mins = Math.round((new Date(arrIso).getTime() - new Date(depIso).getTime()) / 60_000);
  if (!Number.isFinite(mins) || mins <= 0) return "";
  return `${Math.floor(mins / 60)}h ${String(mins % 60).padStart(2, "0")}m`;
}

export const money = (n: number) =>
  `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const flightNumber = (t: Pick<Ticket, "flight_id">) => `ST-${t.flight_id}`;

export function maskPassport(passport: string | null) {
  if (!passport) return "Not on file";
  if (passport.length <= 3) return passport;
  return `${passport.slice(0, 1)}${"•".repeat(Math.max(3, passport.length - 3))}${passport.slice(-2)}`;
}

/** Highest-priority boarding group among the seats (1 = First boards first). */
export function boardingGroup(t: Ticket) {
  const groups = t.seats.map((s) => s.boarding_group).filter((g): g is number => g != null);
  return groups.length ? Math.min(...groups) : null;
}

/** Totals for the receipt, from the prices stored with each booking. */
export function receipt(t: Ticket) {
  const sum = (pick: (s: TicketSeat) => number) => t.seats.reduce((n, s) => n + pick(s), 0);
  const upgrades = new Map<string, { count: number; amount: number }>();
  for (const s of t.seats) {
    if (s.cabin_surcharge > 0) {
      const name = s.cabin_name ?? "Cabin";
      const row = upgrades.get(name) ?? { count: 0, amount: 0 };
      upgrades.set(name, { count: row.count + 1, amount: row.amount + s.cabin_surcharge });
    }
  }
  return {
    fares: sum((s) => s.fare),
    upgrades: [...upgrades.entries()].map(([name, v]) => ({ name, ...v })),
    fees: sum((s) => s.service_fee),
    baggageFee: sum((s) => s.baggage_fee),
    excessKg: sum((s) => Math.max(0, s.baggage_kg - 20)),
    total: sum((s) => s.total_price),
    wallet: Number(t.wallet_paid ?? 0),
    card: Math.max(0, sum((s) => s.total_price) - Number(t.wallet_paid ?? 0)),
  };
}

/** What the gate scanner reads: flight, route, date, seats, references and name. */
export function qrPayload(t: Ticket) {
  return [
    "SKYTRUST",
    flightNumber(t),
    `${t.origin_code}-${t.destination_code}`,
    new Date(t.departure_time).toISOString().slice(0, 16) + "Z",
    t.seats.map((s) => s.seat_no).join(","),
    t.seats.map((s) => s.booking_reference).join(","),
    `${t.last_name}/${t.first_name}`.toUpperCase(),
  ].join("|");
}

export function qrDataUrl(t: Ticket, width = 320) {
  return QRCode.toDataURL(qrPayload(t), { errorCorrectionLevel: "M", margin: 1, width, color: { dark: "#0F172A", light: "#FFFFFF" } });
}

/* =========================================================================
   PDF: drawn with jsPDF (real text, prints sharp, A4 portrait)
========================================================================= */

const LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="192" height="192">
<defs><linearGradient id="g" x1="8" y1="4" x2="42" y2="46" gradientUnits="userSpaceOnUse">
<stop offset="0" stop-color="#3B82F6"/><stop offset=".55" stop-color="#2563EB"/><stop offset="1" stop-color="#1E3A8A"/></linearGradient></defs>
<path d="M24 2.6 41.6 8.7c.9.3 1.4 1.1 1.4 2v11.6c0 11-7.6 19.7-18.2 23-.5.2-1.1.2-1.6 0C12.6 42 5 33.3 5 22.3V10.7c0-.9.5-1.7 1.4-2Z" fill="url(#g)"/>
<path d="M11.5 28.2c7.3-.4 14.6-4.8 20.6-13.4l5.2-2.6-1.6 5.3c-6.4 9.5-14.8 13.9-24.2 13.1Z" fill="#fff"/>
<path d="M14.5 35.6c6.6-.5 12.4-3.6 16.9-9.1l1.6 1.9c-4.8 6-11.1 9.2-18.5 9.3Z" fill="#fff" opacity=".7"/></svg>`;

function logoPng(): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 192;
      canvas.getContext("2d")!.drawImage(img, 0, 0, 192, 192);
      resolve(canvas.toDataURL("image/png"));
    };
    img.onerror = reject;
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(LOGO_SVG)}`;
  });
}

export async function downloadTicketPdf(t: Ticket) {
  const [{ jsPDF }, qr, logo] = await Promise.all([import("jspdf"), qrDataUrl(t, 480), logoPng()]);
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const ink = [15, 23, 42] as const;
  const muted = [100, 116, 139] as const;
  const blue = [37, 99, 235] as const;
  const line = [226, 232, 240] as const;
  const L = 15;
  const R = 195;
  const W = R - L;

  const label = (text: string, x: number, y: number, align: "left" | "right" = "left") => {
    doc.setFont("helvetica", "bold").setFontSize(7).setTextColor(...muted);
    doc.text(text.toUpperCase(), x, y, { align, charSpace: 0.3 });
  };
  const value = (text: string, x: number, y: number, size = 10, align: "left" | "right" = "left") => {
    doc.setFont("helvetica", "bold").setFontSize(size).setTextColor(...ink);
    doc.text(text, x, y, { align });
  };

  doc.setProperties({ title: `SkyTrust boarding pass ${flightNumber(t)}`, author: "SkyTrust Airlines" });

  // Header band (the card outline is drawn last, once its height is known)
  doc.setFillColor(...blue).roundedRect(L, 15, W, 24, 4, 4, "F").rect(L, 31, W, 8, "F");
  doc.setFillColor(255, 255, 255).roundedRect(L + 6, 20, 14, 14, 3, 3, "F");
  doc.addImage(logo, "PNG", L + 7, 21, 12, 12, "logo", "FAST");
  doc.setTextColor(255, 255, 255).setFont("helvetica", "bold").setFontSize(15).text("SkyTrust Airlines", L + 24, 26.5);
  doc.setFont("helvetica", "normal").setFontSize(8).text("BOARDING PASS", L + 24, 32, { charSpace: 0.8 });
  doc.setFont("helvetica", "normal").setFontSize(8).text("FLIGHT", R - 6, 24.5, { align: "right", charSpace: 0.6 });
  doc.setFont("courier", "bold").setFontSize(16).text(flightNumber(t), R - 6, 32, { align: "right" });

  // Route
  const y0 = 53;
  doc.setFont("helvetica", "bold").setFontSize(30).setTextColor(...ink).text(t.origin_code, L + 8, y0);
  doc.text(t.destination_code, R - 62, y0, { align: "right" });
  doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(...muted);
  doc.text(`${t.origin_city} · ${t.origin_airport}`, L + 8, y0 + 6, { maxWidth: 52 });
  doc.text(`${t.destination_city} · ${t.destination_airport}`, R - 62, y0 + 6, { align: "right", maxWidth: 52 });
  doc.setDrawColor(...muted).setLineDashPattern([1, 1], 0).line(L + 48, y0 - 4, R - 102, y0 - 4).setLineDashPattern([], 0);
  doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(...muted);
  doc.text(duration(t.departure_time, t.arrival_time), (L + 48 + R - 102) / 2, y0 - 7, { align: "center" });
  doc.text(t.aircraft_model, (L + 48 + R - 102) / 2, y0 + 1, { align: "center" });

  label("Departs", L + 8, y0 + 20);
  value(timeOf(t.departure_time), L + 8, y0 + 27, 16);
  label("Arrives", L + 48, y0 + 20);
  value(timeOf(t.arrival_time), L + 48, y0 + 27, 16);
  label("Date (UTC)", L + 88, y0 + 20);
  value(dateOf(t.departure_time), L + 88, y0 + 27, 11);

  // QR stub
  doc.setDrawColor(...line).setLineDashPattern([1.5, 1.5], 0).line(R - 55, 45, R - 55, 112).setLineDashPattern([], 0);
  doc.addImage(qr, "PNG", R - 47, 46, 40, 40, "qr", "FAST");
  doc.setFont("helvetica", "normal").setFontSize(7).setTextColor(...muted).text("Scan at security and the gate", R - 27, 91, { align: "center" });
  label("Boarding", R - 47, 100);
  value(timeOf(minutesBefore(t.departure_time, BOARDING_OPENS_MIN)), R - 47, 106, 12);
  label("Gate closes", R - 7, 100, "right");
  value(timeOf(minutesBefore(t.departure_time, GATE_CLOSES_MIN)), R - 7, 106, 12, "right");

  // Passenger row
  const py = 98;
  doc.setDrawColor(...line).line(L + 8, py - 8, R - 62, py - 8);
  label("Passenger", L + 8, py);
  value(`${t.first_name} ${t.last_name}`, L + 8, py + 6, 11);
  label("Passport", L + 70, py);
  value(maskPassport(t.passport).replace(/•/g, "*"), L + 70, py + 6, 11);
  const group = boardingGroup(t);
  label("Group", L + 105, py);
  value(group ? String(group) : "-", L + 105, py + 6, 11);

  // Seats table
  let y = 122;
  doc.setDrawColor(...line).line(L + 8, y - 6, R - 8, y - 6);
  label("Seat", L + 8, y);
  label("Cabin", L + 30, y);
  label("Checked baggage", L + 80, y);
  label("Booking ref", R - 8, y, "right");
  y += 7;
  for (const s of t.seats) {
    doc.setFont("courier", "bold").setFontSize(12).setTextColor(...blue).text(s.seat_no, L + 8, y);
    doc.setFont("helvetica", "normal").setFontSize(10).setTextColor(...ink);
    doc.text(s.cabin_name ?? "-", L + 30, y);
    doc.text(`${Number(s.baggage_kg)} kg`, L + 80, y);
    doc.setFont("courier", "normal").text(`#${s.booking_reference}`, R - 8, y, { align: "right" });
    y += 7;
  }

  // Receipt
  const r = receipt(t);
  y += 3;
  doc.setDrawColor(...line).line(L + 8, y - 4, R - 8, y - 4);
  label("Payment", L + 8, y + 2);
  y += 9;
  const row = (name: string, amount: string, bold = false) => {
    doc.setFont("helvetica", bold ? "bold" : "normal").setFontSize(bold ? 11 : 9.5).setTextColor(...(bold ? ink : muted) as [number, number, number]);
    doc.text(name, L + 8, y);
    doc.setFont(bold ? "helvetica" : "courier", bold ? "bold" : "normal").setTextColor(...ink).text(amount, R - 8, y, { align: "right" });
    y += bold ? 8 : 6;
  };
  row(`Air fare (${t.seats.length} × ${money(t.seats[0]?.fare ?? 0)})`, money(r.fares));
  for (const u of r.upgrades) row(`${u.name} upgrade (${u.count} × ${money(u.amount / u.count)})`, money(u.amount));
  row(`Airport & security fee (${t.seats.length} seat${t.seats.length === 1 ? "" : "s"})`, money(r.fees));
  row(r.excessKg > 0 ? `Excess baggage (${r.excessKg} kg)` : "Baggage (20 kg per seat included)", money(r.baggageFee));
  doc.setDrawColor(...line).line(L + 8, y - 3, R - 8, y - 3);
  y += 3;
  row("Total paid", money(r.total), true);
  if (r.wallet > 0) {
    row("Paid from SkyTrust Wallet", money(r.wallet));
    row("Paid by card", money(r.card));
  }
  const cardBottom = y;
  doc.setDrawColor(...line).setLineWidth(0.3).roundedRect(L, 15, W, cardBottom - 15, 4, 4, "S");

  // Footer notes
  doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(...muted);
  const notes = [
    `Booked ${dateOf(t.booking_date)}. All times are in UTC.`,
    `Bag drop closes 60 minutes before departure. Boarding starts ${BOARDING_OPENS_MIN} minutes and the gate closes ${GATE_CLOSES_MIN} minutes before departure.`,
    "Bring the passport used for this booking. Demo booking: no card was charged.",
  ];
  doc.text(notes, L, cardBottom + 9, { maxWidth: W, lineHeightFactor: 1.5 });

  doc.save(`SkyTrust-${flightNumber(t)}-${t.origin_code}-${t.destination_code}-boarding-pass.pdf`);
}
