import { createFileRoute } from '@tanstack/react-router'
import FlightDiscoveryPage from '@/pages/FlightDiscoveryPage'

export const Route = createFileRoute('/flights')({
  component: FlightDiscoveryPage,
})

