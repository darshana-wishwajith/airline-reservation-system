import { createFileRoute } from '@tanstack/react-router'
import AdminLoginPage from '@/pages/auth/AdminLoginPage'

export const Route = createFileRoute('/admin/login')({
  component: AdminLoginPage,
})
