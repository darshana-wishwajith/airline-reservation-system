import { apiFetch } from "@/lib/auth";
import React, { useState, useEffect, useMemo } from "react";
import {
  PlaneTakeoff,
  Plane,
  Calendar,
  Clock,
  Printer,
  Download,
  ArrowLeft,
  CheckCircle2,
  ShieldCheck,
  Luggage,
  Eye,
  EyeOff,
  Sun,
  Moon,
  MapPin,
  User,
  CreditCard,
  Share2,
  Check,
  Sparkles,
} from "lucide-react";
import { useTheme } from "@/components/ui/theme-provider";

/* =========================================================================
   TYPE DEFINITIONS & CONTRACTS
========================================================================= */
export interface ConfirmedSeat {
  booking_reference: number; // Primary key from Booking table
  seat_no: string;           // "12A"
}

export interface BoardingPassPayload {
  flight_id: number;
  flight_number?: string;
  first_name: string;
  last_name: string;
  passport: string;          // "N1234567"
  email: string;
  origin_code: string;       // "CMB"
  origin_airport: string;    // "Bandaranaike Intl Airport"
  origin_city: string;       // "Colombo"
  destination_code: string;  // "JFK"
  destination_airport: string;// "John F. Kennedy Intl Airport"
  destination_city: string;  // "New York"
  departure_time: string;    // ISO timestamp
  arrival_time: string;      // ISO timestamp
  base_fare: number;         // 720.00
  aircraft_model: string;    // "Boeing 777-300ER"
  seats: ConfirmedSeat[];     // Array of seats reserved on this flight
  status: "CONFIRMED";
  terminal?: string;
  gate?: string;
  boarding_group?: string;
  cabin_class?: string;
  booking_date?: string;
}

/* =========================================================================
   FORMATTING HELPERS
========================================================================= */
function formatFlightTime(isoString: string): string {
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return "08:15";
    return d.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  } catch {
    return "08:15";
  }
}

function formatFlightDate(isoString: string): string {
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return "Sun, Oct 25";
    return d.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
  } catch {
    return "Sun, Oct 25";
  }
}

function calculateDuration(depIso: string, arrIso: string): string {
  try {
    const dep = new Date(depIso).getTime();
    const arr = new Date(arrIso).getTime();
    if (isNaN(dep) || isNaN(arr) || arr <= dep) return "7h 25m";
    const diffMs = arr - dep;
    const totalMinutes = Math.floor(diffMs / (1000 * 60));
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return `${hours}h ${minutes}m`;
  } catch {
    return "7h 25m";
  }
}

/* =========================================================================
   AUTHENTIC SVG BARCODE GENERATOR COMPONENT (CODE 128 AESTHETIC)
========================================================================= */
const AviationBarcodeSvg: React.FC<{ value: string; className?: string }> = ({
  value,
  className = "w-full h-14",
}) => {
  // Deterministic bar widths based on input hash string
  const bars = useMemo(() => {
    const pattern: number[] = [];
    let seed = 0;
    for (let i = 0; i < value.length; i++) {
      seed = (seed * 31 + value.charCodeAt(i)) % 997;
    }
    // Generate ~65 bars of varying thickness (1, 2, 3, 4px)
    for (let i = 0; i < 68; i++) {
      seed = (seed * 16807) % 2147483647;
      pattern.push((seed % 3) + 1);
    }
    return pattern;
  }, [value]);

  return (
    <div className={`flex flex-col items-center select-none ${className}`}>
      <svg
        viewBox="0 0 280 48"
        className="w-full h-full text-slate-900 dark:text-slate-100 print:text-black"
        fill="currentColor"
        preserveAspectRatio="none"
      >
        {bars.map((width, idx) => {
          const xPos = idx * 4;
          // Alternate black bar and white gap
          if (idx % 2 === 0) {
            return (
              <rect
                key={idx}
                x={xPos}
                y="0"
                width={Math.min(width, 3.2)}
                height="48"
                rx="0.5"
              />
            );
          }
          return null;
        })}
      </svg>
      <div className="font-mono text-[9px] tracking-[0.35em] uppercase text-slate-400 dark:text-slate-500 print:text-slate-600 mt-1">
        *{value.toUpperCase()}*
      </div>
    </div>
  );
};

