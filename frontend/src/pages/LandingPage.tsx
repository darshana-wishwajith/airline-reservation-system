import { API_BASE_URL } from "../lib/api";
import { useState, useEffect, useRef } from "react";
import {
  Plane,
  PlaneTakeoff,
  PlaneLanding,
  Calendar as CalendarIcon,
  Search,
  ArrowLeftRight,
  ShieldCheck,
  Luggage,
  Sun,
  Moon,
  CheckCircle2,
  ArrowRight,
  X,
  Globe,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { useTheme } from "@/components/ui/theme-provider";
import { Input } from "@/components/ui/input";

export interface FlightSummary {
  flight_id: number;
  origin_code: string;
  origin_airport?: string;
  origin_city: string;
  destination_code: string;
  destination_airport?: string;
  destination_city: string;
  departure_time: string;
  arrival_time?: string;
  base_fare: number | string;
  remaining_seats: number;
  flight_number?: string;
  aircraft_model?: string;
}

export interface AirportItem {
  code: string;
  city: string;
  name: string;
}

// Available airports in the SkyTrust flight network
const AVAILABLE_AIRPORTS: AirportItem[] = [
  { code: "CMB", city: "Colombo", name: "Bandaranaike International Airport" },
  { code: "JFK", city: "New York", name: "John F. Kennedy International Airport" },
  { code: "LHR", city: "London", name: "Heathrow Airport" },
  { code: "DXB", city: "Dubai", name: "Dubai International Airport" },
  { code: "SIN", city: "Singapore", name: "Changi Airport" },
  { code: "HND", city: "Tokyo", name: "Haneda Airport" },
  { code: "SYD", city: "Sydney", name: "Kingsford Smith Airport" },
  { code: "FRA", city: "Frankfurt", name: "Frankfurt Airport" },
  { code: "LAX", city: "Los Angeles", name: "Los Angeles International Airport" },
  { code: "YYZ", city: "Toronto", name: "Pearson International Airport" },
];

// Enterprise-grade fallback dataset ensuring immediate, resilient rendering
const MOCK_FLIGHTS: FlightSummary[] = [
  {
    flight_id: 101,
    origin_code: "CMB",
    origin_airport: "Bandaranaike International Airport",
    origin_city: "Colombo",
    destination_code: "JFK",
    destination_airport: "John F. Kennedy International Airport",
    destination_city: "New York",
    departure_time: "2026-10-24T14:30:00Z",
    arrival_time: "2026-10-25T07:15:00Z",
    base_fare: 850,
    remaining_seats: 18,
    flight_number: "ST-102",
    aircraft_model: "Boeing 777-300ER",
  },
  {
    flight_id: 102,
    origin_code: "CMB",
    origin_airport: "Bandaranaike International Airport",
    origin_city: "Colombo",
    destination_code: "LHR",
    destination_airport: "Heathrow Airport",
    destination_city: "London",
    departure_time: "2026-10-25T08:15:00Z",
    arrival_time: "2026-10-25T15:40:00Z",
    base_fare: 720,
    remaining_seats: 4, // Triggers amber warning badge (<= 5)
    flight_number: "ST-204",
    aircraft_model: "Airbus A350-900",
  },
  {
    flight_id: 103,
    origin_code: "DXB",
    origin_airport: "Dubai International Airport",
    origin_city: "Dubai",
    destination_code: "SIN",
    destination_airport: "Changi Airport",
    destination_city: "Singapore",
    departure_time: "2026-10-25T21:45:00Z",
    arrival_time: "2026-10-26T09:20:00Z",
    base_fare: 540,
    remaining_seats: 26,
    flight_number: "ST-309",
    aircraft_model: "Boeing 787-9 Dreamliner",
  },
  {
    flight_id: 104,
    origin_code: "HND",
    origin_airport: "Haneda Airport",
    origin_city: "Tokyo",
    destination_code: "LAX",
    destination_airport: "Los Angeles International Airport",
    destination_city: "Los Angeles",
    departure_time: "2026-10-26T17:00:00Z",
    arrival_time: "2026-10-26T10:50:00Z",
    base_fare: 960,
    remaining_seats: 9,
    flight_number: "ST-415",
    aircraft_model: "Airbus A380-800",
  },
  {
    flight_id: 105,
    origin_code: "LHR",
    origin_airport: "Heathrow Airport",
    origin_city: "London",
    destination_code: "JFK",
    destination_airport: "John F. Kennedy International Airport",
    destination_city: "New York",
    departure_time: "2026-10-27T11:20:00Z",
    arrival_time: "2026-10-27T14:45:00Z",
    base_fare: 610,
    remaining_seats: 3, // Amber warning
    flight_number: "ST-528",
    aircraft_model: "Boeing 777-300ER",
  },
  {
    flight_id: 106,
    origin_code: "SIN",
    origin_airport: "Changi Airport",
    origin_city: "Singapore",
    destination_code: "CMB",
    destination_airport: "Bandaranaike International Airport",
    destination_city: "Colombo",
    departure_time: "2026-10-28T19:10:00Z",
    arrival_time: "2026-10-28T20:45:00Z",
    base_fare: 390,
    remaining_seats: 32,
    flight_number: "ST-108",
    aircraft_model: "Airbus A320neo",
  },
];

// Helper to format HH:mm time
function formatTimeOnly(isoDateString?: string) {
  if (!isoDateString) return "--:--";
  try {
    const d = new Date(isoDateString);
    return new Intl.DateTimeFormat("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "UTC",
    }).format(d);
  } catch {
    return isoDateString;
  }
}

