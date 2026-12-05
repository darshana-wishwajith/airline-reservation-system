// A flight, as returned by the vw_FlightAvailability view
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

// Filters on the flight search page
export interface FlightFilters {
  maxFare: number;
  hideSoldOut: boolean;
  timeOfDay: ('morning' | 'afternoon' | 'night')[];
  sortBy: 'price_asc' | 'departure_asc' | 'availability_desc';
}

// Search form values
export interface FlightSearchParams {
  origin: string;
  destination: string;
  date: string;
}

