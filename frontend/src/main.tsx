import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider, createRouter } from '@tanstack/react-router'
import './index.css'
import App from './App.tsx'
// import { ThemeProvider } from './components/ui/theme-provider.tsx'

// Import the generated route tree
import { routeTree } from './routeTree.gen'

// Create a new router instance
const router = createRouter({ routeTree, scrollRestoration: true })

// Register the router instance for type safety
declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* <ThemeProvider defaultTheme="system" storageKey="airline-theme"> */}
      <App />
    {/* </ThemeProvider> */}
    <RouterProvider router={router} />
  </StrictMode>,
)
