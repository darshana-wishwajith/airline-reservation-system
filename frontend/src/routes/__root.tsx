import { createRootRoute, Outlet } from '@tanstack/react-router'
import { ThemeProvider } from '@/components/ui/theme-provider'

export const Route = createRootRoute({
  component: RootLayout,
})

function RootLayout() {
  return (
    <ThemeProvider defaultTheme="system" storageKey="skytrust-theme">
      <Outlet />
    </ThemeProvider>
  )
}

