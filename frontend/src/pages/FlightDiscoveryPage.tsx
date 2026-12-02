import { API_BASE_URL } from "../lib/api";
import { useState, useEffect, useRef, useMemo } from "react";
import {
  Plane,
  PlaneTakeoff,
  PlaneLanding,
  Calendar as CalendarIcon,
  Search,
  ArrowLeftRight,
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
  CalendarX,
  ArrowUpDown,
  LayoutGrid,
  List,
} from "lucide-react";
import { useTheme } from "@/components/ui/theme-provider";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

// Sort label mappings for Shadcn Select display
const SORT_LABELS: Record<string, string> = {
  price_asc: "Price: Lowest to Highest",
  price_desc: "Price: Highest to Lowest",
  departure_asc: "Earliest Departure",
  seats_desc: "Seat Availability",
};

export interface FlightSchedule {
  flight_id: number;
  origin_code: string;
  origin_city: string;
  origin_airport: string;
  destination_code: string;
  destination_city: string;
  destination_airport: string;
  departure_time: string;
  arrival_time: string;
  base_fare: number | string;
  aircraft_model?: string;
  flight_number?: string;
  remaining_seats: number;
}

export interface AirportItem {
  code: string;
  city: string;
  name: string;
}

// Global active airports in the SkyTrust airline network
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

// Rich, realistic fallback mock dataset strictly matching FlightSchedule
const MOCK_FLIGHTS: FlightSchedule[] = [
  {
    flight_id: 101,
    flight_number: "ST-102",
    origin_code: "CMB",
    origin_city: "Colombo",
    origin_airport: "Bandaranaike Intl Airport",
    destination_code: "JFK",
    destination_city: "New York",
    destination_airport: "John F. Kennedy Intl Airport",
    departure_time: "2026-10-24T14:30:00Z",
    arrival_time: "2026-10-25T07:15:00Z",
    base_fare: 850,
    aircraft_model: "Boeing 777-300ER",
    remaining_seats: 18,
  },
  {
    flight_id: 102,
    flight_number: "ST-204",
    origin_code: "CMB",
    origin_city: "Colombo",
    origin_airport: "Bandaranaike Intl Airport",
    destination_code: "LHR",
    destination_city: "London",
    destination_airport: "Heathrow Airport",
    departure_time: "2026-10-25T08:15:00Z",
    arrival_time: "2026-10-25T15:40:00Z",
    base_fare: 720,
    aircraft_model: "Airbus A350-900",
    remaining_seats: 4, // Critical capacity warning (<= 5)
  },
  {
    flight_id: 103,
    flight_number: "ST-309",
    origin_code: "DXB",
    origin_city: "Dubai",
    origin_airport: "Dubai Intl Airport",
    destination_code: "SIN",
    destination_city: "Singapore",
    destination_airport: "Changi Airport",
    departure_time: "2026-10-25T21:45:00Z",
    arrival_time: "2026-10-26T09:20:00Z",
    base_fare: 540,
    aircraft_model: "Boeing 787-9 Dreamliner",
    remaining_seats: 26,
  },
  {
    flight_id: 104,
    flight_number: "ST-415",
    origin_code: "HND",
    origin_city: "Tokyo",
    origin_airport: "Haneda Airport",
    destination_code: "LAX",
    destination_city: "Los Angeles",
    destination_airport: "Los Angeles Intl Airport",
    departure_time: "2026-10-26T17:00:00Z",
    arrival_time: "2026-10-26T10:50:00Z",
    base_fare: 960,
    aircraft_model: "Airbus A380-800",
    remaining_seats: 9,
  },
  {
    flight_id: 105,
    flight_number: "ST-528",
    origin_code: "LHR",
    origin_city: "London",
    origin_airport: "Heathrow Airport",
    destination_code: "JFK",
    destination_city: "New York",
    destination_airport: "John F. Kennedy Intl Airport",
    departure_time: "2026-10-27T11:20:00Z",
    arrival_time: "2026-10-27T14:45:00Z",
    base_fare: 610,
    aircraft_model: "Boeing 777-300ER",
    remaining_seats: 3, // Critical capacity warning
  },
  {
    flight_id: 106,
    flight_number: "ST-108",
    origin_code: "SIN",
    origin_city: "Singapore",
    origin_airport: "Changi Airport",
    destination_code: "CMB",
    destination_city: "Colombo",
    destination_airport: "Bandaranaike Intl Airport",
    departure_time: "2026-10-28T19:10:00Z",
    arrival_time: "2026-10-28T20:45:00Z",
    base_fare: 390,
    aircraft_model: "Airbus A320neo",
    remaining_seats: 32,
  },
  {
    flight_id: 107,
    flight_number: "ST-612",
    origin_code: "FRA",
    origin_city: "Frankfurt",
    origin_airport: "Frankfurt Airport",
    destination_code: "CMB",
    destination_city: "Colombo",
    destination_airport: "Bandaranaike Intl Airport",
    departure_time: "2026-10-29T13:00:00Z",
    arrival_time: "2026-10-30T03:30:00Z",
    base_fare: 680,
    aircraft_model: "Airbus A330-300",
    remaining_seats: 14,
  },
  {
    flight_id: 108,
    flight_number: "ST-701",
    origin_code: "SYD",
    origin_city: "Sydney",
    origin_airport: "Kingsford Smith Airport",
    destination_code: "SIN",
    destination_city: "Singapore",
    destination_airport: "Changi Airport",
    departure_time: "2026-10-30T10:15:00Z",
    arrival_time: "2026-10-30T16:30:00Z",
    base_fare: 790,
    aircraft_model: "Boeing 787-9 Dreamliner",
    remaining_seats: 0, // Sold Out state
  },
];

