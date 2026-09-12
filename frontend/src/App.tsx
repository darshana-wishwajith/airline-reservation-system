import { useState, useEffect } from "react"
import { PlaneTakeoff, PlaneLanding, Search, Calendar, ArrowRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

// Define the TypeScript interface matching your MySQL View
interface Flight {
  flight_id: number;
  origin_city: string;
  destination_city: string;
  departure_time: string;
  base_fare: string;
  remaining_seats: number;
}

export default function App() {
  const [flights, setFlights] = useState<Flight[]>([])
  const [searchOrigin, setSearchOrigin] = useState("")
  const [searchDest, setSearchDest] = useState("")
  const [isLoading, setIsLoading] = useState(true)

  // Fetch all flights on initial load
  useEffect(() => {
    fetchFlights()
  }, [])

  const fetchFlights = async (origin = "", dest = "") => {
    setIsLoading(true)
    try {
      // Determine if we are calling the general or search route based on your backend logic
      let url = 'http://localhost:5000/api/flights'
      if (origin && dest) {
        url = `http://localhost:5000/api/search?origin=${origin}&destination=${dest}`
      }

      const response = await fetch(url)
      if (response.ok) {
        const data = await response.json()
        setFlights(data)
      }
    } catch (error) {
      console.error("Failed to fetch flights:", error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    fetchFlights(searchOrigin, searchDest)
  }

  return (
    <div className="min-h-screen bg-slate-50 font-sans">
      {/* 1. Navigation Bar */}
      <nav className="w-full bg-white border-b border-slate-200 px-6 py-4 flex justify-between items-center shadow-sm">
        <div className="flex items-center gap-2 text-slate-900">
          <PlaneTakeoff className="h-6 w-6 text-blue-600" />
          <span className="text-xl font-bold tracking-tight">SkyTrust Airlines</span>
        </div>
        <div className="flex gap-4">
          <Button variant="ghost" className="text-slate-600">Register</Button>
          <Button className="bg-blue-600 hover:bg-blue-700 shadow-sm">Sign In</Button>
        </div>
      </nav>

      {/* 2. Hero & Search Section */}
      <header className="w-full bg-slate-900 py-20 px-6 flex flex-col items-center text-center">
        <h1 className="text-4xl md:text-5xl font-bold text-white tracking-tight mb-4">
          Where will your next journey take you?
        </h1>
        <p className="text-slate-300 text-lg mb-10 max-w-2xl">
          Discover real-time flight availability, transparent pricing, and instant bookings with our enterprise-grade reservation engine.
        </p>

        <Card className="w-full max-w-4xl shadow-xl border-0 translate-y-12">
          <CardContent className="p-6">
            <form onSubmit={handleSearch} className="flex flex-col md:flex-row gap-4 items-end">
              <div className="grid w-full items-center gap-2">
                <Label htmlFor="origin" className="text-slate-500 font-medium">Origin City Code</Label>
                <div className="relative">
                  <PlaneTakeoff className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <Input 
                    id="origin" 
                    placeholder="e.g. CMB" 
                    className="pl-9 h-12"
                    value={searchOrigin}
                    onChange={(e) => setSearchOrigin(e.target.value)}
                  />
                </div>
              </div>
              
              <div className="grid w-full items-center gap-2">
                <Label htmlFor="destination" className="text-slate-500 font-medium">Destination City Code</Label>
                <div className="relative">
                  <PlaneLanding className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <Input 
                    id="destination" 
                    placeholder="e.g. JFK" 
                    className="pl-9 h-12"
                    value={searchDest}
                    onChange={(e) => setSearchDest(e.target.value)}
                  />
                </div>
              </div>

              <Button type="submit" size="lg" className="h-12 px-8 w-full md:w-auto bg-blue-600 hover:bg-blue-700">
                <Search className="mr-2 h-4 w-4" />
                Search
              </Button>
            </form>
          </CardContent>
        </Card>
      </header>

      {/* 3. Flight Results Table */}
      <main className="max-w-6xl mx-auto px-6 pt-24 pb-12">
        <div className="flex justify-between items-end mb-6">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">Available Flights</h2>
            <p className="text-slate-500 mt-1">Live data fetched directly from our global schedule.</p>
          </div>
        </div>

        <Card className="border-slate-200 shadow-sm overflow-hidden">
          <Table>
            <TableHeader className="bg-slate-100/50">
              <TableRow>
                <TableHead className="font-semibold text-slate-600">Flight Route</TableHead>
                <TableHead className="font-semibold text-slate-600">Departure (UTC)</TableHead>
                <TableHead className="font-semibold text-slate-600 text-right">Availability</TableHead>
                <TableHead className="font-semibold text-slate-600 text-right">Base Fare</TableHead>
                <TableHead className="w-[100px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-10 text-slate-500">
                    Scanning global flight network...
                  </TableCell>
                </TableRow>
              ) : flights.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-10 text-slate-500">
                    No flights found for this route.
                  </TableCell>
                </TableRow>
              ) : (
                flights.map((flight) => (
                  <TableRow key={flight.flight_id} className="hover:bg-slate-50 transition-colors">
                    <TableCell className="font-medium text-slate-900">
                      <div className="flex items-center gap-2">
                        {flight.origin_city} 
                        <ArrowRight className="h-4 w-4 text-slate-400" /> 
                        {flight.destination_city}
                      </div>
                    </TableCell>
                    <TableCell className="text-slate-600">
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-slate-400" />
                        {new Date(flight.departure_time).toLocaleString()}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        flight.remaining_seats > 10 ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'
                      }`}>
                        {flight.remaining_seats} Seats Left
                      </span>
                    </TableCell>
                    <TableCell className="text-right font-medium text-slate-900">
                      ${flight.base_fare}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="outline" size="sm" className="w-full">Select</Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </Card>
      </main>
    </div>
  )
}