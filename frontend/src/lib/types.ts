// Core data interface matching MySQL vw_FlightAvailability view
export interface FlightSchedule {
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
  aircraft_model?: string;
  total_seats?: number;
  booked_seats?: number;
  remaining_seats: number;
}

// Filter state for the flight discovery page
export interface FlightFilters {
  maxFare: number;
  hideSoldOut: boolean;
  timeOfDay: ('morning' | 'afternoon' | 'night')[];
  sortBy: 'price_asc' | 'departure_asc' | 'availability_desc';
}

// Search parameters for the quick-filter HUD
export interface FlightSearchParams {
  origin: string;
  destination: string;
  date: string;
}

