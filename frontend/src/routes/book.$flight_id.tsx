import { createFileRoute } from '@tanstack/react-router'
import SeatBookingCheckoutPage from '@/pages/SeatBookingCheckoutPage'

export const Route = createFileRoute('/book/$flight_id')({
  component: SeatBookingCheckoutPage,
})