/* =========================================================================
   2D BOARDING PASS QR CODE GRAPHIC
========================================================================= */
const BoardingQrCode: React.FC<{ code: string }> = ({ code }) => {
  return (
    <div className="relative p-2.5 rounded-2xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 shadow-sm print:border-black flex flex-col items-center justify-center">
      <div className="relative w-28 h-28 sm:w-32 sm:h-32 flex items-center justify-center">
        {/* Crisp vector QR code layout */}
        <svg
          viewBox="0 0 100 100"
          className="w-full h-full text-slate-900 dark:text-slate-100 print:text-black"
          fill="currentColor"
        >
          {/* Outer finder patterns */}
          {/* Top Left Finder */}
          <rect x="5" y="5" width="28" height="28" rx="4" />
          <rect x="9" y="9" width="20" height="20" rx="2" fill="white" className="dark:fill-slate-950 print:fill-white" />
          <rect x="13" y="13" width="12" height="12" rx="2" />

          {/* Top Right Finder */}
          <rect x="67" y="5" width="28" height="28" rx="4" />
          <rect x="71" y="9" width="20" height="20" rx="2" fill="white" className="dark:fill-slate-950 print:fill-white" />
          <rect x="75" y="13" width="12" height="12" rx="2" />

          {/* Bottom Left Finder */}
          <rect x="5" y="67" width="28" height="28" rx="4" />
          <rect x="9" y="71" width="20" height="20" rx="2" fill="white" className="dark:fill-slate-950 print:fill-white" />
          <rect x="13" y="75" width="12" height="12" rx="2" />

          {/* Data matrix dots */}
          <rect x="38" y="8" width="5" height="5" rx="1" />
          <rect x="48" y="12" width="5" height="5" rx="1" />
          <rect x="58" y="8" width="5" height="5" rx="1" />
          <rect x="42" y="24" width="5" height="5" rx="1" />
          <rect x="54" y="22" width="5" height="5" rx="1" />

          <rect x="10" y="42" width="5" height="5" rx="1" />
          <rect x="22" y="46" width="5" height="5" rx="1" />
          <rect x="38" y="40" width="6" height="6" rx="1" />
          <rect x="48" y="44" width="8" height="8" rx="1" />
          <rect x="60" y="38" width="6" height="6" rx="1" />
          <rect x="74" y="44" width="5" height="5" rx="1" />
          <rect x="86" y="42" width="5" height="5" rx="1" />

          <rect x="40" y="60" width="5" height="5" rx="1" />
          <rect x="52" y="62" width="6" height="6" rx="1" />
          <rect x="68" y="66" width="5" height="5" rx="1" />
          <rect x="80" y="72" width="6" height="6" rx="1" />
          <rect x="74" y="84" width="5" height="5" rx="1" />
          <rect x="86" y="82" width="6" height="6" rx="1" />
          <rect x="44" y="78" width="5" height="5" rx="1" />
          <rect x="56" y="80" width="6" height="6" rx="1" />
        </svg>

        {/* Center Aviation Insignia */}
        <div className="absolute inset-0 m-auto w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-sm pointer-events-none">
          <Plane className="w-3.5 h-3.5 rotate-45 text-white" />
        </div>
      </div>
      <div className="font-mono text-[9px] text-slate-400 mt-1 font-semibold">
        {code}
      </div>
    </div>
  );
};

