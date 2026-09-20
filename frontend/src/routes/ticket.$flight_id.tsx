import { createFileRoute } from '@tanstack/react-router'
import BoardingPassReceiptPage from '@/pages/BoardingPassReceiptPage'

export const Route = createFileRoute('/ticket/$flight_id')({
  component: BoardingPassReceiptPage,
})