// Formatting helper: format 24h time in UTC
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

// Formatting helper: format short date (e.g. "Sun, Oct 25")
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

// Formatting helper: calculate real flight duration string (e.g. "7h 25m")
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

// Helper to format YYYY-MM-DD for date picker button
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
   AIRPORT COMBOBOX (SEARCH & SELECT USING SHADCN INPUT)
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

  const filteredAirports = AVAILABLE_AIRPORTS.filter((airport) => {
    const q = value.toLowerCase().trim();
    if (!q) return true;
    return (
      airport.code.toLowerCase().includes(q) ||
      airport.city.toLowerCase().includes(q) ||
      airport.name.toLowerCase().includes(q)
    );
  });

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
        />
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

      {/* Combobox Dropdown Menu */}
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
              No matching airports found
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

  const [viewDate, setViewDate] = useState(() => {
    if (value) {
      const [y, m] = value.split("-").map(Number);
      return new Date(y, m - 1, 1);
    }
    return new Date(2026, 9, 1);
  });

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

  const firstDayOfMonth = new Date(year, month, 1).getDay();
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

      {isOpen && (
        <div className="absolute top-full right-0 md:left-0 mt-1.5 z-50 w-72 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-3.5 backdrop-blur-xl animate-in fade-in-50 zoom-in-95 duration-150">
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

          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: firstDayOfMonth }).map((_, i) => (
              <div key={`empty-${i}`} className="h-8 w-8" />
            ))}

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
   MAIN FLIGHT DISCOVERY & SEARCH RESULTS COMPONENT (/flights)