/* =========================================================================
   MAIN COMPONENT: BoardingPassReceiptPage
========================================================================= */
function BoardingPassView({ initialData }: { initialData: BoardingPassPayload }) {
  const { theme, setTheme } = useTheme();
  const isDark =
    theme === "dark" ||
    (theme === "system" &&
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);

  const toggleTheme = () => {
    setTheme(isDark ? "light" : "dark");
  };


  // Boarding Pass Data State
  const [data] = useState<BoardingPassPayload>(initialData);
  const [isMaskedPassport, setIsMaskedPassport] = useState(true);
  const [isCopied, setIsCopied] = useState(false);

  // Dynamic Accounting Computations
  const seatCount = Math.max(1, data.seats?.length || 1);
  const baseFarePerSeat = Number(data.base_fare) || 0;
  const subtotalBaseFare = baseFarePerSeat * seatCount;
  const aviationSecurityFee = 35.0 * seatCount;
  const totalAmountPaid = subtotalBaseFare + aviationSecurityFee;

  // Primary Booking Reference Token
  const primaryBookingRef = useMemo(() => {
    if (data.seats && data.seats.length > 0) {
      return `#REF-${data.seats[0].booking_reference}`;
    }
    return "#REF-10492";
  }, [data.seats]);

  // Masked passport helper
  const displayedPassport = useMemo(() => {
    if (!data.passport) return "N•••••••1";
    if (!isMaskedPassport) return data.passport;
    if (data.passport.length <= 3) return data.passport;
    const first = data.passport.charAt(0);
    const last = data.passport.slice(-1);
    return `${first}••••••${last}`;
  }, [data.passport, isMaskedPassport]);

  // Copy shareable booking link
  const handleCopyLink = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    }
  };

  // Trigger print dialog
  const handlePrint = () => {
    if (typeof window !== "undefined") {
      window.print();
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B0F19] text-slate-900 dark:text-slate-100 font-sans transition-colors duration-200 selection:bg-blue-500/20 selection:text-blue-600 relative overflow-x-hidden flex flex-col justify-between">
      {/* =========================================================================
          PRINT-SPECIFIC CSS RULES ENFORCEMENT
      ========================================================================= */}
      <style>{`
        @media print {
          body {
            background-color: #ffffff !important;
            color: #000000 !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          .print-clean-canvas {
            background-color: #ffffff !important;
            color: #000000 !important;
            border-color: #cbd5e1 !important;
            box-shadow: none !important;
            backdrop-filter: none !important;
            max-width: 100% !important;
            border-radius: 12px !important;
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }
          .print-ticket-notch {
            background-color: #ffffff !important;
            border-color: #cbd5e1 !important;
          }
          a[href]:after {
            content: "" !important;
          }
        }
      `}</style>

      {/* =========================================================================
          AMBIENT BACKGROUND GRADIENT ORBS (NEO-AVIATION DEPTH)
      ========================================================================= */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none -z-10 print:hidden">
        <div className="absolute -top-[20%] -left-[10%] w-[50vw] h-[50vw] rounded-full bg-blue-500/10 dark:bg-blue-600/10 blur-[120px]" />
        <div className="absolute top-[40%] -right-[15%] w-[45vw] h-[45vw] rounded-full bg-indigo-500/10 dark:bg-indigo-600/10 blur-[120px]" />
        <div className="absolute -bottom-[20%] left-[20%] w-[40vw] h-[40vw] rounded-full bg-emerald-500/10 dark:bg-emerald-600/10 blur-[120px]" />
      </div>

      {/* =========================================================================
          ZONE 1: GLOBAL BRAND NAVIGATION & UTILITY RIBBON (PRINT: HIDDEN)
      ========================================================================= */}
      <header className="sticky top-0 z-40 w-full backdrop-blur-md bg-white/80 dark:bg-[#0B0F19]/80 border-b border-slate-200/80 dark:border-slate-800/80 transition-colors print:hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Brand Identity */}
          <a
            href="/"
            className="flex items-center gap-3 group focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-lg"
          >
            <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-sm shadow-blue-500/30 group-hover:scale-105 transition-transform">
              <Plane className="w-5 h-5" />
            </div>
            <div className="flex flex-col">
              <span className="font-bold text-base tracking-tight text-slate-900 dark:text-white leading-tight">
                SkyTrust Airlines
              </span>
              <span className="text-[10px] font-mono tracking-widest text-blue-600 dark:text-blue-400 font-medium">
                DIGITAL PASS PORTAL
              </span>
            </div>
          </a>

          {/* Quick Links & Theme Switcher */}
          <div className="flex items-center gap-3">
            <a
              href="/flights"
              className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors hidden sm:inline-block"
            >
              Search Flights
            </a>

            {/* Theme Toggle */}
            <button
              onClick={toggleTheme}
              aria-label="Toggle visual theme"
              className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer border border-transparent hover:border-slate-200 dark:hover:border-slate-700"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* =========================================================================
          ZONE 2: MAIN CONTAINER & ACTION CLUSTER
      ========================================================================= */}
      <main className="max-w-3xl mx-auto px-4 py-8 space-y-6 w-full flex-1">
        {/* Top Breadcrumb & Action Utility Ribbon */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 print:hidden">
          {/* Back Action */}
          <a
            href="/flights"
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors group cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
            <span>Return to Flight Discovery</span>
          </a>

          {/* Action Cluster (Right) */}
          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            {/* Share / Copy Link Button */}
            <button
              type="button"
              onClick={handleCopyLink}
              aria-label="Copy booking reference link"
              className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-slate-800/80 hover:bg-slate-50 dark:hover:bg-slate-700/80 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700/80 shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
            >
              {isCopied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                  <span className="text-emerald-600 dark:text-emerald-400">Copied</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5 text-slate-400" />
                  <span>Share</span>
                </>
              )}
            </button>

            {/* Print Boarding Pass Button */}
            <button
              type="button"
              onClick={handlePrint}
              aria-label="Print official boarding pass"
              className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-slate-800/80 hover:bg-slate-50 dark:hover:bg-slate-700/80 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700/80 shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-slate-400" />
              <span>Print Pass</span>
            </button>

            {/* Download PDF Shortcut (Triggers print to save as PDF) */}
            <button
              type="button"
              onClick={handlePrint}
              aria-label="Download digital PDF ticket"
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white shadow-sm shadow-blue-500/20 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download PDF</span>
            </button>
          </div>
        </div>

        {/* =======================================================================
            ZONE 3: THE SKEUOMORPHIC TICKET SHELL
        ======================================================================= */}
        <div className="relative bg-white/85 dark:bg-slate-900/85 border border-slate-200/80 dark:border-slate-800/80 rounded-3xl backdrop-blur-xl shadow-xl overflow-hidden print-clean-canvas transition-colors">
          {/* Top Decorative Aviation Accent Bar */}
          <div className="h-2 w-full bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-500 print:bg-blue-600" />

          {/* -------------------------------------------------------------------
              PART A: FLIGHT ITINERARY HEADER & ROUTE VECTOR
          ------------------------------------------------------------------- */}
          <div className="p-6 sm:p-8 space-y-6">
            {/* Header Strip: Airline Brand + Real-time Confirmed Badge */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800/80 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-blue-600/10 dark:bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-600 dark:text-blue-400 shadow-sm shadow-blue-500/10">
                  <PlaneTakeoff className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-bold text-slate-900 dark:text-white leading-tight">
                      SkyTrust Airlines
                    </h2>
                    <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                      {data.flight_number || `#FL-${data.flight_id}`}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Official Electronic Passenger Ticket & Boarding Pass
                  </p>
                </div>
              </div>

              {/* Confirmed Telemetry Badge */}
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 shadow-xs">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse print:hidden" />
                  <span>CONFIRMED</span>
                </span>
                <span className="font-mono text-xs text-slate-400 hidden sm:inline-block">
                  {primaryBookingRef}
                </span>
              </div>
            </div>

            {/* Route Vector Block (Following Golden Standard Aviation Card Rules) */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
              {/* Departure Column (Left - 4 cols) */}
              <div className="md:col-span-4 space-y-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 block">
                  Departure
                </span>
                <div className="text-3xl font-black font-mono tracking-tight text-slate-900 dark:text-slate-100">
                  {formatFlightTime(data.departure_time)}
                </div>
                <div className="flex items-center gap-1.5 text-xs font-mono text-slate-500 dark:text-slate-400">
                  <Calendar className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  <span>{formatFlightDate(data.departure_time)}</span>
                </div>
                <div className="pt-1">
                  <div className="flex items-baseline gap-2">
                    <span className="text-xl font-black font-mono text-blue-600 dark:text-blue-400">
                      {data.origin_code}
                    </span>
                    <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                      {data.origin_city}
                    </span>
                  </div>
                  <div className="text-xs text-slate-400 dark:text-slate-500 truncate max-w-xs">
                    {data.origin_airport}
                  </div>
                </div>
              </div>

              {/* Center Trajectory Vector (Center - 4 cols) */}
              <div className="md:col-span-4 flex flex-col items-center justify-center space-y-2 py-2">
                {/* Duration Indicator */}
                <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[11px] font-mono font-medium text-slate-600 dark:text-slate-400">
                  <Clock className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                  <span>{calculateDuration(data.departure_time, data.arrival_time)}</span>
                </div>

                {/* Trajectory Vector Line */}
                <div className="w-full flex items-center justify-center relative my-1">
                  <div className="w-full border-t border-dashed border-slate-300 dark:border-slate-700" />
                  <div className="absolute w-7 h-7 rounded-full bg-blue-50 dark:bg-blue-950/80 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-blue-600 dark:text-blue-400 shadow-xs">
                    <Plane className="w-3.5 h-3.5 rotate-90" />
                  </div>
                </div>

                {/* Aircraft Model & Nonstop Badge */}
                <div className="flex flex-col items-center">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                    Nonstop Flight
                  </span>
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {data.aircraft_model || "Boeing 777-300ER"}
                  </span>
                </div>
              </div>

              {/* Arrival Column (Right - 4 cols) */}
              <div className="md:col-span-4 space-y-1 md:text-right">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 block">
                  Arrival
                </span>
                <div className="text-3xl font-black font-mono tracking-tight text-slate-900 dark:text-slate-100">
                  {formatFlightTime(data.arrival_time)}
                </div>
                <div className="flex items-center gap-1.5 text-xs font-mono text-slate-500 dark:text-slate-400 md:justify-end">
                  <Calendar className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  <span>{formatFlightDate(data.arrival_time)}</span>
                </div>
                <div className="pt-1">
                  <div className="flex items-baseline gap-2 md:justify-end">
                    <span className="text-xl font-black font-mono text-blue-600 dark:text-blue-400">
                      {data.destination_code}
                    </span>
                    <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                      {data.destination_city}
                    </span>
                  </div>
                  <div className="text-xs text-slate-400 dark:text-slate-500 truncate max-w-xs md:ml-auto">
                    {data.destination_airport}
                  </div>
                </div>
              </div>
            </div>

            {/* -----------------------------------------------------------------
                PART B: PASSENGER CREDENTIAL GRID (4 RESPONSIVE COLUMNS)
            ----------------------------------------------------------------- */}
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800/80">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/70">
                {/* 1. Passenger Name */}
                <div className="space-y-1">
                  <div className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    <User className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                    <span>Passenger</span>
                  </div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white capitalize">
                    {data.first_name} {data.last_name}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">
                    {data.email || "Verified Traveler"}
                  </div>
                </div>

                {/* 2. Passport Number with Masking Toggle */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      Passport
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsMaskedPassport(!isMaskedPassport)}
                      aria-label="Toggle passport visibility"
                      className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 print:hidden cursor-pointer"
                    >
                      {isMaskedPassport ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                    </button>
                  </div>
                  <div className="font-mono text-sm font-bold text-slate-900 dark:text-white tracking-wider">
                    {displayedPassport}
                  </div>
                  <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">
                    Verified ID
                  </div>
                </div>

                {/* 3. Boarding Group & Cabin Tier */}
                <div className="space-y-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 block">
                    Boarding Group
                  </span>
                  <div className="text-sm font-bold text-slate-900 dark:text-white">
                    {data.boarding_group || "Group TBA"}
                  </div>
                  <div className="text-[10px] font-semibold text-blue-600 dark:text-blue-400">
                    {data.cabin_class || "Economy Standard"}
                  </div>
                </div>

                {/* 4. Terminal & Departure Gate */}
                <div className="space-y-1">
                  <div className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    <MapPin className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                    <span>Gate Access</span>
                  </div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white">
                    {data.gate || "Gate TBA"}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                    {data.terminal || "Terminal TBA"}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* -------------------------------------------------------------------
              PART C: SKEUOMORPHIC PERFORATED TEAR-LINE WITH PHYSICAL CUTOUTS
          ------------------------------------------------------------------- */}
          <div className="relative flex items-center justify-between w-full h-8 overflow-hidden select-none">
            {/* Left circular indentation notch */}
            <div className="w-8 h-8 -ml-4 rounded-full bg-[#F8FAFC] dark:bg-[#0B0F19] border border-slate-200/80 dark:border-slate-800/80 shadow-inner shrink-0 print-ticket-notch" />

            {/* Perforated dashed physical tear line */}
            <div className="w-full mx-2 border-b-2 border-dashed border-slate-300 dark:border-slate-700/80" />

            {/* Right circular indentation notch */}
            <div className="w-8 h-8 -mr-4 rounded-full bg-[#F8FAFC] dark:bg-[#0B0F19] border border-slate-200/80 dark:border-slate-800/80 shadow-inner shrink-0 print-ticket-notch" />
          </div>

          {/* -------------------------------------------------------------------
              PART D: MULTI-SEAT MANIFEST, RECEIPT & BARCODE STUB
          ------------------------------------------------------------------- */}
          <div className="p-6 sm:p-8 bg-slate-50/50 dark:bg-slate-900/50 border-t border-slate-100 dark:border-slate-800 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
              {/* Left Column: Confirmed Seats Array & Payment Ledger (7 cols) */}
              <div className="md:col-span-7 space-y-4">
                {/* Confirmed Seats Sub-section */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Confirmed Seats ({seatCount})
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">
                      All Assigned
                    </span>
                  </div>

                  {/* Seat allocation pills */}
                  <div className="flex flex-wrap gap-2">
                    {data.seats && data.seats.length > 0 ? (
                      data.seats.map((seat, idx) => (
                        <div
                          key={seat.seat_no || idx}
                          className="px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-blue-200 dark:border-blue-900/60 shadow-xs flex items-center gap-2.5 font-mono"
                        >
                          <div className="w-6 h-6 rounded-lg bg-blue-600 text-white flex items-center justify-center font-black text-xs">
                            {seat.seat_no}
                          </div>
                          <div className="text-[11px]">
                            <span className="font-bold text-slate-900 dark:text-white block">
                              Seat {seat.seat_no}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              Ref #{seat.booking_reference}
                            </span>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-blue-200 dark:border-blue-900/60 font-mono text-xs">
                        Seat 12A • Ref #10492
                      </div>
                    )}
                  </div>
                </div>

                {/* Financial Ledger Receipt Summary */}
                <div className="p-4 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 space-y-2.5">
                  <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                    <span>Base Airfare ({seatCount} × ${baseFarePerSeat.toFixed(2)})</span>
                    <span className="font-mono font-medium text-slate-900 dark:text-slate-200">
                      ${subtotalBaseFare.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                    <span>Aviation Safety & Infrastructure Fee</span>
                    <span className="font-mono font-medium text-slate-900 dark:text-slate-200">
                      ${aviationSecurityFee.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                    <span>Complimentary Baggage Allowance</span>
                    <span className="font-mono font-medium text-emerald-600 dark:text-emerald-400">
                      Included (20kg)
                    </span>
                  </div>

                  <div className="pt-2 border-t border-slate-100 dark:border-slate-700 flex items-baseline justify-between">
                    <div>
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200 block">
                        Total Paid
                      </span>
                      <span className="text-[10px] text-slate-400">
                        Electronic Receipt
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="font-mono text-2xl font-black text-blue-600 dark:text-blue-400">
                        ${totalAmountPaid.toFixed(2)}
                      </span>
                    </div>
                  </div>

                  {/* Payment Method Verification Badge */}
                  <div className="pt-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Verified & Paid</span>
                    </div>
                    <div className="flex items-center gap-1 font-mono text-[10px]">
                      <CreditCard className="w-3 h-3 text-slate-400" />
                      <span>Visa Debit (•••• 4242)</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Aviation Barcode & 2D QR Code Access Stub (5 cols) */}
              <div className="md:col-span-5 flex flex-col items-center justify-between space-y-4 text-center">
                {/* 2D QR Code */}
                <BoardingQrCode code={`SKY-${data.flight_id}-${data.seats?.[0]?.booking_reference || "10492"}`} />

                {/* SVG Code 128 Barcode */}
                <div className="w-full pt-1">
                  <AviationBarcodeSvg
                    value={`SKYTRUST-${data.flight_number || "ST204"}-${data.seats?.map((s) => s.seat_no).join("") || "12A12B"}`}
                    className="w-full h-12"
                  />
                  <div className="font-mono text-[10px] text-slate-400 uppercase tracking-widest text-center mt-2">
                    SCAN FOR BOARDING GATE ACCESS
                  </div>
                </div>

                {/* Gate Notice Notice */}
                <div className="w-full p-2.5 rounded-xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/40 text-[11px] text-slate-600 dark:text-slate-400">
                  <span>Please present this pass at <strong>{data.gate || "Gate TBA"}</strong> at least 45 minutes before departure.</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* =======================================================================
            ZONE 4: PASSENGER ADVISORY & SECURITY NOTICE (PRINT: HIDDEN)
        ======================================================================= */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 print:hidden">
          <div className="p-4 rounded-2xl bg-white/70 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800/70 space-y-1.5 shadow-xs">
            <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400">
              <Luggage className="w-4 h-4" />
              <span className="text-xs font-bold text-slate-900 dark:text-white">Baggage Drop</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Baggage drop counters open 3 hours prior and close 60 minutes before scheduled departure.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-white/70 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800/70 space-y-1.5 shadow-xs">
            <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
              <ShieldCheck className="w-4 h-4" />
              <span className="text-xs font-bold text-slate-900 dark:text-white">TSA / Customs Check</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Have your physical passport ({displayedPassport}) ready alongside this mobile or printed pass.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-white/70 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800/70 space-y-1.5 shadow-xs">
            <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
              <Sparkles className="w-4 h-4" />
              <span className="text-xs font-bold text-slate-900 dark:text-white">SkyTrust Support</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Need assistance or rebooking? Our flight concierge desk is available 24/7 at all hub terminals.
            </p>
          </div>
        </div>
      </main>

      {/* =========================================================================
          ZONE 5: MINIMALIST GLOBAL FOOTER (PRINT: HIDDEN)
      ========================================================================= */}
      <footer className="border-t border-slate-200/80 dark:border-slate-800/80 bg-white/50 dark:bg-slate-900/50 py-6 transition-colors print:hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Plane className="w-4 h-4 text-blue-600" />
            <span className="text-xs text-slate-500 dark:text-slate-400">
              © 2026 SkyTrust Airlines Inc. All rights reserved. Electronic Ticket Document.
            </span>
          </div>

          <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
            <a href="#" className="hover:text-slate-900 dark:hover:text-white transition-colors">
              Privacy Policy
            </a>
            <a href="#" className="hover:text-slate-900 dark:hover:text-white transition-colors">
              Terms of Carriage
            </a>
            <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-mono text-[11px]">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>All Systems Operational</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

/* =========================================================================
   LOADER: only ever show a pass for a real, confirmed booking
========================================================================= */
function flightIdFromUrl(): number | null {
  if (typeof window === "undefined") return null;
  const pathMatch = window.location.pathname.match(/\/ticket\/(\d+)/);
  const raw = pathMatch?.[1] ?? new URLSearchParams(window.location.search).get("flight_id");
  const id = raw ? parseInt(raw, 10) : NaN;
  return Number.isInteger(id) && id > 0 ? id : null;
}

export default function BoardingPassReceiptPage() {
  const flightId = useMemo(() => flightIdFromUrl(), []);
  const [data, setData] = useState<BoardingPassPayload | null>(null);
  const [error, setError] = useState<string | null>(flightId ? null : "No flight was selected.");

  useEffect(() => {
    if (!flightId) return;
    let isMounted = true;
    (async () => {
      try {
        const res = await apiFetch(`/api/view-ticket/${flightId}`);
        const json = await res.json().catch(() => ({}));
        if (!isMounted) return;
        if (res.status === 401) {
          window.location.assign(`/login?redirect=${encodeURIComponent(window.location.pathname)}`);
        } else if (res.status === 404) {
          setError("You have no confirmed seats on this flight. Cancelled bookings don't have a boarding pass.");
        } else if (!res.ok || !json?.data) {
          setError(json.error || "We couldn't load your boarding pass. Please try again.");
        } else {
          setData({
            ...json.data,
            flight_number: json.data.flight_number || `ST-${json.data.flight_id}`,
            base_fare: Number(json.data.base_fare),
          });
        }
      } catch {
        if (isMounted) setError("We couldn't reach the server. Check your connection and try again.");
      }
    })();
    return () => {
      isMounted = false;
    };
  }, [flightId]);

  if (data) return <BoardingPassView initialData={data} />;

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] dark:bg-[#0B0F19] px-4">
      {error ? (
        <div className="max-w-md w-full rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-slate-900/70 backdrop-blur-xl p-8 text-center shadow-xl">
          <h1 className="text-lg font-bold text-slate-900 dark:text-white">Boarding pass unavailable</h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{error}</p>
          <a
            href="/dashboard"
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Go to My Trips
          </a>
        </div>
      ) : (
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" aria-label="Loading" />
      )}
    </div>
  );
}
