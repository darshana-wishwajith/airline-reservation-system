import { API_BASE_URL } from "../lib/api";
import { useState, useEffect, useMemo } from "react";
import {
  Plane,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  X,
  AlertTriangle,
  AlertCircle,
  ShieldCheck,
  Luggage,
  Users,
  CreditCard,
  Lock,
  Sun,
  Moon,
  Loader2,
  ChevronRight,
  Ticket,
  Download,
  Scale,
  Zap,
  Crown,
  Briefcase,
  Search,
  Globe,
} from "lucide-react";
import { useTheme } from "@/components/ui/theme-provider";
import { Input } from "@/components/ui/input";

/* =========================================================================
   TYPE DEFINITIONS & DATA CONTRACTS
========================================================================= */
export interface FlightDetail {
  flight_id: number;
  flight_number?: string;
  origin_code: string;
  origin_city: string;
  origin_airport: string;
  destination_code: string;
  destination_city: string;
  destination_airport: string;
  departure_time: string;
  arrival_time: string;
  base_fare: number;
  aircraft_model: string;
  capacity: number;
  booked_seats: number;
  occupied_seats: string[];
}

export interface PassengerProfile {
  id?: number;
  first_name: string;
  last_name: string;
  email: string;
  passport: string;
  mobile?: string;
}

/* =========================================================================
   CABIN SEAT CATEGORIES (First, Business, Economy)
   Real-world commercial aviation tiered seating configuration
========================================================================= */
export type CabinClassType = "first" | "business" | "economy";

export interface CabinClassConfig {
  type: CabinClassType;
  name: string;
  shortName: string;
  rowRange: [number, number]; // inclusive
  surcharge: number; // Cost added to base fare (Economy = 0.0)
  pitch: string;
  badgeBg: string;
  borderClass: string;
  features: string[];
}

const CABIN_CLASSES: Record<CabinClassType, CabinClassConfig> = {
  first: {
    type: "first",
    name: "First Class",
    shortName: "First",
    rowRange: [1, 2],
    surcharge: 350.0, // +$350 premium
    pitch: "60\" Lie-Flat Suite",
    badgeBg: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-700/60",
    borderClass: "border-amber-300 dark:border-amber-700/60",
    features: ["Private Luxury Suite", "Michelin-curated Dining", "Champagne Service", "Dedicated Escort"],
  },
  business: {
    type: "business",
    name: "Business Class",
    shortName: "Business",
    rowRange: [3, 7],
    surcharge: 150.0, // +$150 premium
    pitch: "38\" Executive Recliner",
    badgeBg: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800",
    borderClass: "border-blue-200 dark:border-blue-800",
    features: ["Executive Ergonomic Recliner", "SkyClub Lounge Access", "Priority Boarding", "Dedicated Overhead Storage"],
  },
  economy: {
    type: "economy",
    name: "Economy Class",
    shortName: "Economy",
    rowRange: [8, 25],
    surcharge: 0.0, // Equal to base fare ($0 extra)
    pitch: "31\" Standard Pitch",
    badgeBg: "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700",
    borderClass: "border-slate-200 dark:border-slate-700",
    features: ["Contoured Ergonomic Seating", "Complimentary Meal & Beverage", "Personal HD IFE Display", "20kg Included Baggage"],
  },
};

function getSeatCabinClass(seatCoord: string): CabinClassConfig {
  const row = parseInt(seatCoord.replace(/[A-Z]/g, ""), 10);
  if (row <= 2) return CABIN_CLASSES.first;
  if (row <= 7) return CABIN_CLASSES.business;
  return CABIN_CLASSES.economy;
}

/* =========================================================================
   VERIFIED MOCK FALLBACK INVENTORY
========================================================================= */
const MOCK_FLIGHT_CATALOG: Record<number, FlightDetail> = {
  101: {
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
    base_fare: 850.0,
    aircraft_model: "Boeing 777-300ER",
    capacity: 150,
    booked_seats: 24,
    occupied_seats: [
      "1A", "1B", "2C", "3D", "4F", "5A", "6B", "7C", "8E", "9F",
      "12A", "12B", "14C", "15D", "16F", "18A", "19B", "20C", "21D", "22E",
    ],
  },
  102: {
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
    base_fare: 720.0,
    aircraft_model: "Airbus A350-900",
    capacity: 150,
    booked_seats: 18,
    occupied_seats: [
      "1A", "1B", "1C", "2D", "3F", "5A", "5B",
      "7C", "8D", "12C", "14D", "15A", "15B",
      "18E", "20F", "22A", "22B", "25C",
    ],
  },
  103: {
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
    base_fare: 540.0,
    aircraft_model: "Boeing 787-9 Dreamliner",
    capacity: 150,
    booked_seats: 26,
    occupied_seats: ["1A", "2B", "3C", "4D", "6E", "10A", "11B", "12C", "14D", "17F", "20A", "22C"],
  },
  104: {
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
    base_fare: 960.0,
    aircraft_model: "Airbus A380-800",
    capacity: 150,
    booked_seats: 38,
    occupied_seats: ["1A", "1B", "1C", "1D", "2A", "2B", "5C", "6D", "8F", "12A", "12B", "14E", "15F", "20A"],
  },
  105: {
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
    base_fare: 610.0,
    aircraft_model: "Boeing 777-300ER",
    capacity: 150,
    booked_seats: 42,
    occupied_seats: ["1A", "1C", "2B", "3D", "4F", "7A", "8C", "12C", "12D", "14F", "18A", "22B", "24D"],
  },
  106: {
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
    base_fare: 390.0,
    aircraft_model: "Airbus A320neo",
    capacity: 150,
    booked_seats: 12,
    occupied_seats: ["1A", "2B", "5C", "9D", "12F", "15A", "18C"],
  },
};