========================================================================= */
export default function FlightDiscoveryPage() {
  const { theme, setTheme } = useTheme();

  // Helper to safely extract initial query parameter values
  const getInitialParam = (param: string) => {
    if (typeof window === "undefined") return "";
    return new URLSearchParams(window.location.search).get(param) || "";
  };

  const getInitialAirport = (param: string) => {
    const val = getInitialParam(param);
    if (!val) return "";
    const found = AVAILABLE_AIRPORTS.find(
      (a) => a.code.toLowerCase() === val.toLowerCase() || a.city.toLowerCase() === val.toLowerCase()
    );
    return found ? `${found.city} (${found.code})` : val.toUpperCase();
  };

  // Search Filter State (lazily initialized from URL query parameters)
  const [origin, setOrigin] = useState(() => getInitialAirport("origin"));
  const [destination, setDestination] = useState(() => getInitialAirport("destination"));
  const [departureDate, setDepartureDate] = useState(() => getInitialParam("date") || "2026-10-24");
  const [isSwapping, setIsSwapping] = useState(false);

  // Sorting State
  const [sortBy, setSortBy] = useState<"price_asc" | "price_desc" | "departure_asc" | "seats_desc">("price_asc");

  // Layout View Mode (defaults to 'list' as primary discovery view)
  const [viewMode, setViewMode] = useState<"grid" | "list">("list");

  // Flight Data State
  const [flights, setFlights] = useState<FlightSchedule[]>(MOCK_FLIGHTS);
  const [isLoading, setIsLoading] = useState(true);

  // Baggage Policy Modal State
  const [isBaggageModalOpen, setIsBaggageModalOpen] = useState(false);
  const [baggageWeight, setBaggageWeight] = useState(24);

  const freeAllowance = 20;
  const excessRatePerKg = 15;
  const excessWeight = Math.max(0, baggageWeight - freeAllowance);
  const baggageSurcharge = excessWeight * excessRatePerKg;

  // Parse IATA code helper
  const parseCode = (val: string) => {
    if (!val) return "";
    const match = val.match(/\(([A-Z]{3})\)/);
    return match ? match[1] : val.trim().toUpperCase().slice(0, 3);
  };

  // Local filter helper for mock flights (declared prior to loadFlights execution)
  const filterLocalMockFlights = (originCode: string, destCode: string) => {
    let filtered = [...MOCK_FLIGHTS];
    if (originCode) {
      filtered = filtered.filter((f) => f.origin_code.toUpperCase() === originCode);
    }
    if (destCode) {
      filtered = filtered.filter((f) => f.destination_code.toUpperCase() === destCode);
    }
    setFlights(filtered);
  };

  // Fetch live flight data from Flask API or fallback gracefully to mock dataset
  useEffect(() => {
    let isMounted = true;
    const loadFlights = async () => {
      try {
        setIsLoading(true);
        const originCode = parseCode(origin);
        const destCode = parseCode(destination);

        let url = `${API_BASE_URL}/api/flights`;
        if (originCode && destCode) {
          url = `${API_BASE_URL}/api/search?origin=${encodeURIComponent(originCode)}&destination=${encodeURIComponent(destCode)}`;
        }

        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        if (isMounted && Array.isArray(data) && data.length > 0) {
          setFlights(data);
        } else {
          // If backend returns empty, filter mock data locally
          filterLocalMockFlights(originCode, destCode);
        }
      } catch {
        // Backend offline or unreachable: filter locally from verified mock inventory
        if (isMounted) {
          const originCode = parseCode(origin);
          const destCode = parseCode(destination);
          filterLocalMockFlights(originCode, destCode);
        }
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    loadFlights();
    return () => {
      isMounted = false;
    };
  }, [origin, destination]);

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

  // Handle Search Submission
  const handleSearchSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const originCode = parseCode(origin);
    const destCode = parseCode(destination);
    filterLocalMockFlights(originCode, destCode);
  };

  // Clear all filters
  const handleClearFilters = () => {
    setOrigin("");
    setDestination("");
    setDepartureDate("2026-10-24");
    setFlights(MOCK_FLIGHTS);
  };

  // Sorted Flights
  const sortedFlights = useMemo(() => {
    const list = [...flights];
    switch (sortBy) {
      case "price_asc":
        return list.sort((a, b) => Number(a.base_fare) - Number(b.base_fare));
      case "price_desc":
        return list.sort((a, b) => Number(b.base_fare) - Number(a.base_fare));
      case "departure_asc":
        return list.sort(
          (a, b) => new Date(a.departure_time).getTime() - new Date(b.departure_time).getTime()
        );
      case "seats_desc":
        return list.sort((a, b) => b.remaining_seats - a.remaining_seats);
      default:
        return list;
    }
  }, [flights, sortBy]);

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B0F19] text-slate-900 dark:text-slate-100 font-sans transition-colors duration-200 selection:bg-blue-500/20 selection:text-blue-600">
      {/* =========================================================================
          ZONE 1: CLEAN STICKY GLOBAL NAVIGATION BAR (sticky top-0 z-40)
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
                Flight Discovery & Booking
              </span>
            </div>
          </a>

          {/* Navigation Links */}
          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a
              href="/flights"
              className="text-blue-600 dark:text-blue-400 transition-colors flex items-center gap-1.5 font-semibold"
            >
              <Search className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>Search Flights</span>
            </a>
            <a
              href="/#popular-routes"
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

          {/* Action Cluster */}
          <div className="flex items-center gap-3">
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

            <a
              href="/login"
              className="hidden sm:inline-flex text-sm font-medium px-3.5 py-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors"
            >
              Sign In
            </a>

            <a
              href="#search-hud"
              className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white rounded-lg px-4 py-2 text-sm font-medium transition-all shadow-sm shadow-blue-500/20"
            >
              <span>Book Now</span>
              <ArrowRight className="w-4 h-4" />
            </a>
          </div>
        </div>
      </header>

      {/* =========================================================================
          ZONE 2: CENTERED SEARCH HUD (relative z-30)
      ========================================================================= */}
      <section className="relative z-30 pt-10 pb-12">
        {/* Background Ambient Glowing Orbs Container */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none -z-10">
          <div className="absolute -top-20 left-1/4 w-[500px] h-[500px] rounded-full bg-gradient-to-br from-blue-600/20 via-sky-400/10 to-transparent blur-3xl" />
          <div className="absolute top-10 right-1/4 w-[450px] h-[450px] rounded-full bg-gradient-to-bl from-indigo-600/20 via-blue-500/10 to-transparent blur-3xl" />
        </div>

        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div
            id="search-hud"
            className="backdrop-blur-xl bg-white/90 dark:bg-slate-900/90 border border-slate-200/90 dark:border-slate-800/90 rounded-2xl p-6 sm:p-8 shadow-xl shadow-slate-200/50 dark:shadow-black/40 transition-all"
          >
            <form onSubmit={handleSearchSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                {/* Origin Combobox */}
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

                {/* Destination Combobox */}
                <div className="md:col-span-4">
                  <AirportCombobox
                    label="To"
                    value={destination}
                    onChange={setDestination}
                    placeholder="Search Destination Airport"
                    icon={PlaneLanding}
                  />
                </div>

                {/* Departure Date Picker */}
                <div className="md:col-span-3">
                  <ShadcnDatePicker
                    value={departureDate}
                    onChange={setDepartureDate}
                  />
                </div>
              </div>

              {/* Bottom Row: Quick Airport Badges & Search Button */}
              <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800/80">
                <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 flex-wrap">
                  <span className="font-medium mr-1">Direct Routes:</span>
                  {[
                    { from: "CMB", to: "JFK" },
                    { from: "CMB", to: "LHR" },
                    { from: "DXB", to: "SIN" },
                    { from: "HND", to: "LAX" },
                  ].map((r, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        const fromMatch = AVAILABLE_AIRPORTS.find((a) => a.code === r.from);
                        const toMatch = AVAILABLE_AIRPORTS.find((a) => a.code === r.to);
                        if (fromMatch) setOrigin(`${fromMatch.city} (${fromMatch.code})`);
                        if (toMatch) setDestination(`${toMatch.city} (${toMatch.code})`);
                      }}
                      className="px-2 py-0.5 rounded bg-slate-100 hover:bg-blue-50 dark:bg-slate-800 dark:hover:bg-blue-950/50 hover:text-blue-600 dark:hover:text-blue-400 text-slate-700 dark:text-slate-300 font-mono text-[11px] transition-colors border border-slate-200/60 dark:border-slate-700/60"
                    >
                      {r.from} ➔ {r.to}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                  {(origin || destination) && (
                    <button
                      type="button"
                      onClick={handleClearFilters}
                      className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      Reset
                    </button>
                  )}
                  <button
                    type="submit"
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white px-6 py-2.5 rounded-xl font-medium text-sm transition-all shadow-md shadow-blue-500/25 cursor-pointer"
                  >
                    <Search className="w-4 h-4" />
                    <span>Find Flights</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      </section>

      {/* =========================================================================
          ZONE 3: RESULTS SECTION & SHADCN CONTROLS (relative z-10)
      ========================================================================= */}
      <section className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14 pb-24">
        {/* Results Header with Telemetry, View Mode Toggle, and Shadcn Select Sort */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 mb-8 border-b border-slate-200/70 dark:border-slate-800/70">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 bg-blue-400" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500" />
              </span>
              <span className="text-xs font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Live Flight Network Telemetry
              </span>
            </div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                Available Flights
              </h1>
              <span className="font-mono text-xs font-semibold px-2.5 py-1 rounded-full bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800/80">
                {isLoading ? "Searching..." : `${sortedFlights.length} ${sortedFlights.length === 1 ? "route" : "routes"}`}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              Real-time seat counts and scheduled fares across our verified airline network.
            </p>
          </div>

          {/* Right Action Controls: View Mode (Grid vs List) + Shadcn Select Sort */}
          <div className="flex items-center gap-3 self-start md:self-auto flex-wrap">
            {/* Grid / List Mode Toggle */}
            <div className="h-[38px] flex items-center bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-200/70 dark:border-slate-700/70">
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={`h-full flex items-center gap-1.5 px-3 rounded-lg text-xs font-medium transition-all ${
                  viewMode === "grid"
                    ? "bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-sm"
                    : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
                title="Grid View (Matches Landing Page)"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Grid</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className={`h-full flex items-center gap-1.5 px-3 rounded-lg text-xs font-medium transition-all ${
                  viewMode === "list"
                    ? "bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-sm"
                    : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
                title="List View (Full-width Itinerary Rows)"
              >
                <List className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">List</span>
              </button>
            </div>

            {/* Shadcn UI Select for Sorting - Theme colors and 38px sizing matched with toggle */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <ArrowUpDown className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sort:</span>
              </span>
              <Select
                value={sortBy}
                onValueChange={(val) =>
                  setSortBy(val as "price_asc" | "price_desc" | "departure_asc" | "seats_desc")
                }
              >
                <SelectTrigger className="!h-[38px] w-[190px] sm:w-[215px] bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200/60 dark:hover:bg-slate-700/60 border border-slate-200/70 dark:border-slate-700/70 text-xs font-medium text-slate-800 dark:text-slate-200 shadow-none rounded-xl px-3 cursor-pointer transition-colors focus-visible:ring-2 focus-visible:ring-blue-500">
                  <SelectValue placeholder="Sort flights by">
                    {(val) => (val && SORT_LABELS[val]) ? SORT_LABELS[val] : "Price: Lowest to Highest"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200/80 dark:border-slate-800/80 rounded-xl shadow-xl z-50 p-1 text-slate-800 dark:text-slate-200">
                  <SelectItem value="price_asc">Price: Lowest to Highest</SelectItem>
                  <SelectItem value="price_desc">Price: Highest to Lowest</SelectItem>
                  <SelectItem value="departure_asc">Earliest Departure</SelectItem>
                  <SelectItem value="seats_desc">Seat Availability</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* Results Body: Loading Skeletons, Empty State, or Scheduled Flights */}
        {isLoading ? (
          viewMode === "grid" ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div
                  key={idx}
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
              ))}
            </div>
          ) : (
            <div className="space-y-4">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl p-6 bg-white dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 animate-pulse flex flex-col lg:flex-row items-center justify-between gap-6"
                >
                  <div className="h-10 w-44 bg-slate-200 dark:bg-slate-800 rounded-xl" />
                  <div className="h-12 w-80 bg-slate-100 dark:bg-slate-800/60 rounded-xl" />
                  <div className="h-10 w-36 bg-slate-200 dark:bg-slate-800 rounded-xl" />
                </div>
              ))}
            </div>
          )
        ) : sortedFlights.length === 0 ? (
          <div className="rounded-2xl p-10 sm:p-14 text-center bg-white/90 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800/80 shadow-sm backdrop-blur-xl">
            <div className="w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-950/70 border border-blue-200 dark:border-blue-800 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto mb-4">
              <CalendarX className="w-7 h-7" />
            </div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
              No Scheduled Flights Found
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto mb-6 leading-relaxed">
              We couldn't find any direct routes matching your selected departure and arrival
              destinations. Try adjusting your airports or resetting filters.
            </p>
            <button
              onClick={handleClearFilters}
              className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-semibold text-xs px-5 py-2.5 rounded-xl shadow-sm shadow-blue-500/25 transition-all cursor-pointer"
            >
              <Search className="w-4 h-4" />
              <span>Clear Filters & Show All Flights</span>
            </button>
          </div>
        ) : viewMode === "grid" ? (
          /* =====================================================================
             GRID VIEW: 100% CONSISTENT WITH LANDING PAGE SCHEDULED ROUTE CARDS
          ===================================================================== */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {sortedFlights.map((flight) => {
              const isSoldOut = flight.remaining_seats === 0;
              const isCriticallyLow = flight.remaining_seats > 0 && flight.remaining_seats <= 5;
              const hasAmpleSeats = flight.remaining_seats > 10;

              return (
                <div
                  key={flight.flight_id}
                  className="group relative rounded-2xl p-6 bg-white dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 hover:border-blue-500/40 dark:hover:border-blue-500/40 shadow-sm hover:shadow-xl hover:-translate-y-0.5 transition-all duration-300 flex flex-col justify-between"
                >
                  <div>
                    {/* Top Bar: Flight Number & Seat Availability Pill */}
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <span className="text-xs font-mono font-bold text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800/80 px-2.5 py-1 rounded-md border border-slate-200/60 dark:border-slate-700/60">
                        {flight.flight_number || `#FL-${flight.flight_id}`}
                      </span>

                      {/* Seat Availability Pill */}
                      {isSoldOut ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800">
                          <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                          <span>Sold Out</span>
                        </span>
                      ) : hasAmpleSeats ? (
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

                  {/* Bottom Bar: Base Fare & Select Action Button */}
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
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          / person
                        </span>
                      </div>
                    </div>

                    {isSoldOut ? (
                      <button
                        disabled
                        className="inline-flex items-center gap-1 bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-600 px-4 py-2 rounded-xl text-xs font-semibold cursor-not-allowed"
                      >
                        Sold Out
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          window.location.href = `/book/${flight.flight_id}`;
                        }}
                        className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white px-4 py-2 rounded-xl text-xs font-semibold shadow-sm shadow-blue-500/25 transition-all cursor-pointer"
                      >
                        <span>Select Flight</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* =====================================================================
             LIST VIEW: FULL-WIDTH HORIZONTAL AIRLINE ITINERARY STRIP
          ===================================================================== */
          <div className="space-y-4">
            {sortedFlights.map((flight) => {
              const isSoldOut = flight.remaining_seats === 0;
              const isCriticallyLow = flight.remaining_seats > 0 && flight.remaining_seats <= 5;
              const hasAmpleSeats = flight.remaining_seats > 10;

              return (
                <div
                  key={flight.flight_id}
                  className="group relative rounded-2xl p-5 sm:p-6 bg-white dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 hover:border-blue-500/40 dark:hover:border-blue-500/40 shadow-sm hover:shadow-xl hover:-translate-y-0.5 transition-all duration-300 flex flex-col lg:flex-row lg:items-center justify-between gap-6"
                >
                  {/* Left: Flight Number & Aircraft Pill */}
                  <div className="flex items-center gap-3.5 lg:w-52 shrink-0">
                    <div className="w-10 h-10 rounded-xl bg-blue-600/10 dark:bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
                      <Plane className="w-5 h-5 -rotate-45" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 rounded border border-slate-200/60 dark:border-slate-700/60">
                          {flight.flight_number || `#FL-${flight.flight_id}`}
                        </span>
                        <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
                          On Time
                        </span>
                      </div>
                      <div
                        className="text-xs text-slate-500 dark:text-slate-400 mt-1 truncate max-w-[150px]"
                        title={flight.aircraft_model}
                      >
                        {flight.aircraft_model || "Boeing 777"}
                      </div>
                    </div>
                  </div>

                  {/* Center: Integrated Timeline Vector */}
                  <div className="flex-1 flex items-center justify-between gap-4 max-w-2xl">
                    {/* Departure Info */}
                    <div className="text-left min-w-[120px]">
                      <div className="font-mono text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight leading-none">
                        {formatTimeOnly(flight.departure_time)}
                      </div>
                      <div className="flex items-baseline gap-1.5 mt-1">
                        <span className="font-mono text-base font-bold text-blue-600 dark:text-blue-400">
                          {flight.origin_code}
                        </span>
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 truncate">
                          {flight.origin_city}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                        {formatDateOnly(flight.departure_time)}
                      </div>
                    </div>

                    {/* Vector Center */}
                    <div className="flex-1 px-2 flex flex-col items-center justify-center">
                      <span className="text-[11px] font-mono font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        {calculateDuration(flight.departure_time, flight.arrival_time)}
                      </span>
                      <div className="w-full max-w-[180px] flex items-center gap-1">
                        <div className="h-1.5 w-1.5 rounded-full bg-blue-600 dark:bg-blue-400 shrink-0" />
                        <div className="flex-1 border-t border-dashed border-slate-300 dark:border-slate-700 relative flex items-center justify-center">
                          <Plane className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 rotate-90 absolute" />
                        </div>
                        <div className="h-1.5 w-1.5 rounded-full bg-blue-600 dark:bg-blue-400 shrink-0" />
                      </div>
                      <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 dark:text-slate-500 mt-1">
                        Direct Nonstop
                      </span>
                    </div>

                    {/* Arrival Info */}
                    <div className="text-right min-w-[120px]">
                      <div className="font-mono text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight leading-none">
                        {formatTimeOnly(flight.arrival_time)}
                      </div>
                      <div className="flex items-baseline justify-end gap-1.5 mt-1">
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 truncate">
                          {flight.destination_city}
                        </span>
                        <span className="font-mono text-base font-bold text-blue-600 dark:text-blue-400">
                          {flight.destination_code}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                        {formatDateOnly(flight.arrival_time)}
                      </div>
                    </div>
                  </div>

                  {/* Right: Seat Status, Single-Row Fare, and CTA */}
                  <div className="flex items-center justify-between lg:justify-end gap-4 sm:gap-6 pt-4 lg:pt-0 border-t lg:border-t-0 border-slate-100 dark:border-slate-800 shrink-0 lg:pl-6 lg:border-l lg:border-slate-200/60 dark:lg:border-slate-800/60">
                    {/* Single Row: Telemetry Pill + Single-Row Fare */}
                    <div className="flex items-center gap-3.5 sm:gap-4 flex-wrap sm:flex-nowrap">
                      {isSoldOut ? (
                        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300 border border-rose-200 dark:border-rose-800 whitespace-nowrap">
                          Sold Out
                        </span>
                      ) : hasAmpleSeats ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 whitespace-nowrap">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                          <span>{flight.remaining_seats} seats</span>
                        </span>
                      ) : isCriticallyLow ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300 border border-amber-200 dark:border-amber-800 whitespace-nowrap">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                          <span>Only {flight.remaining_seats} left</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 border border-blue-200 dark:border-blue-800 whitespace-nowrap">
                          <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                          <span>{flight.remaining_seats} seats</span>
                        </span>
                      )}

                      {/* Fare on a strict single row without line breaking */}
                      <div className="flex items-baseline gap-1 whitespace-nowrap">
                        <span className="font-mono text-2xl sm:text-3xl font-black text-slate-900 dark:text-white leading-none">
                          $
                          {typeof flight.base_fare === "number"
                            ? flight.base_fare.toFixed(0)
                            : flight.base_fare}
                        </span>
                        <span className="text-xs text-slate-400 font-medium whitespace-nowrap">
                          / person
                        </span>
                      </div>
                    </div>

                    {/* Select CTA */}
                    {isSoldOut ? (
                      <button
                        disabled
                        className="inline-flex items-center gap-1 bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-600 px-4 py-2.5 rounded-xl text-xs font-semibold cursor-not-allowed whitespace-nowrap"
                      >
                        Sold Out
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          window.location.href = `/book/${flight.flight_id}`;
                        }}
                        className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold shadow-sm shadow-blue-500/25 transition-all cursor-pointer whitespace-nowrap"
                      >
                        <span>Select Flight</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* =========================================================================
          ZONE 5: BAGGAGE POLICY MODAL (TRIGGERABLE FROM ANY PAGE)
      ========================================================================= */}
      {isBaggageModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-md bg-slate-950/60 transition-opacity"
        >
          <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-6 sm:p-8 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <button
              onClick={() => setIsBaggageModalOpen(false)}
              aria-label="Close modal"
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-950/80 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-blue-600 dark:text-blue-400">
                <Luggage className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  Baggage Policy & Fee Calculator
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Transparent calculations: 20kg free allowance + $15/kg excess
                </p>
              </div>
            </div>

            <div className="space-y-6">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Estimated Baggage Weight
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

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsBaggageModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-all cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MINIMALIST FOOTER
      ========================================================================= */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-500 dark:text-slate-400 text-xs py-10 transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <div className="w-7 h-7 rounded-lg bg-blue-600/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Plane className="w-4 h-4 -rotate-45" />
            </div>
            <span>© 2026 SkyTrust Airlines Inc. All rights reserved.</span>
          </div>

          <div className="flex items-center gap-6 font-medium">
            <a href="/flights" className="text-blue-600 dark:text-blue-400 font-semibold transition-colors">
              Flight Discovery
            </a>
            <button
              onClick={() => setIsBaggageModalOpen(true)}
              className="hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              Baggage Rules
            </button>
            <a href="/login" className="hover:text-slate-900 dark:hover:text-white transition-colors">
              Passenger Portal
            </a>
          </div>

          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px] font-mono">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
            </span>
            <span className="text-slate-700 dark:text-slate-300 font-medium">
              Network Real-Time Telemetry
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
