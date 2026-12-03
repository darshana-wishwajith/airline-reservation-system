import { createFileRoute } from '@tanstack/react-router'
import CompleteProfilePage from '@/pages/auth/CompleteProfilePage'

export const Route = createFileRoute('/complete-profile')({
  component: CompleteProfilePage,
})
