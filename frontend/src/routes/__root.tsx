import { createRootRoute, Outlet } from '@tanstack/react-router'
import { ThemeProvider } from '@/components/ui/theme-provider'
import { AuthProvider } from '@/lib/auth'
import { useClientSideLinks } from '@/lib/navigation'

export const Route = createRootRoute({
  component: RootLayout,
})

function RootLayout() {
  useClientSideLinks()
  return (
    <ThemeProvider defaultTheme="system" storageKey="skytrust-theme">
      <AuthProvider>
        <Outlet />
      </AuthProvider>
    </ThemeProvider>
  )
}