/* =========================================================================
   DATE & TIME FORMATTING HELPERS
========================================================================= */
function formatTimeOnly(isoString?: string): string {
  if (!isoString) return "--:--";
  try {
    const d = new Date(isoString);
    return new Intl.DateTimeFormat("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(d);
  } catch {
    return "--:--";
  }
}

function formatDateOnly(isoString?: string): string {
  if (!isoString) return "---, --- --";
  try {
    const d = new Date(isoString);
    return new Intl.DateTimeFormat("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(d);
  } catch {
    return "---, --- --";
  }
}

function calculateDuration(deptIso?: string, arrIso?: string): string {
  if (!deptIso || !arrIso) return "--h --m";
  try {
    const d1 = new Date(deptIso).getTime();
    const d2 = new Date(arrIso).getTime();
    let diffMs = d2 - d1;
    if (diffMs < 0) diffMs += 24 * 60 * 60 * 1000;
    const hours = Math.floor(diffMs / (1000 * 60 * 60));
    const mins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
    return `${hours}h ${mins}m`;
  } catch {
    return "--h --m";
  }
}

/* Format credit card number with spaces every 4 digits */
function formatCardNumber(value: string): string {
  const digitsOnly = value.replace(/\D/g, "").slice(0, 16);
  const parts = digitsOnly.match(/[\s\S]{1,4}/g) || [];
  return parts.join(" ");
}

/* Format card expiry date with auto slash MM/YY */
function formatExpiry(value: string): string {
  const digitsOnly = value.replace(/\D/g, "").slice(0, 4);
  if (digitsOnly.length <= 2) return digitsOnly;
  return `${digitsOnly.slice(0, 2)}/${digitsOnly.slice(2, 4)}`;
}

/* =========================================================================
   MAIN CABIN SEAT SELECTOR & CHECKOUT COMPONENT
========================================================================= */
export default function SeatBookingCheckoutPage() {
  const { theme, setTheme } = useTheme();

  // Helper to extract flight ID from route or query params
  const initialFlightId = useMemo(() => {
    if (typeof window === "undefined") return 102;
    // Check path like /book/:flight_id or /booking/:flight_id
    const pathMatch = window.location.pathname.match(/\/book(?:ing)?\/(\d+)/);
    if (pathMatch && pathMatch[1]) return parseInt(pathMatch[1], 10);

    // Check search params like ?flight_id=102
    const searchParam = new URLSearchParams(window.location.search).get("flight_id");
    if (searchParam) return parseInt(searchParam, 10);

    return 102; // Default fallback
  }, []);

  // Flight & Seat Selection State
  const [flight, setFlight] = useState<FlightDetail>(() => {
    return MOCK_FLIGHT_CATALOG[initialFlightId] || MOCK_FLIGHT_CATALOG[102];
  });
  const [selectedSeats, setSelectedSeats] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Per-Seat Baggage Surcharge & Excess Weight Configuration (Integrated with Landing Page policy)
  const [seatBaggage, setSeatBaggage] = useState<Record<string, number>>({});
  const [activeBaggageSeat, setActiveBaggageSeat] = useState<string | null>(null);
  const [isBaggageModalOpen, setIsBaggageModalOpen] = useState<boolean>(false);
  const freeAllowance = 20; // 20kg complimentary per ticket
  const excessRatePerKg = 15; // $15 per excess kg

  // Concurrency Conflict & Error Notice State
  const [collisionWarning, setCollisionWarning] = useState<string | null>(null);
  const [generalError, setGeneralError] = useState<string | null>(null);

  // Simulated Payment Gateway Dialog State
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  // Simulated Payment Form Fields
  const [cardDetails, setCardDetails] = useState({
    name: "Darshana Wishwajith",
    number: "4242 4242 4242 4242",
    expiry: "12/28",
    cvc: "888",
    postalCode: "10001",
    saveCard: true,
  });

  // Booking Success Modal & Digital Ticket State
  const [bookingConfirmation, setBookingConfirmation] = useState<{
    reference: string;
    seats: string[];
    totalPaid: number;
    flight: FlightDetail;
    passenger: PassengerProfile;
    seatBaggageBreakdown: Array<{ seat: string; weight: number; excessKg: number; surcharge: number }>;
    totalBaggageFee: number;
    seatClassBreakdown: Array<{
      seat: string;
      className: string;
      classType: CabinClassType;
      surcharge: number;
      seatFare: number;
    }>;
    totalClassUpgradeFee: number;
    paymentInfo: {
      method: string;
      transactionId: string;
      cardLast4?: string;
      timestamp: string;
    };
  } | null>(null);

  // Passenger Contact Details State
  const [passenger, setPassenger] = useState<PassengerProfile>({
    first_name: "Darshana",
    last_name: "Wishwajith",
    email: "darshana@skytrust.com",
    passport: "N8923411",
    mobile: "+94 77 123 4567",
  });

  // Theme Detection Helper
  const isDark =
    theme === "dark" ||
    (theme === "system" &&
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);

  const toggleTheme = () => {
    setTheme(isDark ? "light" : "dark");
  };

  // 1. Fetch live flight data & occupied seats from Flask backend if available
  useEffect(() => {
    let isMounted = true;

    const fetchLiveFlight = async () => {
      try {
        // Try live endpoints
        const res = await fetch(`${API_BASE_URL}/api/flights/${flight.flight_id}`);
        if (res.ok) {
          const liveData = await res.json();
          if (isMounted && liveData) {
            setFlight((prev) => ({
              ...prev,
              ...liveData,
              occupied_seats: liveData.occupied_seats || prev.occupied_seats,
            }));
          }
        }
      } catch {
        // Graceful fallback to verified offline mock
      }
    };

    fetchLiveFlight();
    return () => {
      isMounted = false;
    };
  }, [flight.flight_id]);

  // 2. Fetch authenticated passenger profile from /api/me
  useEffect(() => {
    let isMounted = true;
    const fetchPassenger = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/me`, {
          credentials: "include",
        });
        if (res.ok) {
          const data = await res.json();
          if (isMounted && data?.user_data) {
            setPassenger({
              id: data.user_data.id,
              first_name: data.user_data.first_name || "Guest",
              last_name: data.user_data.last_name || "Traveler",
              email: data.user_data.email || "",
              passport: data.user_data.passport || "",
              mobile: data.user_data.mobile || "",
            });
          }
        }
      } catch {
        // Keep default guest profile for offline resilience
      }
    };

    fetchPassenger();
    return () => {
      isMounted = false;
    };
  }, []);

  // 3. Seat Matrix Configuration (Rows 1 to 25, 3-3 Configuration)
  const rows = useMemo(() => {
    return Array.from({ length: 25 }, (_, i) => i + 1);
  }, []);
  const leftColumns = ["A", "B", "C"];
  const rightColumns = ["D", "E", "F"];

  // 4. Handle Seat Click / Toggle
  const handleSeatClick = (seatCoord: string) => {
    // Clear previous collision notices on user action
    if (collisionWarning) setCollisionWarning(null);
    if (generalError) setGeneralError(null);

    // Check if seat is occupied
    if (flight.occupied_seats.includes(seatCoord)) {
      return; // Non-clickable
    }

    // Toggle seat selection
    setSelectedSeats((prev) => {
      if (prev.includes(seatCoord)) {
        return prev.filter((s) => s !== seatCoord);
      }
      if (prev.length >= 6) {
        setGeneralError("Maximum of 6 seats can be reserved per transaction.");
        return prev;
      }
      return [...prev, seatCoord];
    });
  };

  // Remove individual seat from manifest chip
  const handleRemoveSeat = (seatCoord: string) => {
    setSelectedSeats((prev) => prev.filter((s) => s !== seatCoord));
  };

  // 5. Per-Seat Baggage State Helpers & Calculations
  const currentActiveSeat = useMemo(() => {
    if (activeBaggageSeat && selectedSeats.includes(activeBaggageSeat)) {
      return activeBaggageSeat;
    }
    return selectedSeats[0] || null;
  }, [activeBaggageSeat, selectedSeats]);

  const getSeatWeight = (seatCoord: string) => seatBaggage[seatCoord] ?? 20;

  const updateSeatBaggage = (seatCoord: string, weight: number) => {
    setSeatBaggage((prev) => ({ ...prev, [seatCoord]: weight }));
  };

  const applyWeightToAllSeats = (weight: number) => {
    setSeatBaggage((prev) => {
      const next = { ...prev };
      selectedSeats.forEach((s) => {
        next[s] = weight;
      });
      return next;
    });
  };

  // Pricing Calculations (Airfare + Cabin Class Upgrades + Aviation Infrastructure + Individual Seat Baggage)
  const aviationSecurityFeePerSeat = 35.0;
  const seatCount = selectedSeats.length;
  const subtotalBaseFare = seatCount * flight.base_fare;

  // Individual Per-Seat Cabin Class Upgrades Breakdown
  const seatClassBreakdown = useMemo(() => {
    return selectedSeats.map((seat) => {
      const cabin = getSeatCabinClass(seat);
      return {
        seat,
        cabin,
        className: cabin.name,
        classType: cabin.type,
        surcharge: cabin.surcharge,
        seatFare: flight.base_fare + cabin.surcharge,
      };
    });
  }, [selectedSeats, flight.base_fare]);

  const totalClassUpgradeFee = useMemo(() => {
    return seatClassBreakdown.reduce((sum, item) => sum + item.surcharge, 0);
  }, [seatClassBreakdown]);

  const firstClassSeats = useMemo(
    () => seatClassBreakdown.filter((s) => s.classType === "first"),
    [seatClassBreakdown]
  );
  const businessClassSeats = useMemo(
    () => seatClassBreakdown.filter((s) => s.classType === "business"),
    [seatClassBreakdown]
  );
  const economySeats = useMemo(
    () => seatClassBreakdown.filter((s) => s.classType === "economy"),
    [seatClassBreakdown]
  );

  const totalAviationFee = seatCount * aviationSecurityFeePerSeat;

  // Individual Per-Seat Baggage Surcharge Calculations
  const seatBaggageBreakdown = useMemo(() => {
    return selectedSeats.map((seat) => {
      const weight = seatBaggage[seat] ?? 20;
      const excessKg = Math.max(0, weight - freeAllowance);
      const surcharge = excessKg * excessRatePerKg;
      return {
        seat,
        weight,
        excessKg,
        surcharge,
      };
    });
  }, [selectedSeats, seatBaggage]);

  const totalExcessBaggageFee = useMemo(() => {
    return seatBaggageBreakdown.reduce((sum, item) => sum + item.surcharge, 0);
  }, [seatBaggageBreakdown]);

  // Grand total including base fare + cabin tier surcharges + airport taxes + baggage fees
  const totalBookingAmount =
    subtotalBaseFare + totalClassUpgradeFee + totalAviationFee + totalExcessBaggageFee;

  // 6. Simulated Card Payment Gateway & Multi-Seat Booking Transaction
  const handleOpenPaymentModal = () => {
    if (selectedSeats.length === 0) return;
    setPaymentError(null);
    setIsProcessingPayment(false);
    setIsPaymentModalOpen(true);
  };

  const handleExecutePayment = async () => {
    if (selectedSeats.length === 0 || isSubmitting || isProcessingPayment) return;

    setIsProcessingPayment(true);
    setIsSubmitting(true);
    setPaymentError(null);
    setCollisionWarning(null);

    const txnId = `TXN-SKY${Math.floor(10000000 + Math.random() * 90000000)}`;
    const cardLast4 = cardDetails.number.replace(/\s+/g, "").slice(-4) || "4242";
    const paymentTimestamp = new Date().toISOString();

    const paymentInfo = {
      method: `Card (•••• ${cardLast4})`,
      transactionId: txnId,
      cardLast4,
      timestamp: paymentTimestamp,
    };

    try {
      // Simulate fast payment authorization handshake
      await new Promise((resolve) => setTimeout(resolve, 800));

      const bookingPayload = {
        flight_id: flight.flight_id,
        seat_numbers: selectedSeats,
        seat_classes: seatClassBreakdown.map((s) => ({
          seat: s.seat,
          class_type: s.classType,
          class_name: s.className,
          surcharge: s.surcharge,
          fare: s.seatFare,
        })),
        total_class_upgrade_fee: totalClassUpgradeFee,
        seat_baggage: seatBaggageBreakdown,
        total_baggage_fee: totalExcessBaggageFee,
        total_amount: totalBookingAmount,
        payment: paymentInfo,
      };

      let response: Response | null = null;
      try {
        response = await fetch(`${API_BASE_URL}/api/create-booking`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify(bookingPayload),
        });

        if (response.status === 404) {
          response = await fetch(`${API_BASE_URL}/api/book`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify(bookingPayload),
          });
        }
      } catch {
        // Backend offline during local session, will proceed to simulation
      }

      // Handle 409 Conflict: seat occupied
      if (response && response.status === 409) {
        const errorData = await response.json().catch(() => ({}));
        const conflictedSeats = selectedSeats.filter((s) =>
          errorData.error?.includes(s)
        );
        const contestedSeat = conflictedSeats[0] || selectedSeats[0];

        setFlight((prev) => ({
          ...prev,
          occupied_seats: [...prev.occupied_seats, contestedSeat],
        }));
        setSelectedSeats((prev) => prev.filter((s) => s !== contestedSeat));

        setIsProcessingPayment(false);
        setPaymentError(
          `Payment voided: Seat ${contestedSeat} was booked by another traveler. Your card was not charged.`
        );
        return;
      }

      // Handle 401 Unauthorized
      if (response && response.status === 401) {
        setIsProcessingPayment(false);
        setPaymentError("Session expired. Please sign in to authenticate your booking.");
        return;
      }

      const confirmationRef = `SKY-${Math.floor(100000 + Math.random() * 900000)}`;
      setBookingConfirmation({
        reference: confirmationRef,
        seats: selectedSeats,
        totalPaid: totalBookingAmount,
        flight,
        passenger,
        seatBaggageBreakdown,
        totalBaggageFee: totalExcessBaggageFee,
        seatClassBreakdown,
        totalClassUpgradeFee,
        paymentInfo,
      });

      setIsPaymentModalOpen(false);
    } catch {
      // Graceful offline fallback simulation
      const simulatedRef = `SKY-${Math.floor(100000 + Math.random() * 900000)}`;
      setBookingConfirmation({
        reference: simulatedRef,
        seats: selectedSeats,
        totalPaid: totalBookingAmount,
        flight,
        passenger,
        seatBaggageBreakdown,
        totalBaggageFee: totalExcessBaggageFee,
        seatClassBreakdown,
        totalClassUpgradeFee,
        paymentInfo,
      });

      setIsPaymentModalOpen(false);
    } finally {
      setIsSubmitting(false);
      setIsProcessingPayment(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B0F19] text-slate-900 dark:text-slate-100 font-sans transition-colors duration-200 selection:bg-blue-500/20 selection:text-blue-600 flex flex-col justify-between">
      {/* =========================================================================
          ZONE 1: CLEAN GLOBAL NAVIGATION BAR (IDENTICAL TO LANDING PAGE)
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

          {/* Center Navigation Links (Matching Landing Page) */}
          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a
              href="/flights"
              className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors flex items-center gap-1.5"
            >
              <Search className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>Search Flights</span>
            </a>
            <a
              href="/flights#popular-routes"
              className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors flex items-center gap-1.5"
            >
              <Globe className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>Popular Routes</span>
            </a>
            <button
              type="button"
              onClick={() => setIsBaggageModalOpen(true)}
              className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Luggage className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>Baggage Policy</span>
            </button>
          </nav>

          {/* Right Action Cluster */}
          <div className="flex items-center gap-3">
            {/* Passenger Profile Pill */}
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100/80 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70 text-xs text-slate-700 dark:text-slate-300 font-medium">
              <Users className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>
                {passenger.first_name} {passenger.last_name}
              </span>
            </div>

            {/* Theme Toggle Button */}
            <button
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 cursor-pointer"
            >
              {isDark ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-slate-600" />
              )}
            </button>

            {/* Change Flight CTA */}
            <a
              href="/flights"
              className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white rounded-lg px-3.5 py-2 text-xs font-semibold transition-all shadow-sm shadow-blue-500/20"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Change Flight</span>
            </a>
          </div>
        </div>

        {/* Global Breadcrumb Context Strip */}
        <div className="border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-900/40">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <div className="flex items-center gap-2 flex-wrap">
              <a href="/" className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
                Home
              </a>
              <ChevronRight className="w-3 h-3 text-slate-300 dark:text-slate-600" />
              <a href="/flights" className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
                Flights
              </a>
              <ChevronRight className="w-3 h-3 text-slate-300 dark:text-slate-600" />
              <span className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                <span className="font-mono text-blue-600 dark:text-blue-400">{flight.flight_number || `#FL-${flight.flight_id}`}</span>
                <span>• {flight.origin_code} ➔ {flight.destination_code}</span>
              </span>
              <ChevronRight className="w-3 h-3 text-slate-300 dark:text-slate-600" />
              <span className="text-blue-600 dark:text-blue-400 font-medium">Seat Selector & Checkout</span>
            </div>

            <div className="hidden md:flex items-center gap-2 font-mono text-[11px] text-slate-500">
              <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Live Cabin Inventory</span>
            </div>
          </div>
        </div>
      </header>

      {/* =========================================================================
          BACKGROUND AMBIENT GLOW ORBS CONTAINER (-z-10)
      ========================================================================= */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none -z-10">
        <div className="absolute top-10 left-1/4 w-[550px] h-[550px] rounded-full bg-gradient-to-br from-blue-600/15 via-sky-400/10 to-transparent blur-3xl" />
        <div className="absolute top-60 right-1/4 w-[500px] h-[500px] rounded-full bg-gradient-to-bl from-indigo-600/15 via-blue-500/10 to-transparent blur-3xl" />
      </div>

      {/* =========================================================================
          MAIN 2-COLUMN VIEWPORT LAYOUT (relative z-10)
      ========================================================================= */}
      <main className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-16">
        {/* Concurrency Conflict / Seat Collision Alert Callout */}
        {collisionWarning && (
          <div className="mb-6 rounded-2xl p-4 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/80 text-amber-900 dark:text-amber-200 flex items-start gap-3 animate-in fade-in slide-in-from-top-2 duration-200">
            <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="flex-1 text-xs sm:text-sm">
              <span className="font-bold">Seat Conflict Detected: </span>
              {collisionWarning}
            </div>
            <button
              onClick={() => setCollisionWarning(null)}
              className="text-amber-700 dark:text-amber-300 hover:opacity-75 p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* General Error Notice */}
        {generalError && (
          <div className="mb-6 rounded-2xl p-4 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/80 text-rose-900 dark:text-rose-200 flex items-start gap-3 animate-in fade-in duration-200">
            <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <div className="flex-1 text-xs sm:text-sm">
              <span className="font-bold">Notice: </span>
              {generalError}
            </div>
            <button
              onClick={() => setGeneralError(null)}
              className="text-rose-700 dark:text-rose-300 hover:opacity-75 p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* ===================================================================
              COLUMN 1: INTERACTIVE ORTHOGRAPHIC CABIN SEAT GRID (lg:col-span-7)
          =================================================================== */}
          <section className="lg:col-span-7 space-y-6">
            {/* Flight Route Banner Card */}
            <div className="backdrop-blur-xl bg-white/90 dark:bg-slate-900/90 border border-slate-200/90 dark:border-slate-800/90 rounded-2xl p-5 sm:p-6 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                {/* Route Pill & Number */}
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 rounded-md border border-slate-200/70 dark:border-slate-700/70">
                      {flight.flight_number || `#FL-${flight.flight_id}`}
                    </span>
                    <span className="text-xs font-mono font-semibold text-blue-600 dark:text-blue-400">
                      {flight.aircraft_model}
                    </span>
                  </div>
                  <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
                    <span>{flight.origin_city}</span>
                    <span className="text-blue-600 dark:text-blue-400 font-mono text-lg font-bold">
                      ({flight.origin_code})
                    </span>
                    <ArrowRight className="w-4 h-4 text-slate-400" />
                    <span>{flight.destination_city}</span>
                    <span className="text-blue-600 dark:text-blue-400 font-mono text-lg font-bold">
                      ({flight.destination_code})
                    </span>
                  </h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Departure scheduled for{" "}
                    <span className="font-mono font-medium text-slate-700 dark:text-slate-300">
                      {formatDateOnly(flight.departure_time)}
                    </span>{" "}
                    at{" "}
                    <span className="font-mono font-bold text-slate-900 dark:text-white">
                      {formatTimeOnly(flight.departure_time)}
                    </span>
                  </p>
                </div>

                {/* Return to Discovery CTA */}
                <a
                  href="/flights"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400 transition-colors self-start sm:self-center"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Change Flight</span>
                </a>
              </div>

              {/* Cabin Seat Legend Bar */}
              <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-3 flex-wrap text-xs">
                <div className="flex items-center gap-1.5">
                  <div className="w-4 h-4 rounded border border-amber-400/80 bg-amber-100 dark:bg-amber-950/60" />
                  <span className="text-slate-700 dark:text-slate-300 font-medium">
                    First (+$350)
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-4 h-4 rounded border border-blue-400/80 bg-blue-100 dark:bg-blue-950/60" />
                  <span className="text-slate-700 dark:text-slate-300 font-medium">
                    Business (+$150)
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-4 h-4 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
                  <span className="text-slate-600 dark:text-slate-400 font-medium">
                    Economy (Base)
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-4 h-4 rounded bg-blue-600 shadow-sm shadow-blue-500/30" />
                  <span className="text-slate-900 dark:text-white font-semibold">
                    Selected
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-4 h-4 rounded bg-slate-200 dark:bg-slate-800 opacity-70" />
                  <span className="text-slate-400 dark:text-slate-500">
                    Occupied
                  </span>
                </div>
              </div>
            </div>

            {/* Real-World 3-Tier Cabin Class Overview Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* First Class Card */}
              <div className="backdrop-blur-xl bg-amber-50/40 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-800/50 rounded-2xl p-3.5 space-y-1">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800 dark:text-amber-300">
                    <Crown className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                    <span>First Class</span>
                  </div>
                  <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200">
                    +$350.00
                  </span>
                </div>
                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  Rows 1–2 • 12 Suites
                </div>
                <div className="text-[10px] text-slate-600 dark:text-slate-400 leading-tight">
                  60" Lie-Flat • Fine Dining & Champagne
                </div>
              </div>

              {/* Business Class Card */}
              <div className="backdrop-blur-xl bg-blue-50/40 dark:bg-blue-950/20 border border-blue-200/80 dark:border-blue-800/50 rounded-2xl p-3.5 space-y-1">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-blue-800 dark:text-blue-300">
                    <Briefcase className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                    <span>Business</span>
                  </div>
                  <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 dark:bg-blue-900/60 dark:text-blue-200">
                    +$150.00
                  </span>
                </div>
                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  Rows 3–7 • 30 Seats
                </div>
                <div className="text-[10px] text-slate-600 dark:text-slate-400 leading-tight">
                  38" Pitch • SkyClub Lounge Access
                </div>
              </div>

              {/* Economy Class Card */}
              <div className="backdrop-blur-xl bg-slate-50/60 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-700/60 rounded-2xl p-3.5 space-y-1">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                    <Plane className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400" />
                    <span>Economy</span>
                  </div>
                  <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                    Base Fare ($0)
                  </span>
                </div>
                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  Rows 8–25 • 108 Seats
                </div>
                <div className="text-[10px] text-slate-600 dark:text-slate-400 leading-tight">
                  31" Pitch • Free Meals & 20kg Bag
                </div>
              </div>
            </div>

            {/* Orthographic Airplane Fuselage Container */}
            <div className="relative backdrop-blur-xl bg-white/90 dark:bg-slate-900/90 border border-slate-200/90 dark:border-slate-800/90 rounded-3xl p-4 sm:p-8 shadow-sm transition-all overflow-hidden">
              {/* Airplane Nose Cone / Cockpit Header */}
              <div className="mx-auto max-w-[280px] sm:max-w-xs mb-8">
                <div className="relative h-14 sm:h-16 rounded-t-[100px] sm:rounded-t-[120px] border-t-2 border-x-2 border-slate-300 dark:border-slate-700 bg-slate-100/60 dark:bg-slate-800/40 flex items-center justify-center">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <Plane className="w-3.5 h-3.5 -rotate-45 text-blue-600 dark:text-blue-400" />
                    <span>Cockpit • Forward</span>
                  </div>
                </div>
              </div>

              {/* Cabin Seat Matrix */}
              <div className="max-w-md mx-auto space-y-2.5">
                {/* Column Letters Indicator */}
                <div className="flex items-center justify-between px-2 text-xs font-mono font-bold text-slate-400 dark:text-slate-500 pb-2 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2 sm:gap-2.5 w-[120px] sm:w-[138px] justify-between">
                    <span className="w-8 sm:w-10 text-center">A</span>
                    <span className="w-8 sm:w-10 text-center">B</span>
                    <span className="w-8 sm:w-10 text-center">C</span>
                  </div>
                  <div className="w-8 sm:w-10 text-center text-[10px] uppercase text-slate-300 dark:text-slate-600 tracking-wider">
                    Aisle
                  </div>
                  <div className="flex items-center gap-2 sm:gap-2.5 w-[120px] sm:w-[138px] justify-between">
                    <span className="w-8 sm:w-10 text-center">D</span>
                    <span className="w-8 sm:w-10 text-center">E</span>
                    <span className="w-8 sm:w-10 text-center">F</span>
                  </div>
                </div>

                {/* Rows Loop */}
                {rows.map((row) => {
                  const isExitRow = row === 12;
                  const isFirstClassRow = row <= 2;
                  const isBusinessClassRow = row >= 3 && row <= 7;

                  return (
                    <div key={row} className="relative">
                      {/* Section Marker Badges & Physical Bulkhead Dividers */}
                      {row === 1 && (
                        <div className="text-center bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/60 rounded-xl p-2 mb-2.5">
                          <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                            <Crown className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                            <span>First Class Private Suites • Rows 1–2</span>
                            <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-200/80 dark:bg-amber-900/80 text-amber-900 dark:text-amber-200">
                              +$350.00
                            </span>
                          </div>
                          <div className="text-[10px] text-amber-700/80 dark:text-amber-400/80 font-medium">
                            180° Lie-Flat • Fine Dining • Sommelier & Dedicated Escort
                          </div>
                        </div>
                      )}

                      {row === 3 && (
                        <div className="my-3 space-y-2">
                          {/* Bulkhead Divider & Galley Curtain */}
                          <div className="flex items-center gap-2">
                            <div className="flex-1 border-t border-dashed border-slate-300 dark:border-slate-700" />
                            <span className="text-[9px] font-mono uppercase tracking-widest text-slate-400 dark:text-slate-500 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md">
                              Bulkhead • Forward Galley
                            </span>
                            <div className="flex-1 border-t border-dashed border-slate-300 dark:border-slate-700" />
                          </div>

                          <div className="text-center bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800/60 rounded-xl p-2">
                            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-blue-800 dark:text-blue-300">
                              <Briefcase className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                              <span>Business Class • Rows 3–7</span>
                              <span className="text-[10px] px-1.5 py-0.2 rounded bg-blue-200/80 dark:bg-blue-900/80 text-blue-900 dark:text-blue-200">
                                +$150.00
                              </span>
                            </div>
                            <div className="text-[10px] text-blue-700/80 dark:text-blue-400/80 font-medium">
                              38" Pitch Executive Recliner • SkyClub Lounge • Priority Boarding
                            </div>
                          </div>
                        </div>
                      )}

                      {row === 8 && (
                        <div className="my-3 space-y-2">
                          {/* Mid-Cabin Divider & Lavatories */}
                          <div className="flex items-center gap-2">
                            <div className="flex-1 border-t border-dashed border-slate-300 dark:border-slate-700" />
                            <span className="text-[9px] font-mono uppercase tracking-widest text-slate-400 dark:text-slate-500 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md">
                              Mid-Cabin Divider • Restrooms
                            </span>
                            <div className="flex-1 border-t border-dashed border-slate-300 dark:border-slate-700" />
                          </div>

                          <div className="text-center bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-700/60 rounded-xl p-2">
                            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                              <Plane className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                              <span>Main Cabin Economy • Rows 8–25</span>
                              <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300">
                                Equal to Base Fare ($0)
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                              Ergonomic Seating • HD Entertainment • 20kg Included Baggage
                            </div>
                          </div>
                        </div>
                      )}

                      {isExitRow && (
                        <div className="text-[10px] font-mono font-bold text-emerald-600 dark:text-emerald-400 py-1 text-center bg-emerald-50/60 dark:bg-emerald-950/30 rounded-md mb-2">
                          Emergency Exit Row • Extra Legroom
                        </div>
                      )}

                      {/* Seat Row Grid */}
                      <div className="flex items-center justify-between px-1 sm:px-2">
                        {/* Left Triplet: A, B, C */}
                        <div className="flex items-center gap-1.5 sm:gap-2">
                          {leftColumns.map((col) => {
                            const coord = `${row}${col}`;
                            const isOccupied = flight.occupied_seats.includes(coord);
                            const isSelected = selectedSeats.includes(coord);
                            const cabin = getSeatCabinClass(coord);

                            return (
                              <button
                                key={coord}
                                type="button"
                                disabled={isOccupied}
                                onClick={() => handleSeatClick(coord)}
                                aria-label={`Seat ${coord}, ${cabin.name}, ${
                                  isOccupied
                                    ? "Occupied"
                                    : isSelected
                                    ? "Selected"
                                    : `Available, ${cabin.surcharge > 0 ? `+$${cabin.surcharge}` : "Base Fare"}`
                                }`}
                                title={`Seat ${coord} • ${cabin.name} (${cabin.surcharge > 0 ? `+$${cabin.surcharge}` : "Base Fare"})`}
                                className={`w-9 h-10 sm:w-11 sm:h-11 rounded-lg text-xs font-mono font-bold flex flex-col items-center justify-between p-1 transition-all cursor-pointer ${
                                  isOccupied
                                    ? "bg-slate-200/50 dark:bg-slate-800/50 border border-transparent text-slate-400/60 dark:text-slate-600 cursor-not-allowed pointer-events-none opacity-50"
                                    : isSelected
                                    ? isFirstClassRow
                                      ? "bg-amber-500 border-amber-400 text-white shadow-md shadow-amber-500/30 scale-105 ring-2 ring-amber-400/50"
                                      : isBusinessClassRow
                                      ? "bg-blue-600 border-blue-500 text-white shadow-md shadow-blue-500/30 scale-105 ring-2 ring-blue-400/50"
                                      : "bg-slate-900 dark:bg-slate-100 border-slate-800 dark:border-white text-white dark:text-slate-900 shadow-md scale-105 ring-2 ring-slate-400/50"
                                    : isFirstClassRow
                                    ? "bg-amber-50/50 dark:bg-amber-950/20 border border-amber-300/80 dark:border-amber-700/60 text-amber-900 dark:text-amber-200 hover:border-amber-500 hover:bg-amber-100/70 dark:hover:bg-amber-900/40 hover:scale-105 active:scale-95"
                                    : isBusinessClassRow
                                    ? "bg-blue-50/40 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900/60 text-blue-900 dark:text-blue-200 hover:border-blue-500 hover:bg-blue-100/70 dark:hover:bg-blue-900/40 hover:scale-105 active:scale-95"
                                    : "bg-white/80 dark:bg-slate-900/80 border border-slate-300/80 dark:border-slate-700/80 text-slate-700 dark:text-slate-200 hover:border-blue-500 hover:bg-blue-50/60 dark:hover:bg-blue-950/40 hover:scale-105 active:scale-95"
                                }`}
                              >
                                {/* Headrest Physical Inset Representation */}
                                <div
                                  className={`w-5 sm:w-6 h-1 rounded-full transition-colors ${
                                    isSelected
                                      ? isFirstClassRow
                                        ? "bg-amber-200"
                                        : isBusinessClassRow
                                        ? "bg-blue-200"
                                        : "bg-slate-300 dark:bg-slate-700"
                                      : isOccupied
                                      ? "bg-slate-300/60 dark:bg-slate-700/60"
                                      : isFirstClassRow
                                      ? "bg-amber-300 dark:bg-amber-600"
                                      : isBusinessClassRow
                                      ? "bg-blue-300 dark:bg-blue-600"
                                      : "bg-slate-200 dark:bg-slate-700"
                                  }`}
                                />
                                <span className="leading-none">{coord}</span>
                              </button>
                            );
                          })}
                        </div>

                        {/* Center Aisle Indicator with Row Number */}
                        <div className="w-8 sm:w-10 flex items-center justify-center font-mono text-xs font-bold text-slate-400 dark:text-slate-500 select-none">
                          {row}
                        </div>

                        {/* Right Triplet: D, E, F */}
                        <div className="flex items-center gap-1.5 sm:gap-2">
                          {rightColumns.map((col) => {
                            const coord = `${row}${col}`;
                            const isOccupied = flight.occupied_seats.includes(coord);
                            const isSelected = selectedSeats.includes(coord);
                            const cabin = getSeatCabinClass(coord);

                            return (
                              <button
                                key={coord}
                                type="button"
                                disabled={isOccupied}
                                onClick={() => handleSeatClick(coord)}
                                aria-label={`Seat ${coord}, ${cabin.name}, ${
                                  isOccupied
                                    ? "Occupied"
                                    : isSelected
                                    ? "Selected"
                                    : `Available, ${cabin.surcharge > 0 ? `+$${cabin.surcharge}` : "Base Fare"}`
                                }`}
                                title={`Seat ${coord} • ${cabin.name} (${cabin.surcharge > 0 ? `+$${cabin.surcharge}` : "Base Fare"})`}
                                className={`w-9 h-10 sm:w-11 sm:h-11 rounded-lg text-xs font-mono font-bold flex flex-col items-center justify-between p-1 transition-all cursor-pointer ${
                                  isOccupied
                                    ? "bg-slate-200/50 dark:bg-slate-800/50 border border-transparent text-slate-400/60 dark:text-slate-600 cursor-not-allowed pointer-events-none opacity-50"
                                    : isSelected
                                    ? isFirstClassRow
                                      ? "bg-amber-500 border-amber-400 text-white shadow-md shadow-amber-500/30 scale-105 ring-2 ring-amber-400/50"
                                      : isBusinessClassRow
                                      ? "bg-blue-600 border-blue-500 text-white shadow-md shadow-blue-500/30 scale-105 ring-2 ring-blue-400/50"
                                      : "bg-slate-900 dark:bg-slate-100 border-slate-800 dark:border-white text-white dark:text-slate-900 shadow-md scale-105 ring-2 ring-slate-400/50"
                                    : isFirstClassRow
                                    ? "bg-amber-50/50 dark:bg-amber-950/20 border border-amber-300/80 dark:border-amber-700/60 text-amber-900 dark:text-amber-200 hover:border-amber-500 hover:bg-amber-100/70 dark:hover:bg-amber-900/40 hover:scale-105 active:scale-95"
                                    : isBusinessClassRow
                                    ? "bg-blue-50/40 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900/60 text-blue-900 dark:text-blue-200 hover:border-blue-500 hover:bg-blue-100/70 dark:hover:bg-blue-900/40 hover:scale-105 active:scale-95"
                                    : "bg-white/80 dark:bg-slate-900/80 border border-slate-300/80 dark:border-slate-700/80 text-slate-700 dark:text-slate-200 hover:border-blue-500 hover:bg-blue-50/60 dark:hover:bg-blue-950/40 hover:scale-105 active:scale-95"
                                }`}
                              >
                                {/* Headrest Inset */}
                                <div
                                  className={`w-5 sm:w-6 h-1 rounded-full transition-colors ${
                                    isSelected
                                      ? isFirstClassRow
                                        ? "bg-amber-200"
                                        : isBusinessClassRow
                                        ? "bg-blue-200"
                                        : "bg-slate-300 dark:bg-slate-700"
                                      : isOccupied
                                      ? "bg-slate-300/60 dark:bg-slate-700/60"
                                      : isFirstClassRow
                                      ? "bg-amber-300 dark:bg-amber-600"
                                      : isBusinessClassRow
                                      ? "bg-blue-300 dark:bg-blue-600"
                                      : "bg-slate-200 dark:bg-slate-700"
                                  }`}
                                />
                                <span className="leading-none">{coord}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  );
                })}

                {/* Rear Galley & Restrooms Indicator */}
                <div className="pt-4 text-center">
                  <div className="inline-flex items-center gap-2 text-[10px] font-mono uppercase tracking-wider text-slate-400 dark:text-slate-500 bg-slate-100 dark:bg-slate-800/60 px-3 py-1 rounded-full border border-slate-200/60 dark:border-slate-700/60">
                    <span>Aft Galley & Lavatories</span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* ===================================================================
              COLUMN 2: TRANSACTIONAL CHECKOUT & TRAVELER DETAILS (lg:col-span-5)
          =================================================================== */}
          <section className="lg:col-span-5">
            <div className="sticky top-24 backdrop-blur-xl bg-white/90 dark:bg-slate-900/90 border border-slate-200/90 dark:border-slate-800/90 rounded-2xl p-6 shadow-xl space-y-6">
              {/* Header Title */}
              <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    Booking Summary
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Review selected seats and confirm reservation
                  </p>
                </div>
                <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/70 border border-blue-200 dark:border-blue-800 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                  <CreditCard className="w-4 h-4" />
                </div>
              </div>

              {/* Itinerary Snapshot */}
              <div className="rounded-xl p-4 bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/70 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                    {flight.flight_number || `#FL-${flight.flight_id}`}
                  </span>
                  <span className="font-mono text-slate-500 dark:text-slate-400">
                    {calculateDuration(flight.departure_time, flight.arrival_time)} • Nonstop
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="font-mono text-2xl font-black text-slate-900 dark:text-white leading-tight">
                      {formatTimeOnly(flight.departure_time)}
                    </div>
                    <div className="font-mono font-bold text-sm text-blue-600 dark:text-blue-400">
                      {flight.origin_code}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[110px]">
                      {flight.origin_city}
                    </div>
                  </div>

                  <div className="flex-1 flex flex-col items-center px-2">
                    <Plane className="w-4 h-4 text-blue-600 dark:text-blue-400 rotate-90" />
                    <div className="w-full border-t border-dashed border-slate-300 dark:border-slate-700 my-1" />
                    <span className="text-[10px] font-mono text-slate-400">Direct</span>
                  </div>

                  <div className="text-right">
                    <div className="font-mono text-2xl font-black text-slate-900 dark:text-white leading-tight">
                      {formatTimeOnly(flight.arrival_time)}
                    </div>
                    <div className="font-mono font-bold text-sm text-blue-600 dark:text-blue-400">
                      {flight.destination_code}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[110px]">
                      {flight.destination_city}
                    </div>
                  </div>
                </div>
              </div>

              {/* Selected Seats Manifest */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Selected Seats
                  </span>
                  <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300">
                    {selectedSeats.length} {selectedSeats.length === 1 ? "seat" : "seats"}
                  </span>
                </div>

                {selectedSeats.length === 0 ? (
                  <div className="p-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center text-xs text-slate-400 dark:text-slate-500">
                    Click any open seat in the cabin to select.
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {selectedSeats.map((seat) => {
                      const cabin = getSeatCabinClass(seat);
                      return (
                        <div
                          key={seat}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-mono font-bold animate-in fade-in zoom-in-95 duration-150 ${
                            cabin.type === "first"
                              ? "bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border-amber-300 dark:border-amber-700/80"
                              : cabin.type === "business"
                              ? "bg-blue-50 dark:bg-blue-950/60 text-blue-900 dark:text-blue-200 border-blue-200 dark:border-blue-800"
                              : "bg-slate-100 dark:bg-slate-800/80 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700"
                          }`}
                        >
                          <div className="flex items-center gap-1">
                            {cabin.type === "first" && (
                              <Crown className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                            )}
                            {cabin.type === "business" && (
                              <Briefcase className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                            )}
                            {cabin.type === "economy" && (
                              <Plane className="w-3 h-3 text-slate-500" />
                            )}
                            <span>Seat {seat}</span>
                          </div>
                          <span
                            className={`text-[10px] font-sans px-1.5 py-0.5 rounded font-semibold ${
                              cabin.type === "first"
                                ? "bg-amber-200/80 dark:bg-amber-900/80 text-amber-900 dark:text-amber-200"
                                : cabin.type === "business"
                                ? "bg-blue-200/80 dark:bg-blue-900/80 text-blue-900 dark:text-blue-200"
                                : "bg-slate-200/80 dark:bg-slate-700/80 text-slate-600 dark:text-slate-400"
                            }`}
                          >
                            {cabin.shortName}{" "}
                            {cabin.surcharge > 0 ? `(+$${cabin.surcharge})` : "(Base)"}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveSeat(seat)}
                            aria-label={`Remove seat ${seat}`}
                            className="p-0.5 hover:opacity-75 rounded-full transition-opacity cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Passenger Credentials Preview */}
              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-semibold">Primary Passenger</span>
                  <span className="font-mono text-[11px]">Passport: {passenger.passport}</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/70 text-xs">
                  <div className="font-bold text-slate-900 dark:text-white">
                    {passenger.first_name} {passenger.last_name}
                  </div>
                  <div className="text-slate-500 dark:text-slate-400 text-[11px] mt-0.5">
                    {passenger.email} • {passenger.mobile}
                  </div>
                </div>
              </div>

              {/* Baggage Allowance & Excess Surcharge Configurator (Per-Seat Landing Page Integration) */}
              <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
                    <Luggage className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                    <span>Baggage Allowance</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsBaggageModalOpen(true)}
                    className="text-[11px] font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <Scale className="w-3 h-3" />
                    <span>Calculator & Rates</span>
                  </button>
                </div>

                {selectedSeats.length === 0 ? (
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/70 text-center space-y-1.5">
                    <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>20kg Complimentary Per Seat</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Select seats on the cabin layout to customize individual baggage weights for each passenger.
                    </p>
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/70 space-y-3">
                    {/* Per-Seat Selector Tab Strip */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-500 dark:text-slate-400 font-medium">
                          Select seat to adjust weight:
                        </span>
                        {selectedSeats.length > 1 && currentActiveSeat && (
                          <button
                            type="button"
                            onClick={() => applyWeightToAllSeats(getSeatWeight(currentActiveSeat))}
                            className="text-[10px] font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 cursor-pointer"
                          >
                            Copy {getSeatWeight(currentActiveSeat)}kg to all
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                        {selectedSeats.map((seat) => {
                          const isTabActive = seat === currentActiveSeat;
                          const weight = getSeatWeight(seat);
                          const excess = Math.max(0, weight - freeAllowance);
                          return (
                            <button
                              key={seat}
                              type="button"
                              onClick={() => setActiveBaggageSeat(seat)}
                              className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-bold transition-all shrink-0 cursor-pointer border flex items-center gap-1.5 ${
                                isTabActive
                                  ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                                  : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600"
                              }`}
                            >
                              <span>Seat {seat}</span>
                              <span
                                className={`text-[10px] font-sans px-1 py-0.5 rounded font-medium ${
                                  isTabActive
                                    ? "bg-blue-700/80 text-blue-100"
                                    : excess > 0
                                    ? "bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 font-semibold"
                                    : "bg-slate-100 dark:bg-slate-800 text-slate-500"
                                }`}
                              >
                                {weight}kg
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Weight Controls for Current Active Seat */}
                    {currentActiveSeat && (
                      <>
                        <div className="pt-2 border-t border-slate-200/60 dark:border-slate-700/60">
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-[11px] font-semibold text-slate-900 dark:text-white">
                              Seat {currentActiveSeat} Baggage:
                            </span>
                            <span className="font-mono text-xs font-bold text-blue-600 dark:text-blue-400">
                              {getSeatWeight(currentActiveSeat)} kg
                            </span>
                          </div>

                          {/* Quick Preset Buttons */}
                          <div className="grid grid-cols-4 gap-1.5">
                            {[20, 25, 30, 35].map((w) => {
                              const activeWeight = getSeatWeight(currentActiveSeat);
                              const isSel = activeWeight === w;
                              const surcharge = Math.max(0, w - freeAllowance) * excessRatePerKg;
                              return (
                                <button
                                  key={w}
                                  type="button"
                                  onClick={() => updateSeatBaggage(currentActiveSeat, w)}
                                  className={`py-1.5 px-1.5 rounded-lg text-center transition-all cursor-pointer border ${
                                    isSel
                                      ? "bg-blue-600 text-white border-blue-600 shadow-xs"
                                      : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-blue-300 dark:hover:border-blue-700"
                                  }`}
                                >
                                  <div className="font-mono text-xs font-bold">{w}kg</div>
                                  <div
                                    className={`text-[9px] ${
                                      isSel
                                        ? "text-blue-100 font-medium"
                                        : surcharge === 0
                                        ? "text-emerald-600 dark:text-emerald-400 font-semibold"
                                        : "text-slate-400"
                                    }`}
                                  >
                                    {surcharge === 0 ? "Free" : `+$${surcharge}`}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Interactive Slider & Numerical Input matching Landing Page */}
                        <div className="space-y-2 pt-2 border-t border-slate-200/60 dark:border-slate-700/60">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">
                              Custom weight for Seat {currentActiveSeat}:
                            </span>
                            <div className="flex items-center gap-1.5">
                              <Input
                                type="number"
                                min="20"
                                max="50"
                                value={getSeatWeight(currentActiveSeat)}
                                onChange={(e) =>
                                  updateSeatBaggage(
                                    currentActiveSeat,
                                    Math.max(20, Math.min(50, Number(e.target.value) || 20))
                                  )
                                }
                                className="h-7 w-16 text-center font-mono font-bold text-xs bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700"
                              />
                              <span className="text-xs font-mono font-medium text-slate-500">kg</span>
                            </div>
                          </div>

                          <input
                            type="range"
                            min="20"
                            max="50"
                            step="1"
                            value={getSeatWeight(currentActiveSeat)}
                            onChange={(e) =>
                              updateSeatBaggage(currentActiveSeat, Number(e.target.value))
                            }
                            className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-blue-600"
                          />

                          <div className="flex justify-between text-[10px] font-mono text-slate-400">
                            <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                              20kg (Included)
                            </span>
                            <span>35kg</span>
                            <span>50kg max</span>
                          </div>
                        </div>

                        {/* Status Note for Active Seat */}
                        {getSeatWeight(currentActiveSeat) > freeAllowance ? (
                          <div className="text-[11px] bg-blue-50/80 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 p-2 rounded-lg border border-blue-200/60 dark:border-blue-900/50 flex items-center justify-between">
                            <span>
                              Seat {currentActiveSeat}: +{getSeatWeight(currentActiveSeat) - freeAllowance}kg excess @ ${excessRatePerKg}/kg
                            </span>
                            <span className="font-mono font-bold">
                              +${((getSeatWeight(currentActiveSeat) - freeAllowance) * excessRatePerKg).toFixed(2)}
                            </span>
                          </div>
                        ) : (
                          <div className="text-[11px] bg-emerald-50/60 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-400 p-2 rounded-lg border border-emerald-200/60 dark:border-emerald-900/30 flex items-center gap-1.5">
                            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                            <span>Seat {currentActiveSeat}: 20kg complimentary baggage included.</span>
                          </div>
                        )}
                      </>
                    )}

                    {/* Multi-Seat Summary Manifest */}
                    {selectedSeats.length > 1 && (
                      <div className="pt-2 border-t border-slate-200/60 dark:border-slate-700/60 space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          <span>All Seats Baggage Manifest:</span>
                          <span className="font-mono font-bold text-slate-900 dark:text-white">
                            Total: +${totalExcessBaggageFee.toFixed(2)}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5 max-h-32 overflow-y-auto">
                          {seatBaggageBreakdown.map((item) => (
                            <button
                              key={item.seat}
                              type="button"
                              onClick={() => setActiveBaggageSeat(item.seat)}
                              className={`flex items-center justify-between p-1.5 rounded-lg border text-left cursor-pointer transition-colors font-mono text-[11px] ${
                                item.seat === currentActiveSeat
                                  ? "bg-blue-50/80 dark:bg-blue-950/40 border-blue-300 dark:border-blue-700"
                                  : "bg-white/70 dark:bg-slate-900/60 border-slate-200/50 dark:border-slate-700/50 hover:bg-slate-100 dark:hover:bg-slate-800"
                              }`}
                            >
                              <span className="font-bold text-slate-700 dark:text-slate-300">
                                {item.seat}: {item.weight}kg
                              </span>
                              <span
                                className={
                                  item.surcharge > 0
                                    ? "text-blue-600 dark:text-blue-400 font-bold"
                                    : "text-emerald-600 dark:text-emerald-400 font-medium"
                                }
                              >
                                {item.surcharge > 0 ? `+$${item.surcharge}` : "Free"}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Pricing Ledger */}
              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                {/* Standard Base Fare */}
                <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                  <span>
                    Base Airfare (${flight.base_fare.toFixed(2)} × {seatCount || 1} {seatCount === 1 ? "seat" : "seats"})
                  </span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    ${subtotalBaseFare.toFixed(2)}
                  </span>
                </div>

                {/* First Class Upgrade line item if any */}
                {firstClassSeats.length > 0 && (
                  <div className="flex items-center justify-between text-amber-700 dark:text-amber-400">
                    <span className="flex items-center gap-1.5">
                      <Crown className="w-3.5 h-3.5 text-amber-500" />
                      <span>
                        First Class Suite Upgrade (+$350.00 × {firstClassSeats.length})
                      </span>
                    </span>
                    <span className="font-mono font-bold">
                      +${(firstClassSeats.length * 350).toFixed(2)}
                    </span>
                  </div>
                )}

                {/* Business Class Upgrade line item if any */}
                {businessClassSeats.length > 0 && (
                  <div className="flex items-center justify-between text-blue-600 dark:text-blue-400">
                    <span className="flex items-center gap-1.5">
                      <Briefcase className="w-3.5 h-3.5 text-blue-500" />
                      <span>
                        Business Class Upgrade (+$150.00 × {businessClassSeats.length})
                      </span>
                    </span>
                    <span className="font-mono font-bold">
                      +${(businessClassSeats.length * 150).toFixed(2)}
                    </span>
                  </div>
                )}

                {/* Economy line item indicator if any economy seats */}
                {economySeats.length > 0 && (
                  <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                    <span className="flex items-center gap-1.5">
                      <Plane className="w-3.5 h-3.5 text-slate-400" />
                      <span>
                        Economy Class Seating ({economySeats.length} {economySeats.length === 1 ? "seat" : "seats"} • Base Fare)
                      </span>
                    </span>
                    <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                      $0.00 (Included)
                    </span>
                  </div>
                )}

                {/* Aviation Security & Infrastructure */}
                <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                  <span>Aviation Security & Facility Fee ($35.00 × {seatCount || 1})</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    ${totalAviationFee.toFixed(2)}
                  </span>
                </div>

                {/* Baggage Line Item */}
                {totalExcessBaggageFee > 0 ? (
                  <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                    <span className="flex items-center gap-1">
                      <Luggage className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                      <span>
                        Excess Baggage (
                        {seatBaggageBreakdown
                          .filter((b) => b.excessKg > 0)
                          .map((b) => `${b.seat}: +${b.excessKg}kg`)
                          .join(", ")}
                        )
                      </span>
                    </span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white">
                      +${totalExcessBaggageFee.toFixed(2)}
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400">
                    <span className="flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Free Baggage Allowance (20kg × {seatCount || 1} seats)</span>
                    </span>
                    <span className="font-mono font-bold">$0.00</span>
                  </div>
                )}

                {/* Grand Total */}
                <div className="pt-3 mt-2 border-t border-slate-200 dark:border-slate-700 flex items-baseline justify-between">
                  <div>
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      Total Amount
                    </span>
                    <p className="text-[10px] text-slate-400">
                      Includes cabin upgrades, taxes, fees & baggage
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
                      ${totalBookingAmount.toFixed(2)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Primary Transactional CTA Button */}
              <div className="space-y-3 pt-2">
                <button
                  type="button"
                  disabled={selectedSeats.length === 0 || isSubmitting}
                  onClick={handleOpenPaymentModal}
                  className="w-full group/btn inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 dark:disabled:text-slate-600 disabled:cursor-not-allowed text-white h-12 rounded-xl text-sm font-semibold transition-all shadow-md shadow-blue-500/25 active:scale-[0.98] cursor-pointer"
                >
                  {selectedSeats.length === 0 ? (
                    <span>Select Seat(s) to Continue</span>
                  ) : (
                    <>
                      <CreditCard className="w-4 h-4 text-white/90" />
                      <span>
                        Proceed to Payment (${totalBookingAmount.toFixed(2)})
                      </span>
                      <ArrowRight className="w-4 h-4 transition-transform group-hover/btn:translate-x-0.5" />
                    </>
                  )}
                </button>

                {/* High Trust Guarantee & Security Badge */}
                <div className="flex items-center justify-center gap-2 text-[11px] text-slate-400 dark:text-slate-500">
                  <Lock className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  <span>256-Bit SSL Encrypted • Instant Boarding Pass Delivery</span>
                </div>
              </div>
            </div>
          </section>
        </div>
      </main>

      {/* =========================================================================
          ZONE 4: DIGITAL BOARDING PASS & CONFIRMATION MODAL
      ========================================================================= */}
      {bookingConfirmation && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-md bg-slate-950/60 animate-in fade-in duration-200"
        >
          <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
            {/* Modal Header */}
            <div className="text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center mx-auto shadow-sm shadow-emerald-500/20">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                Booking Confirmed!
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Your seats have been secured and committed to the flight manifest.
              </p>
            </div>

            {/* Boarding Pass Card */}
            <div className="rounded-2xl p-5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-700/80 pb-3">
                <div>
                  <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                    Booking Reference
                  </span>
                  <div className="font-mono text-base font-bold text-blue-600 dark:text-blue-400">
                    {bookingConfirmation.reference}
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                    Flight
                  </span>
                  <div className="font-mono text-base font-bold text-slate-900 dark:text-white">
                    {bookingConfirmation.flight.flight_number || `#FL-${bookingConfirmation.flight.flight_id}`}
                  </div>
                </div>
              </div>

              {/* Passenger & Seats Info */}
              <div className="grid grid-cols-2 gap-4 text-xs">
                <div>
                  <span className="text-slate-400 text-[11px] block">Passenger</span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {bookingConfirmation.passenger.first_name} {bookingConfirmation.passenger.last_name}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 text-[11px] block mb-1">Seats & Cabin Class</span>
                  <div className="flex flex-wrap gap-1.5">
                    {bookingConfirmation.seats.map((seat) => {
                      const cabin = getSeatCabinClass(seat);
                      return (
                        <span
                          key={seat}
                          className={`inline-flex items-center gap-1 font-mono text-xs px-2 py-0.5 rounded-md font-bold border ${
                            cabin.type === "first"
                              ? "bg-amber-50 text-amber-900 border-amber-300 dark:bg-amber-950/70 dark:text-amber-200 dark:border-amber-700"
                              : cabin.type === "business"
                              ? "bg-blue-50 text-blue-900 border-blue-300 dark:bg-blue-950/70 dark:text-blue-200 dark:border-blue-700"
                              : "bg-slate-100 text-slate-800 border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700"
                          }`}
                        >
                          {cabin.type === "first" && <Crown className="w-3 h-3 text-amber-600" />}
                          {cabin.type === "business" && <Briefcase className="w-3 h-3 text-blue-600" />}
                          <span>{seat}</span>
                          <span className="text-[10px] font-sans opacity-75">({cabin.shortName})</span>
                        </span>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <span className="text-slate-400 text-[11px] block">Departure Time</span>
                  <span className="font-mono font-medium text-slate-900 dark:text-white">
                    {formatDateOnly(bookingConfirmation.flight.departure_time)} •{" "}
                    {formatTimeOnly(bookingConfirmation.flight.departure_time)}
                  </span>
                </div>
                <div className="col-span-2">
                  <span className="text-slate-400 text-[11px] block">Baggage Allowance Breakdown</span>
                  <div className="grid grid-cols-2 gap-2 mt-1">
                    {bookingConfirmation.seatBaggageBreakdown.map((item) => (
                      <div
                        key={item.seat}
                        className="flex items-center justify-between p-1.5 rounded-lg bg-slate-100/80 dark:bg-slate-800/80 border border-slate-200/60 dark:border-slate-700/60 text-[11px] font-mono"
                      >
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          Seat {item.seat}: {item.weight}kg
                        </span>
                        <span
                          className={
                            item.surcharge > 0
                              ? "text-blue-600 dark:text-blue-400 font-bold"
                              : "text-emerald-600 dark:text-emerald-400 font-medium"
                          }
                        >
                          {item.surcharge > 0 ? `+$${item.surcharge.toFixed(2)}` : "Free"}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="col-span-2 pt-2 border-t border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between text-xs">
                  <div>
                    <span className="text-slate-400 text-[10px] block uppercase font-semibold tracking-wider">
                      Payment Method
                    </span>
                    <span className="font-medium text-slate-900 dark:text-white flex items-center gap-1.5 mt-0.5">
                      <CreditCard className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>{bookingConfirmation.paymentInfo.method}</span>
                    </span>
                    <span className="font-mono text-[10px] text-slate-400 block mt-0.5">
                      Ref: {bookingConfirmation.paymentInfo.transactionId}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-slate-400 text-[10px] block uppercase font-semibold tracking-wider">
                      Amount Paid
                    </span>
                    <span className="font-mono text-lg font-black text-emerald-600 dark:text-emerald-400">
                      ${bookingConfirmation.totalPaid.toFixed(2)}
                    </span>
                    <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold block">
                      ✓ Paid & Verified
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
              <a
                href={`/ticket/${bookingConfirmation.flight.flight_id}`}
                className="w-full sm:flex-1 inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white h-11 rounded-xl text-xs font-semibold shadow-sm shadow-blue-500/25 transition-all cursor-pointer"
              >
                <Ticket className="w-4 h-4" />
                <span>View Official Boarding Pass</span>
              </a>

              <button
                type="button"
                onClick={() => {
                  window.print();
                }}
                className="w-full sm:flex-1 inline-flex items-center justify-center gap-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 h-11 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Download E-Ticket</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          ZONE 6: STREAMLINED CARD PAYMENT MODAL (CLEAN & SIMPLE)
      ========================================================================= */}
      {isPaymentModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-md bg-slate-950/70 animate-in fade-in duration-200"
        >
          <div className="relative w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/60 dark:bg-slate-900/60">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-blue-600/10 dark:bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-600 dark:text-blue-400">
                  <CreditCard className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white leading-tight">
                    Card Payment
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    256-bit encrypted checkout
                  </p>
                </div>
              </div>

              <button
                onClick={() => {
                  if (!isProcessingPayment) {
                    setIsPaymentModalOpen(false);
                  }
                }}
                disabled={isProcessingPayment}
                aria-label="Close payment modal"
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-5">
              {/* Order Summary Strip */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2 text-xs font-mono font-bold text-slate-900 dark:text-white">
                    <span>{flight.flight_number || `#FL-${flight.flight_id}`}</span>
                    <span className="text-slate-400">•</span>
                    <span>{flight.origin_code} → {flight.destination_code}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {selectedSeats.length} {selectedSeats.length === 1 ? "Seat" : "Seats"} ({selectedSeats.join(", ")})
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-[10px] uppercase font-mono tracking-wider text-slate-400 block">Total Due</span>
                  <span className="font-mono text-xl font-black text-blue-600 dark:text-blue-400">
                    ${totalBookingAmount.toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Error Notice if payment failed */}
              {paymentError && (
                <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2.5 animate-in fade-in">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                  <div className="flex-1">
                    <div className="font-bold">Payment could not be processed</div>
                    <div className="mt-0.5">{paymentError}</div>
                  </div>
                </div>
              )}

              {/* Card Form */}
              <div className="space-y-4">
                {/* Card Number */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Card Number
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setCardDetails({
                          name: `${passenger.first_name} ${passenger.last_name}`,
                          number: "4242 4242 4242 4242",
                          expiry: "12/28",
                          cvc: "888",
                          postalCode: "10001",
                          saveCard: true,
                        });
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      <Zap className="w-3 h-3" />
                      <span>Fill test card</span>
                    </button>
                  </div>
                  <div className="relative">
                    <Input
                      type="text"
                      maxLength={19}
                      value={cardDetails.number}
                      onChange={(e) =>
                        setCardDetails((p) => ({
                          ...p,
                          number: formatCardNumber(e.target.value),
                        }))
                      }
                      disabled={isProcessingPayment}
                      placeholder="4242 4242 4242 4242"
                      className="h-11 text-sm font-mono pl-10 pr-20 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 rounded-xl focus-visible:ring-blue-500"
                    />
                    <CreditCard className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                    <div className="absolute right-3 top-2.5 flex items-center gap-1">
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                        VISA
                      </span>
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                        MC
                      </span>
                    </div>
                  </div>
                </div>

                {/* Cardholder Name */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Cardholder Name
                  </label>
                  <Input
                    type="text"
                    value={cardDetails.name}
                    onChange={(e) => setCardDetails((p) => ({ ...p, name: e.target.value }))}
                    disabled={isProcessingPayment}
                    placeholder="Full name as shown on card"
                    className="h-11 text-sm bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 rounded-xl focus-visible:ring-blue-500"
                  />
                </div>

                {/* Expiry Date & CVC */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Expiration Date
                    </label>
                    <Input
                      type="text"
                      maxLength={5}
                      value={cardDetails.expiry}
                      onChange={(e) =>
                        setCardDetails((p) => ({
                          ...p,
                          expiry: formatExpiry(e.target.value),
                        }))
                      }
                      disabled={isProcessingPayment}
                      placeholder="MM/YY"
                      className="h-11 text-sm font-mono text-center bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 rounded-xl focus-visible:ring-blue-500"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      CVC / CVV
                    </label>
                    <div className="relative">
                      <Input
                        type="password"
                        maxLength={4}
                        value={cardDetails.cvc}
                        onChange={(e) =>
                          setCardDetails((p) => ({
                            ...p,
                            cvc: e.target.value.replace(/\D/g, "").slice(0, 4),
                          }))
                        }
                        disabled={isProcessingPayment}
                        placeholder="888"
                        className="h-11 text-sm font-mono text-center pl-8 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 rounded-xl focus-visible:ring-blue-500"
                      />
                      <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-4" />
                    </div>
                  </div>
                </div>

                {/* Save card checkbox */}
                <label className="flex items-center gap-2 cursor-pointer pt-0.5">
                  <input
                    type="checkbox"
                    checked={cardDetails.saveCard}
                    onChange={(e) => setCardDetails((p) => ({ ...p, saveCard: e.target.checked }))}
                    disabled={isProcessingPayment}
                    className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                  />
                  <span className="text-xs text-slate-600 dark:text-slate-400">
                    Save card securely for future reservations
                  </span>
                </label>
              </div>

              {/* Action Buttons */}
              <div className="space-y-3 pt-2">
                <button
                  type="button"
                  disabled={isProcessingPayment}
                  onClick={handleExecutePayment}
                  className="w-full py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-blue-600/70 text-white font-semibold text-sm transition-all shadow-md shadow-blue-500/20 flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isProcessingPayment ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Processing Payment...</span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-4 h-4" />
                      <span>Pay ${totalBookingAmount.toFixed(2)}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={isProcessingPayment}
                  onClick={() => setIsPaymentModalOpen(false)}
                  className="w-full py-2 text-xs font-semibold rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer"
                >
                  Cancel and return to seats
                </button>
              </div>

              {/* Trust Footer */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-center gap-2 text-[11px] text-slate-400">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                <span>PCI-DSS Level 1 Compliant • 256-Bit SSL Encrypted</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          ZONE 5: BAGGAGE SURCHARGE CALCULATOR MODAL (PER-SEAT INTEGRATION)
      ========================================================================= */}
      {isBaggageModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-md bg-slate-950/60 animate-in fade-in duration-200"
        >
          <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6 animate-in zoom-in-95 duration-200">
            {/* Close Button */}
            <button
              onClick={() => setIsBaggageModalOpen(false)}
              aria-label="Close modal"
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Modal Title */}
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-blue-100 dark:bg-blue-950/80 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-blue-600 dark:text-blue-400">
                <Luggage className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  Baggage Surcharge Calculator
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Individual per-seat weight estimator with 20kg complimentary allowance
                </p>
              </div>
            </div>

            {/* If multiple seats, allow selecting which seat to configure in modal */}
            {selectedSeats.length > 1 && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-medium">
                  <span>Select seat to configure:</span>
                  {currentActiveSeat && (
                    <button
                      type="button"
                      onClick={() => applyWeightToAllSeats(getSeatWeight(currentActiveSeat))}
                      className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      Copy {getSeatWeight(currentActiveSeat)}kg to All Seats
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                  {selectedSeats.map((seat) => {
                    const isTabActive = seat === currentActiveSeat;
                    const weight = getSeatWeight(seat);
                    return (
                      <button
                        key={seat}
                        type="button"
                        onClick={() => setActiveBaggageSeat(seat)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-all shrink-0 cursor-pointer border flex items-center gap-1.5 ${
                          isTabActive
                            ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                            : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                        }`}
                      >
                        <span>Seat {seat}</span>
                        <span className="text-[10px] font-sans font-medium">({weight}kg)</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Weight Controls using Shadcn Input + Slider */}
            <div className="space-y-5">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {currentActiveSeat
                      ? `Baggage Weight for Seat ${currentActiveSeat}`
                      : "Baggage Weight Per Seat"}
                  </label>
                  <div className="flex items-center gap-1.5">
                    <Input
                      type="number"
                      min="20"
                      max="50"
                      value={currentActiveSeat ? getSeatWeight(currentActiveSeat) : 20}
                      onChange={(e) => {
                        const val = Math.max(20, Math.min(50, Number(e.target.value) || 20));
                        if (currentActiveSeat) {
                          updateSeatBaggage(currentActiveSeat, val);
                        }
                      }}
                      className="h-8 w-16 text-center font-mono font-bold text-sm bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700"
                    />
                    <span className="text-xs font-semibold text-slate-500">kg</span>
                  </div>
                </div>

                <input
                  type="range"
                  min="20"
                  max="50"
                  step="1"
                  value={currentActiveSeat ? getSeatWeight(currentActiveSeat) : 20}
                  onChange={(e) => {
                    if (currentActiveSeat) {
                      updateSeatBaggage(currentActiveSeat, Number(e.target.value));
                    }
                  }}
                  className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-blue-600"
                />

                <div className="flex justify-between text-[11px] font-mono text-slate-400 mt-1.5">
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    20 kg (Included Free)
                  </span>
                  <span>35 kg</span>
                  <span>50 kg max</span>
                </div>
              </div>

              {/* Breakdown Grid */}
              <div className="rounded-2xl p-4 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 space-y-2.5">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400">
                    Free Included Allowance:
                  </span>
                  <span className="font-mono font-medium text-emerald-600 dark:text-emerald-400">
                    {freeAllowance} kg ($0.00)
                  </span>
                </div>

                {currentActiveSeat && (
                  <>
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-500 dark:text-slate-400">
                        Excess for Seat {currentActiveSeat}:
                      </span>
                      <span className="font-mono font-medium text-slate-900 dark:text-white">
                        {Math.max(0, getSeatWeight(currentActiveSeat) - freeAllowance)} kg
                      </span>
                    </div>

                    <div className="flex justify-between text-xs">
                      <span className="text-slate-500 dark:text-slate-400">
                        Seat {currentActiveSeat} Surcharge:
                      </span>
                      <span className="font-mono font-medium text-slate-900 dark:text-white">
                        ${(Math.max(0, getSeatWeight(currentActiveSeat) - freeAllowance) * excessRatePerKg).toFixed(2)}
                      </span>
                    </div>
                  </>
                )}

                <div className="flex justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400">
                    Surcharge Rate:
                  </span>
                  <span className="font-mono font-medium text-slate-900 dark:text-white">
                    ${excessRatePerKg}.00 / kg
                  </span>
                </div>

                {selectedSeats.length > 1 && (
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-700 space-y-1.5">
                    <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Individual Seats Summary:
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 text-xs font-mono">
                      {seatBaggageBreakdown.map((item) => (
                        <div
                          key={item.seat}
                          className="flex items-center justify-between p-1 rounded bg-white dark:bg-slate-900 px-2 border border-slate-200/60 dark:border-slate-700/60 text-[11px]"
                        >
                          <span>Seat {item.seat}: {item.weight}kg</span>
                          <span className={item.surcharge > 0 ? "text-blue-600 dark:text-blue-400 font-bold" : "text-emerald-600 font-medium"}>
                            {item.surcharge > 0 ? `+$${item.surcharge}` : "$0"}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex justify-between items-baseline">
                  <span className="text-sm font-semibold text-slate-900 dark:text-white">
                    Total Booking Baggage Surcharge:
                  </span>
                  <span className="font-mono text-2xl font-black text-blue-600 dark:text-blue-400">
                    ${totalExcessBaggageFee.toFixed(2)}
                  </span>
                </div>
              </div>

              <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed bg-blue-50/50 dark:bg-blue-950/20 p-3 rounded-xl border border-blue-100 dark:border-blue-900/40">
                💡 Every reserved seat includes 20kg complimentary baggage. Weight can be adjusted individually per seat or copied across all passengers. Excess weight is billed at $15 USD per kilogram.
              </div>

              {/* Modal CTA Buttons */}
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsBaggageModalOpen(false)}
                  className="px-5 py-2.5 text-xs font-semibold rounded-xl bg-blue-600 hover:bg-blue-700 text-white transition-all shadow-sm shadow-blue-500/25 cursor-pointer"
                >
                  Confirm & Apply to Reservation
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          SECTION 6: MINIMALIST FOOTER (IDENTICAL TO LANDING PAGE)
      ========================================================================= */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-500 dark:text-slate-400 text-xs py-10 transition-colors mt-16 w-full">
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
              href="/flights"
              className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors flex items-center gap-1.5"
            >
              <Search className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>Search Flights</span>
            </a>
            <a
              href="/flights#popular-routes"
              className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors flex items-center gap-1.5"
            >
              <Globe className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>Popular Routes</span>
            </a>
            <button
              type="button"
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
