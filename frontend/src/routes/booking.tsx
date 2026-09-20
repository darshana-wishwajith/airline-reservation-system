import { createFileRoute } from '@tanstack/react-router'
import SeatBookingCheckoutPage from '@/pages/SeatBookingCheckoutPage'

export const Route = createFileRoute('/booking')({
  component: SeatBookingCheckoutPage,
})

