import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/boarding-pass/$flight_id')({
  component: RouteComponent,
})

function RouteComponent() {
  return <div>Hello "/boarding-pass/$flight_id"!</div>
}