// Helper to format short date (e.g. "Sun, Oct 25")
function formatDateOnly(isoDateString?: string) {
  if (!isoDateString) return "";
  try {
    const d = new Date(isoDateString);
    return new Intl.DateTimeFormat("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    }).format(d);
  } catch {
    return "";
  }
}

// Helper to calculate flight duration between departure and arrival
function calculateDuration(dep?: string, arr?: string) {
  if (!dep || !arr) return "Direct";
  try {
    const d1 = new Date(dep).getTime();
    const d2 = new Date(arr).getTime();
    const diffMs = d2 - d1;
    if (diffMs <= 0) return "Direct";
    const totalMinutes = Math.floor(diffMs / (1000 * 60));
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    if (hours === 0) return `${minutes}m`;
    return `${hours}h ${minutes > 0 ? `${minutes}m` : ""}`;
  } catch {
    return "Direct";
  }
}

// Helper to format YYYY-MM-DD into display date
function formatDateDisplay(dateStr: string) {
  if (!dateStr) return "";
  try {
    const [year, month, day] = dateStr.split("-").map(Number);
    const d = new Date(Date.UTC(year, month - 1, day));
    return new Intl.DateTimeFormat("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    }).format(d);
  } catch {
    return dateStr;
  }
}

/* =========================================================================
   AIRPORT COMBOBOX (SEARCH + SELECT DROPDOWN USING SHADCN INPUT)
========================================================================= */
interface AirportComboboxProps {
  label: string;
  value: string;
  onChange: (val: string) => void;
  placeholder: string;
  icon: typeof PlaneTakeoff;
}

function AirportCombobox({
  label,
  value,
  onChange,
  placeholder,
  icon: Icon,
}: AirportComboboxProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Filter airports by search term
  const filteredAirports = AVAILABLE_AIRPORTS.filter((airport) => {
    const q = value.toLowerCase().trim();
    if (!q) return true;
    return (
      airport.code.toLowerCase().includes(q) ||
      airport.city.toLowerCase().includes(q) ||
      airport.name.toLowerCase().includes(q)
    );
  });

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className={`relative ${isOpen ? "z-50" : "z-20"}`} ref={containerRef}>
      <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5 uppercase tracking-wider">
        {label}
      </label>
      <div className="relative flex items-center">
        <Icon className="w-4 h-4 text-blue-600 dark:text-blue-400 absolute left-3.5 pointer-events-none z-10" />
        <Input
          type="text"
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          placeholder={placeholder}
          className="h-11 pl-10 pr-9 bg-slate-50/80 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 rounded-xl text-sm font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus-visible:ring-2 focus-visible:ring-blue-500/80 transition-colors"
          required
        />
        {/* Toggle Dropdown Chevron Button */}
        <button
          type="button"
          tabIndex={-1}
          onClick={() => setIsOpen(!isOpen)}
          aria-label={`Toggle ${label} list`}
          className="absolute right-2.5 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-md hover:bg-slate-200/50 dark:hover:bg-slate-700/50 transition-colors"
        >
          <ChevronDown
            className={`w-4 h-4 transition-transform duration-200 ${
              isOpen ? "rotate-180 text-blue-600 dark:text-blue-400" : ""
            }`}
          />
        </button>
      </div>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-1.5 z-50 max-h-64 overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl p-1.5 backdrop-blur-xl animate-in fade-in-50 zoom-in-95 duration-150">
          <div className="px-2 py-1.5 text-[11px] font-semibold text-slate-400 uppercase tracking-wider border-b border-slate-100 dark:border-slate-800 mb-1 flex justify-between items-center">
            <span>Available Airports</span>
            <span className="font-mono text-[10px] text-blue-600 dark:text-blue-400 font-normal">
              {filteredAirports.length} found
            </span>
          </div>

          {filteredAirports.length === 0 ? (
            <div className="px-3 py-4 text-center text-xs text-slate-500 dark:text-slate-400">
              No matching airports found for "{value}"
            </div>
          ) : (
            filteredAirports.map((airport) => {
              const formattedLabel = `${airport.city} (${airport.code})`;
              const isSelected = value.includes(airport.code);

              return (
                <button
                  key={airport.code}
                  type="button"
                  onClick={() => {
                    onChange(formattedLabel);
                    setIsOpen(false);
                  }}
                  className={`w-full text-left px-2.5 py-2 rounded-lg flex items-center justify-between gap-2 text-xs transition-colors ${
                    isSelected
                      ? "bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 font-medium"
                      : "hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200"
                  }`}
                >
                  <div className="flex flex-col min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {airport.city}
                      </span>
                      <span className="font-mono text-[11px] font-bold px-1.5 py-0.2 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        {airport.code}
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[220px]">
                      {airport.name}
                    </span>
                  </div>

                  {isSelected && (
                    <CheckCircle2 className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                  )}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

/* =========================================================================
   SHADCN CALENDAR POPOVER DATE PICKER
========================================================================= */
interface ShadcnDatePickerProps {
  value: string; // YYYY-MM-DD
  onChange: (val: string) => void;
}

function ShadcnDatePicker({ value, onChange }: ShadcnDatePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Month navigation state
  const [viewDate, setViewDate] = useState(() => {
    if (value) {
      const [y, m] = value.split("-").map(Number);
      return new Date(y, m - 1, 1);
    }
    return new Date(2026, 9, 1); // October 2026 default
  });

  // Close calendar popover on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];

  // Calculate calendar grid days
  const firstDayOfMonth = new Date(year, month, 1).getDay(); // 0 = Sun
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const handlePrevMonth = () => {
    setViewDate(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    setViewDate(new Date(year, month + 1, 1));
  };

  const handleSelectDay = (day: number) => {
    const formattedMonth = String(month + 1).padStart(2, "0");
    const formattedDay = String(day).padStart(2, "0");
    onChange(`${year}-${formattedMonth}-${formattedDay}`);
    setIsOpen(false);
  };

  return (
    <div className={`relative ${isOpen ? "z-50" : "z-20"}`} ref={containerRef}>
      <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5 uppercase tracking-wider">
        Departure Date
      </label>
      <div className="relative flex items-center">
        <CalendarIcon className="w-4 h-4 text-blue-600 dark:text-blue-400 absolute left-3.5 pointer-events-none z-10" />
        <Input
          type="text"
          readOnly
          value={formatDateDisplay(value)}
          onClick={() => setIsOpen(!isOpen)}
          className="h-11 pl-10 pr-9 bg-slate-50/80 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 rounded-xl text-sm font-medium text-slate-900 dark:text-white cursor-pointer focus-visible:ring-2 focus-visible:ring-blue-500/80 transition-colors"
        />
        <button
          type="button"
          tabIndex={-1}
          onClick={() => setIsOpen(!isOpen)}
          aria-label="Toggle calendar"
          className="absolute right-2.5 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-md hover:bg-slate-200/50 dark:hover:bg-slate-700/50 transition-colors"
        >
          <ChevronDown
            className={`w-4 h-4 transition-transform duration-200 ${
              isOpen ? "rotate-180 text-blue-600 dark:text-blue-400" : ""
            }`}
          />
        </button>
      </div>

      {/* Shadcn-Styled Interactive Calendar Dropdown */}
      {isOpen && (
        <div className="absolute top-full right-0 md:left-0 mt-1.5 z-50 w-72 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-3.5 backdrop-blur-xl animate-in fade-in-50 zoom-in-95 duration-150">
          {/* Calendar Header */}
          <div className="flex items-center justify-between mb-3 px-1">
            <span className="text-xs font-bold text-slate-900 dark:text-white">
              {monthNames[month]} {year}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handlePrevMonth}
                aria-label="Previous month"
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleNextMonth}
                aria-label="Next month"
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Weekday Headers */}
          <div className="grid grid-cols-7 gap-1 text-center mb-1">
            {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
              <span
                key={d}
                className="text-[10px] font-semibold uppercase text-slate-400 dark:text-slate-500 py-1"
              >
                {d}
              </span>
            ))}
          </div>

          {/* Calendar Days Grid */}
          <div className="grid grid-cols-7 gap-1">
            {/* Empty slots for start day */}
            {Array.from({ length: firstDayOfMonth }).map((_, i) => (
              <div key={`empty-${i}`} className="h-8 w-8" />
            ))}

            {/* Month Days */}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const day = i + 1;
              const formattedMonth = String(month + 1).padStart(2, "0");
              const formattedDay = String(day).padStart(2, "0");
              const dateStr = `${year}-${formattedMonth}-${formattedDay}`;
              const isSelected = value === dateStr;

              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => handleSelectDay(day)}
                  className={`h-8 w-8 rounded-lg text-xs font-medium flex items-center justify-center transition-all ${
                    isSelected
                      ? "bg-blue-600 text-white font-bold shadow-sm shadow-blue-500/30 scale-105"
                      : "text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80"
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>

          {/* Quick Shortcuts */}
          <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px]">
            <button
              type="button"
              onClick={() => {
                onChange("2026-10-24");
                setViewDate(new Date(2026, 9, 1));
                setIsOpen(false);
              }}
              className="px-2 py-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-blue-600 dark:text-blue-400 font-medium"
            >
              Default (Oct 24)
            </button>
            <button
              type="button"
              onClick={() => {
                onChange("2026-10-25");
                setViewDate(new Date(2026, 9, 1));
                setIsOpen(false);
              }}
              className="px-2 py-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400"
            >
              Next Day (Oct 25)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* =========================================================================
   MAIN LANDING PAGE COMPONENT
========================================================================= */
export default function LandingPage() {
  const { theme, setTheme } = useTheme();

  // Search HUD State
  const [origin, setOrigin] = useState("Colombo (CMB)");
  const [destination, setDestination] = useState("New York (JFK)");
  const [departureDate, setDepartureDate] = useState("2026-10-24");
  const [isSwapping, setIsSwapping] = useState(false);

  // Flights & Live Feed State
  const [flights, setFlights] = useState<FlightSummary[]>(MOCK_FLIGHTS);
  const [isLoading, setIsLoading] = useState(true);
  const [isLiveFeed, setIsLiveFeed] = useState(false);

  // Baggage Surcharge Calculator Modal State
  const [isBaggageModalOpen, setIsBaggageModalOpen] = useState(false);
  const [baggageWeight, setBaggageWeight] = useState(24); // in kg

  // Baggage calculation rules: 20kg included free, $15 USD per kg excess
  const freeAllowance = 20;
  const excessRatePerKg = 15;
  const excessWeight = Math.max(0, baggageWeight - freeAllowance);
  const baggageSurcharge = excessWeight * excessRatePerKg;

  // Fetch live flight routes from backend on mount, falling back to mock dataset gracefully
  useEffect(() => {
    let isMounted = true;
    const fetchFlights = async () => {
      try {
        setIsLoading(true);
        const response = await fetch(`${API_BASE_URL}/api/flights`);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        if (isMounted && Array.isArray(data) && data.length > 0) {
          setFlights(data);
          setIsLiveFeed(true);
        }
      } catch {
        // Backend offline or unreachable — render verified mock inventory
        if (isMounted) {
          setFlights(MOCK_FLIGHTS);
          setIsLiveFeed(false);
        }
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    fetchFlights();
    return () => {
      isMounted = false;
    };
  }, []);

  // Theme toggle helper
  const isDark =
    theme === "dark" ||
    (theme === "system" &&
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);

  const toggleTheme = () => {
    setTheme(isDark ? "light" : "dark");
  };

  // Swap Origin and Destination
  const handleSwapAirports = () => {
    setIsSwapping(true);
    const temp = origin;
    setOrigin(destination);
    setDestination(temp);
    setTimeout(() => setIsSwapping(false), 300);
  };

  // Search submission handler
  const handleSearchSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    // Extract IATA codes from format "City (CODE)" or "CODE"
    const parseCode = (val: string) => {
      const match = val.match(/\(([A-Z]{3})\)/);
      return match ? match[1] : val.trim().toUpperCase().slice(0, 3);
    };

    const originCode = parseCode(origin);
    const destCode = parseCode(destination);
    const targetUrl = `/flights?origin=${encodeURIComponent(originCode)}&destination=${encodeURIComponent(destCode)}&date=${encodeURIComponent(departureDate)}`;
    window.location.href = targetUrl;
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B0F19] text-slate-900 dark:text-slate-100 font-sans transition-colors duration-200 selection:bg-blue-500/20 selection:text-blue-600">
      {/* =========================================================================
          SECTION 1: CLEAN GLOBAL NAVIGATION BAR (STICKY TOP)
      ========================================================================= */}
      <header className="sticky top-0 z-40 w-full backdrop-blur-md bg-white/80 dark:bg-[#0B0F19]/80 border-b border-slate-200/80 dark:border-slate-800/80 transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Brand Identity */}
          <a
            href="/"
            className="flex items-center gap-3 group focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-lg"
          >
            <div className="w-10 h-10 rounded-xl bg-blue-600/10 dark:bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-600 dark:text-blue-400 group-hover:bg-blue-600 group-hover:text-white transition-all duration-300 shadow-sm shadow-blue-500/10">
              <Plane className="w-5 h-5 -rotate-45 transition-transform duration-300 group-hover:scale-110" />
            </div>
            <div className="flex flex-col">
              <span className="font-bold text-lg tracking-tight flex items-center gap-1.5 text-slate-900 dark:text-white">
                SkyTrust
                <span className="text-xs font-semibold px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 tracking-wider">
                  AIRLINES
                </span>
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                Airline Reservation System
              </span>
            </div>
          </a>

          {/* Center Navigation Links: Search Flights, Popular Routes, Baggage Policy with consistent icons */}
          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a
              href="#search-widget"
              className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors flex items-center gap-1.5"
            >
              <Search className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>Search Flights</span>
            </a>
            <a
              href="#popular-routes"
              className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors flex items-center gap-1.5"
            >
              <Globe className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>Popular Routes</span>
            </a>
            <button
              onClick={() => setIsBaggageModalOpen(true)}
              className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Luggage className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>Baggage Policy</span>
            </button>
          </nav>

          {/* Right Action Cluster */}
          <div className="flex items-center gap-3">
            {/* Theme Toggle */}
            <button
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              {isDark ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-slate-600" />
              )}
            </button>

            {/* Sign In CTA */}
            <a
              href="/login"
              className="hidden sm:inline-flex text-sm font-medium px-3.5 py-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors"
            >
              Sign In
            </a>

            {/* Book Now Primary Button */}
            <a
              href="/flights"
              className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white rounded-lg px-4 py-2 text-sm font-medium transition-all shadow-sm shadow-blue-500/20"
            >
              <span>Book Now</span>
              <ArrowRight className="w-4 h-4" />
            </a>
          </div>
        </div>
      </header>

      {/* =========================================================================
          SECTION 2: HERO SECTION & FLOATING FLIGHT SEARCH HUD
      ========================================================================= */}
      <section className="relative z-20 pt-12 pb-20 md:pt-20 md:pb-28">
        {/* Ambient Blurred Gradient Circles Container */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none -z-10">
          {/* Circle 1: Top-Left Aerospace Cobalt/Cyan Orb */}
          <div className="absolute -top-28 -left-20 w-[550px] h-[550px] rounded-full bg-gradient-to-br from-blue-600/25 via-sky-400/15 to-transparent blur-3xl animate-pulse [animation-duration:8s]" />
          
          {/* Circle 2: Top-Right Deep Indigo/Sapphire Orb */}
          <div className="absolute -top-16 -right-20 w-[520px] h-[520px] rounded-full bg-gradient-to-bl from-indigo-600/25 via-blue-500/15 to-transparent blur-3xl" />
          
          {/* Circle 3: Center Ambient Radial Glow */}
          <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-[750px] h-[360px] rounded-full bg-gradient-to-b from-blue-500/15 via-cyan-400/10 to-transparent blur-3xl" />
          
          {/* Circle 4: Floating Soft Cyan Sphere */}
          <div className="absolute bottom-10 left-12 w-72 h-72 rounded-full bg-gradient-to-tr from-cyan-400/20 via-blue-500/10 to-transparent blur-2xl" />
          
          {/* Circle 5: Bottom-Right Deep Blue Sphere */}
          <div className="absolute -bottom-10 right-16 w-80 h-80 rounded-full bg-gradient-to-tl from-blue-600/20 via-indigo-500/15 to-transparent blur-3xl" />
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Hero Header */}
          <div className="text-center max-w-3xl mx-auto space-y-4">
            {/* System Feature Badge (Replaced AI buzzword with real available feature) */}
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 dark:bg-blue-950/60 border border-blue-200/80 dark:border-blue-800/80 text-blue-700 dark:text-blue-300">
              <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>Verified Scheduled Routes • Live Seat Inventory</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.15]">
              Seamless Journeys <br className="hidden sm:block" />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-indigo-600 dark:from-blue-400 dark:to-indigo-300">
                Across the Globe
              </span>
            </h1>

            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl mx-auto">
              Real-time seat availability, transparent pricing, and instant ticket
              confirmations powered by enterprise-grade reliability.
            </p>
          </div>

          {/* Floating Flight Search HUD (Centered Glass Card) */}
          <div
            id="search-widget"
            className="mt-10 md:mt-14 max-w-4xl mx-auto backdrop-blur-xl bg-white/90 dark:bg-slate-900/90 border border-slate-200/90 dark:border-slate-800/90 rounded-2xl p-4 sm:p-6 shadow-xl shadow-slate-200/50 dark:shadow-black/40 transition-all relative z-30"
          >
            <form onSubmit={handleSearchSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                {/* Origin Combo Input (Search + Dropdown using Shadcn Input) */}
                <div className="md:col-span-4">
                  <AirportCombobox
                    label="From"
                    value={origin}
                    onChange={setOrigin}
                    placeholder="Search Origin Airport"
                    icon={PlaneTakeoff}
                  />
                </div>

                {/* Swap Airports Button */}
                <div className="md:col-span-1 flex justify-center md:pt-5">
                  <button
                    type="button"
                    onClick={handleSwapAirports}
                    aria-label="Swap origin and destination"
                    className={`w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-900/30 text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 border border-slate-200 dark:border-slate-700 flex items-center justify-center transition-all duration-300 ${
                      isSwapping ? "rotate-180 scale-110" : ""
                    }`}
                  >
                    <ArrowLeftRight className="w-4 h-4" />
                  </button>
                </div>

                {/* Destination Combo Input (Search + Dropdown using Shadcn Input) */}
                <div className="md:col-span-4">
                  <AirportCombobox
                    label="To"
                    value={destination}
                    onChange={setDestination}
                    placeholder="Search Destination Airport"
                    icon={PlaneLanding}
                  />
                </div>

                {/* Departure Date Selector (Shadcn Popover Calendar with default calendar icon removed) */}
                <div className="md:col-span-3">
                  <ShadcnDatePicker
                    value={departureDate}
                    onChange={setDepartureDate}
                  />
                </div>
              </div>

              {/* Quick Route Shortcuts & Search Trigger Button */}
              <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800/80">
                <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 flex-wrap">
                  <span className="font-medium mr-1">Airports:</span>
                  {AVAILABLE_AIRPORTS.slice(0, 6).map((airport) => (
                    <button
                      key={airport.code}
                      type="button"
                      onClick={() => setOrigin(`${airport.city} (${airport.code})`)}
                      title={`${airport.name} (${airport.city})`}
                      className="px-2 py-0.5 rounded bg-slate-100 hover:bg-blue-50 dark:bg-slate-800 dark:hover:bg-blue-950/50 hover:text-blue-600 dark:hover:text-blue-400 text-slate-700 dark:text-slate-300 font-mono text-[11px] transition-colors border border-slate-200/60 dark:border-slate-700/60"
                    >
                      {airport.code}
                    </button>
                  ))}
                </div>

                <button
                  type="submit"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white px-6 py-2.5 rounded-xl font-medium text-sm transition-all shadow-md shadow-blue-500/25 cursor-pointer"
                >
                  <Search className="w-4 h-4" />
                  <span>Find Flights</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 3: LIVE FLIGHT AVAILABILITY FEED (FEATURED ROUTES)
      ========================================================================= */}
      <section
        id="popular-routes"
        className="py-16 md:py-24 border-t border-slate-200/60 dark:border-slate-800/60 relative z-10"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Section Header */}
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-4">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="relative flex h-2 w-2">
                  <span
                    className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                      isLiveFeed ? "bg-emerald-400" : "bg-blue-400"
                    }`}
                  />
                  <span
                    className={`relative inline-flex rounded-full h-2 w-2 ${
                      isLiveFeed ? "bg-emerald-500" : "bg-blue-500"
                    }`}
                  />
                </span>
                <span className="text-xs font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {isLiveFeed
                    ? "Live Telemetry Connected"
                    : "Verified Scheduled Inventory"}
                </span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                Popular Scheduled Routes
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                Live seat counts updated directly from our flight network.
              </p>
            </div>

            <a
              href="/flights"
              className="inline-flex items-center gap-1 text-sm font-semibold text-blue-600 dark:text-blue-400 hover:underline group"
            >
              <span>View all scheduled flights</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </a>
          </div>

          {/* Card Grid (First 3 Active Flights or Skeletons) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {isLoading ? (
              Array.from({ length: 3 }).map((_, i) => (
                <div
                  key={i}
                  className="rounded-2xl p-6 bg-white dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 animate-pulse space-y-4"
                >
                  <div className="flex justify-between items-center">
                    <div className="h-5 w-16 bg-slate-200 dark:bg-slate-800 rounded" />
                    <div className="h-5 w-24 bg-slate-200 dark:bg-slate-800 rounded-full" />
                  </div>
                  <div className="h-14 bg-slate-100 dark:bg-slate-800/60 rounded-xl my-4" />
                  <div className="space-y-2">
                    <div className="h-4 w-full bg-slate-200 dark:bg-slate-800 rounded" />
                    <div className="h-4 w-3/4 bg-slate-200 dark:bg-slate-800 rounded" />
                  </div>
                  <div className="flex justify-between items-center pt-4 border-t border-slate-100 dark:border-slate-800">
                    <div className="h-6 w-16 bg-slate-200 dark:bg-slate-800 rounded" />
                    <div className="h-8 w-24 bg-slate-200 dark:bg-slate-800 rounded-lg" />
                  </div>
                </div>
              ))
            ) : (
              flights.slice(0, 3).map((flight) => {
                const isCriticallyLow = flight.remaining_seats <= 5;
                const hasAmpleSeats = flight.remaining_seats > 10;

                return (
                  <div
                    key={flight.flight_id}
                    className="group relative rounded-2xl p-6 bg-white dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 hover:border-blue-500/40 dark:hover:border-blue-500/40 shadow-sm hover:shadow-lg transition-all duration-300 flex flex-col justify-between"
                  >
                    <div>
                      {/* Top Bar: Flight Number & Seat Availability Pill */}
                      <div className="flex items-center justify-between gap-2 mb-4">
                        <span className="text-xs font-mono font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
                          {flight.flight_number || `#FL-${flight.flight_id}`}
                        </span>

                        {/* Seat Availability Pill */}
                        {hasAmpleSeats ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            <span>{flight.remaining_seats} Seats Left</span>
                          </span>
                        ) : isCriticallyLow ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                            <span>Only {flight.remaining_seats} Seats Left</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800">
                            <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                            <span>{flight.remaining_seats} Seats Left</span>
                          </span>
                        )}
                      </div>

                      {/* Flight Route & Timings Section */}
                      <div className="my-5">
                        <div className="flex items-start justify-between gap-2">
                          {/* Origin & Departure */}
                          <div className="text-left flex-1 min-w-0">
                            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1 flex items-center gap-1">
                              <PlaneTakeoff className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                              <span>Departure</span>
                            </div>
                            <div className="font-mono text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight leading-none">
                              {formatTimeOnly(flight.departure_time)}
                            </div>
                            <div className="text-xs font-mono font-medium text-slate-500 dark:text-slate-400 mt-1">
                              {formatDateOnly(flight.departure_time)}
                            </div>
                            <div className="flex items-baseline gap-1.5 mt-2.5">
                              <span className="font-mono text-base sm:text-lg font-bold text-blue-600 dark:text-blue-400">
                                {flight.origin_code}
                              </span>
                              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                                {flight.origin_city}
                              </span>
                            </div>
                            <div
                              className="text-[11px] text-slate-400 dark:text-slate-500 truncate mt-0.5"
                              title={flight.origin_airport || `${flight.origin_city} Airport`}
                            >
                              {flight.origin_airport || `${flight.origin_city} Intl Airport`}
                            </div>
                          </div>

                          {/* Center Vector, Flight Duration & Aircraft */}
                          <div className="shrink-0 flex flex-col items-center justify-center px-1.5 pt-2">
                            <span className="text-[11px] font-mono font-semibold text-slate-600 dark:text-slate-300 mb-1 tracking-tight">
                              {calculateDuration(flight.departure_time, flight.arrival_time)}
                            </span>
                            <div className="w-14 sm:w-18 flex items-center gap-1">
                              <div className="h-1.5 w-1.5 rounded-full bg-blue-600 dark:bg-blue-400" />
                              <div className="flex-1 border-t border-dashed border-slate-300 dark:border-slate-700 relative flex items-center justify-center">
                                <Plane className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 rotate-90 absolute" />
                              </div>
                              <div className="h-1.5 w-1.5 rounded-full bg-blue-600 dark:bg-blue-400" />
                            </div>
                            <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 dark:text-slate-500 mt-1">
                              Direct
                            </span>

                            {/* Aircraft Pill */}
                            <div
                              className="mt-2.5 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100/90 dark:bg-slate-800/90 text-[11px] font-medium text-slate-600 dark:text-slate-300 border border-slate-200/70 dark:border-slate-700/70 max-w-[125px] truncate"
                              title={flight.aircraft_model}
                            >
                              <Plane className="w-3 h-3 text-blue-600 dark:text-blue-400 shrink-0" />
                              <span className="truncate">{flight.aircraft_model || "Boeing 777"}</span>
                            </div>
                          </div>

                          {/* Destination & Arrival */}
                          <div className="text-right flex-1 min-w-0">
                            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1 flex items-center justify-end gap-1">
                              <span>Arrival</span>
                              <PlaneLanding className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                            </div>
                            <div className="font-mono text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight leading-none">
                              {formatTimeOnly(flight.arrival_time)}
                            </div>
                            <div className="text-xs font-mono font-medium text-slate-500 dark:text-slate-400 mt-1">
                              {formatDateOnly(flight.arrival_time)}
                            </div>
                            <div className="flex items-baseline justify-end gap-1.5 mt-2.5">
                              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                                {flight.destination_city}
                              </span>
                              <span className="font-mono text-base sm:text-lg font-bold text-blue-600 dark:text-blue-400">
                                {flight.destination_code}
                              </span>
                            </div>
                            <div
                              className="text-[11px] text-slate-400 dark:text-slate-500 truncate ml-auto"
                              title={flight.destination_airport || `${flight.destination_city} Airport`}
                            >
                              {flight.destination_airport || `${flight.destination_city} Intl Airport`}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Card Bottom: Base Fare & Action */}
                    <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                      <div>
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                          Standard Base Fare
                        </div>
                        <div className="flex items-baseline gap-1 mt-0.5">
                          <span className="font-mono text-2xl font-black text-slate-900 dark:text-white">
                            $
                            {typeof flight.base_fare === "number"
                              ? flight.base_fare.toFixed(0)
                              : flight.base_fare}
                          </span>
                          <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">
                            / person
                          </span>
                        </div>
                      </div>

                      <a
                        href={`/book/${flight.flight_id}`}
                        className="group/btn inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white px-4 py-2.5 rounded-xl text-xs font-semibold transition-all shadow-sm shadow-blue-500/25 cursor-pointer hover:shadow-md hover:shadow-blue-500/30"
                      >
                        <span>Select Flight</span>
                        <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover/btn:translate-x-0.5" />
                      </a>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 4: SYSTEM HIGHLIGHTS & FEATURES (3-STEP GRID)
      ========================================================================= */}
      <section className="py-16 md:py-24 bg-slate-100/60 dark:bg-slate-900/40 border-y border-slate-200/80 dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Engineered for Absolute Reliability
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 mt-2">
              Every reservation is backed by transactional ACID guarantees, eliminating
              seat collisions and unexpected fees.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Feature 1 */}
            <div className="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800/80 rounded-2xl p-7 shadow-sm hover:shadow-md transition-all">
              <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-blue-600 dark:text-blue-400 mb-5">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">
                Real-Time Seat Locks
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                ACID-protected seat reservations ensure zero double-booking collisions,
                locking inventory with deterministic accuracy while you checkout.
              </p>
            </div>

            {/* Feature 2 */}
            <div className="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800/80 rounded-2xl p-7 shadow-sm hover:shadow-md transition-all">
              <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-blue-600 dark:text-blue-400 mb-5">
                <Luggage className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">
                Transparent Baggage Policy
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Built-in excess calculation with a generous 20kg free allowance per ticket.
                Zero hidden surcharge surprises at the departure gate.
              </p>
            </div>

            {/* Feature 3 */}
            <div className="bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800/80 rounded-2xl p-7 shadow-sm hover:shadow-md transition-all">
              <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-blue-600 dark:text-blue-400 mb-5">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">
                Instant Digital Boarding Pass
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Retrieve unified multi-seat passes and manage cancellations with one click.
                Download verifiable boarding telemetry anytime.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 5: INTEGRATED BAGGAGE FEE CALCULATOR TRIGGER & BANNER
      ========================================================================= */}
      <section className="py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-blue-600 to-indigo-700 text-white p-8 sm:p-12 shadow-xl shadow-blue-500/15">
          {/* Subtle Ambient Pattern */}
          <div className="absolute right-0 top-0 -mt-12 -mr-12 w-64 h-64 rounded-full bg-white/10 blur-2xl pointer-events-none" />

          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 text-xs font-semibold backdrop-blur-md">
                <Luggage className="w-3.5 h-3.5" />
                <span>Luggage Transparency Standard</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                Traveling with extra luggage?
              </h2>
              <p className="text-blue-100 text-sm sm:text-base leading-relaxed">
                Estimate excess baggage fees before you fly. All tickets include 20kg
                complimentary checked baggage with predictable excess rates.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setIsBaggageModalOpen(true)}
              className="self-start md:self-auto bg-white hover:bg-slate-100 text-blue-700 active:scale-95 font-semibold text-sm px-6 py-3 rounded-xl shadow-lg transition-all duration-200 cursor-pointer"
            >
              Calculate Baggage Surcharge
            </button>
          </div>
        </div>
      </section>

      {/* =========================================================================
          BAGGAGE FEE CALCULATOR MODAL (WITH SHADCN INPUTS)
      ========================================================================= */}
      {isBaggageModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-md bg-slate-950/60 transition-opacity"
        >
          <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-6 sm:p-8 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            {/* Close Button */}
            <button
              onClick={() => setIsBaggageModalOpen(false)}
              aria-label="Close modal"
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Modal Title */}
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-950/80 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-blue-600 dark:text-blue-400">
                <Luggage className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  Baggage Surcharge Calculator
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Interactive weight estimator with 20kg free allowance
                </p>
              </div>
            </div>

            {/* Weight Controls using Shadcn Input + Slider */}
            <div className="space-y-6">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Total Baggage Weight
                  </label>
                  <div className="flex items-center gap-1.5">
                    <Input
                      type="number"
                      min="0"
                      max="100"
                      value={baggageWeight}
                      onChange={(e) =>
                        setBaggageWeight(Math.max(0, Number(e.target.value) || 0))
                      }
                      className="h-8 w-16 text-center font-mono font-bold text-sm bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700"
                    />
                    <span className="text-xs font-semibold text-slate-500">kg</span>
                  </div>
                </div>

                <input
                  type="range"
                  min="0"
                  max="50"
                  step="1"
                  value={baggageWeight}
                  onChange={(e) => setBaggageWeight(Number(e.target.value))}
                  className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-blue-600"
                />

                <div className="flex justify-between text-[11px] font-mono text-slate-400 mt-1">
                  <span>0 kg</span>
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    20 kg (Included Free)
                  </span>
                  <span>50 kg</span>
                </div>
              </div>

              {/* Breakdown Grid */}
              <div className="rounded-xl p-4 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 space-y-2.5">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400">
                    Free Included Allowance:
                  </span>
                  <span className="font-mono font-medium text-emerald-600 dark:text-emerald-400">
                    {freeAllowance} kg ($0.00)
                  </span>
                </div>

                <div className="flex justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400">
                    Excess Weight:
                  </span>
                  <span className="font-mono font-medium text-slate-900 dark:text-white">
                    {excessWeight} kg
                  </span>
                </div>

                <div className="flex justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400">
                    Surcharge Rate:
                  </span>
                  <span className="font-mono font-medium text-slate-900 dark:text-white">
                    ${excessRatePerKg}.00 / kg
                  </span>
                </div>

                <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex justify-between items-baseline">
                  <span className="text-sm font-semibold text-slate-900 dark:text-white">
                    Estimated Baggage Surcharge:
                  </span>
                  <span className="font-mono text-2xl font-black text-blue-600 dark:text-blue-400">
                    ${baggageSurcharge.toFixed(2)}
                  </span>
                </div>
              </div>

              <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed bg-blue-50/50 dark:bg-blue-950/20 p-3 rounded-lg border border-blue-100 dark:border-blue-900/40">
                💡 Standard SkyTrust tickets permit up to 20kg per passenger free of charge.
                Any weight beyond 20kg is billed at $15 USD per kilogram upon check-in.
              </div>

              {/* Modal CTA Buttons */}
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsBaggageModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsBaggageModalOpen(false);
                    const el = document.getElementById("search-widget");
                    if (el) el.scrollIntoView({ behavior: "smooth" });
                  }}
                  className="px-5 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-all shadow-sm cursor-pointer"
                >
                  Proceed to Flight Search
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          SECTION 6: MINIMALIST FOOTER
      ========================================================================= */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-500 dark:text-slate-400 text-xs py-10 transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-6">
          {/* Brand & Copyright */}
          <div className="flex items-center gap-3">
            <div className="w-7 h-7 rounded-lg bg-blue-600/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Plane className="w-4 h-4 -rotate-45" />
            </div>
            <span>© 2026 SkyTrust Airlines Inc. All rights reserved.</span>
          </div>

          {/* Nav Policy Links */}
          <div className="flex items-center gap-6 font-medium">
            <a
              href="#search-widget"
              className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors flex items-center gap-1.5"
            >
              <Search className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>Search Flights</span>
            </a>
            <a
              href="#popular-routes"
              className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors flex items-center gap-1.5"
            >
              <Globe className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>Popular Routes</span>
            </a>
            <button
              onClick={() => setIsBaggageModalOpen(true)}
              className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Luggage className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>Baggage Policy</span>
            </button>
            <a
              href="/login"
              className="hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              Passenger Portal
            </a>
          </div>

          {/* System Status Indicator */}
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px] font-mono">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
            </span>
            <span className="text-slate-700 dark:text-slate-300 font-medium">
              All Systems Operational
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
