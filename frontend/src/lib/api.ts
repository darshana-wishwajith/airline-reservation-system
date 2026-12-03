import type { FlightSchedule } from './types';

// API calls are same-origin: Vite (local) and Vercel (production) proxy /api to
// Flask. That keeps login cookies first-party and lets CSRF protection work.
export const API_BASE_URL = '';

const defaultHeaders: RequestInit = {
  credentials: 'include' as RequestCredentials,
  headers: {
    'Content-Type': 'application/json',
  },
};

export async function fetchFlights(): Promise<FlightSchedule[]> {
  const response = await fetch(`${API_BASE_URL}/api/flights`, defaultHeaders);
  if (!response.ok) {
    throw new Error(`Failed to fetch flights: ${response.status} ${response.statusText}`);
  }
  return response.json();
}

export async function searchFlights(
  origin: string,
  destination: string
): Promise<FlightSchedule[]> {
  const params = new URLSearchParams();
  if (origin) params.set('origin', origin);
  if (destination) params.set('destination', destination);

  const response = await fetch(
    `${API_BASE_URL}/api/search?${params.toString()}`,
    defaultHeaders
  );
  if (!response.ok) {
    throw new Error(`Search failed: ${response.status} ${response.statusText}`);
  }
  return response.json();
}
