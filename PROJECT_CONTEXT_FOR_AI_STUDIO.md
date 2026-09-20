# ✈️ SkyTrust Airlines — Full System Context & UI Design Specification
**Comprehensive Architecture, Domain Models, Business Rules & UI Guidelines for Google AI Studio**

---

> ### 🚨 CRITICAL INSTRUCTION FOR THE AI MODEL (Google AI Studio)
> **DO NOT ATTEMPT TO WRITE LIVE BACKEND FETCH INTEGRATION OR API CALLS.**
> - The human engineer is handling all backend API connections, database wiring, and authentication hooks manually.
> - Your **sole and absolute objective** is to deliver **100% complete, visually stunning, production-grade frontend UI components** in React 19 + TypeScript + Tailwind CSS v4.
> - **Self-Contained Mock Data Only:** Every component must include realistic, rich mock data declared locally at the top of the file. It must render immediately, completely, and interactively in standalone development mode without requiring a running Flask server or database.
> - Include realistic interactive states: form state validation, simulated loading skeletons, empty states, error banners, interactive seat toggle states, modal dialogues, and toast notifications.

---

## 1. Project Overview & System Philosophy

**SkyTrust Airlines** is an enterprise-grade, database-first Flight and Seat Reservation System. 

### Core System Philosophy: "Database-First Concurrency & Precision"
Unlike standard CRUD web apps where business rules exist solely in JavaScript or Python, SkyTrust enforces core business rules directly inside the **MySQL 8.0 InnoDB engine**:
- **Double-booking defense:** Multi-seat ACID transactions with explicit row-level locking (`SELECT ... FOR UPDATE`).
- **Real-time inventory:** In-database `AFTER INSERT` triggers that increment booked seats automatically.
- **Atomic cancellations:** Stored procedures that mark reservations as cancelled and safely return seats to inventory.
- **Seat collision protection:** High-concurrency race condition defense returning HTTP 409 Conflict when two passengers attempt to reserve the same seat simultaneously.

---

## 2. Technical Stack Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│ 1. PRESENTATION LAYER (Your Focus — Pure UI Engineering)                   │
│   • React 19 + Vite 8 + TypeScript (Strict verbatimModuleSyntax)            │
│   • TanStack Router (File-based routing with route tree generation)        │
│   • Tailwind CSS v4 (@tailwindcss/vite plugin with inline theme tokens)     │
│   • Shadcn Base-Nova Primitives (@base-ui/react, button, input, card)       │
│   • Lucide React Icons                                                      │
│   • Dual Theme System: Day Runways (.light) & Night Operations (.dark)      │
└─────────────────────────────────────┬───────────────────────────────────────┘
                                      │ (Connected manually by developer)
┌─────────────────────────────────────▼───────────────────────────────────────┐
│ 2. CONTROLLER LAYER (Python 3.12 Flask REST API — Port 5000)                │
│   • Flask 3.0 + Flask-JWT-Extended (HttpOnly Cookie Auth)                   │
│   • Flask-CORS (supports_credentials=True, origins: http://localhost:5173) │
│   • Gunicorn + Docker Compose                                               │
└─────────────────────────────────────┬───────────────────────────────────────┘
                                      │ (mysql-connector-python parameterized)
┌─────────────────────────────────────▼───────────────────────────────────────┐
│ 3. DATABASE ENGINE (MySQL 8.0 InnoDB)                                       │
│   • Tables: Airport, Aircraft, Passenger, Flight, Booking                   │
│   • Precompiled View: vw_FlightAvailability                                 │
│   • Triggers: trg_AfterBookingInsert                                        │
│   • Stored Procedure: CancelBooking                                         │
│   • Row-Level Locking: SELECT ... FOR UPDATE                                │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Database Schema & Data Models

Understanding the database schema is essential for designing authentic data layouts, badges, and telemetry displays:

### 3.1 Tables
1. **`Airport`** (Parent)
   - `code` VARCHAR(3) PRIMARY KEY (IATA Airport Code, e.g. `CMB`, `DXB`, `JFK`, `LHR`, `SIN`, `HND`, `SYD`, `FRA`, `YYZ`, `LAX`)
   - `name` VARCHAR(50) (e.g. `Bandaranaike International Airport`, `John F. Kennedy Intl`)
   - `city` VARCHAR(50) (e.g. `Colombo`, `New York`, `London`, `Dubai`)

2. **`Aircraft`** (Parent)
   - `id` INT AUTO_INCREMENT PRIMARY KEY
   - `model` VARCHAR(50) (e.g. `Boeing 777-300ER`, `Airbus A350-900`, `Airbus A380-800`, `Boeing 787-9 Dreamliner`, `Airbus A320neo`, `Boeing 737 MAX 8`)
   - `capacity` INT (e.g. 150 to 500 seats)

3. **`Passenger`** (Parent / User Account)
   - `id` INT AUTO_INCREMENT PRIMARY KEY
   - `email` VARCHAR(100) UNIQUE
   - `passport` VARCHAR(20) UNIQUE (e.g. `N1234567`)
   - `first_name` VARCHAR(50), `last_name` VARCHAR(50)
   - `mobile` VARCHAR(15) UNIQUE (e.g. `+94711234567`)
   - `password_hash` VARCHAR(255)
   - `created_at` TIMESTAMP

4. **`Flight`** (Child / Schedule)
   - `id` INT AUTO_INCREMENT PRIMARY KEY
   - `aircraft_id` INT (FK to Aircraft)
   - `origin_code` VARCHAR(3) (FK to Airport)
   - `destination_code` VARCHAR(3) (FK to Airport)
   - `departure_time` DATETIME
   - `arrival_time` DATETIME
   - `base_fare` DECIMAL(10,2) (e.g. `$250.00`, `$850.00`)
   - `booked_seats` INT DEFAULT 0

5. **`Booking`** (Child / Seat Reservation)
   - `id` INT AUTO_INCREMENT PRIMARY KEY
   - `flight_id` INT (FK to Flight)
   - `passenger_id` INT (FK to Passenger)
   - `seat_no` VARCHAR(5) (e.g. `12A`, `12B`, `4C`, `1A`)
   - `status` ENUM('CONFIRMED', 'CANCELLED') DEFAULT 'CONFIRMED'
   - `booking_date` TIMESTAMP

### 3.2 SQL Views & Procedures
- **`vw_FlightAvailability`**: Computes live remaining seats:
  ```sql
  remaining_seats = (Aircraft.capacity - Flight.booked_seats)
  ```
  Returns `flight_id`, `origin_code`, `origin_airport`, `origin_city`, `destination_code`, `destination_airport`, `destination_city`, `departure_time`, `arrival_time`, `base_fare`, `aircraft_model`, `total_seats`, `booked_seats`, `remaining_seats`.
- **`trg_AfterBookingInsert`**: Database trigger automatically increments `Flight.booked_seats + 1` whenever a new `CONFIRMED` booking is inserted.
- **`CancelBooking(p_booking_id)`**: Stored procedure sets status to `'CANCELLED'` and decrements `Flight.booked_seats - 1`.
- **`CalculateBaggageFee(weight_kg)`**: SQL function: First 20kg is free; $15 per kg for baggage above 20kg.

---

## 4. Backend REST API Contract Reference

*(For your informational context when designing forms, states, and data contracts)*

| Method | Endpoint | Description | Expected Payload / Response |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/register` | Register Passenger | `{ email, password, first_name, last_name, mobile, passport }` |
| `POST` | `/api/login` | Login (sets HttpOnly cookie) | `{ email, password }` → Sets access cookie |
| `POST` | `/api/logout` | Logout | Clears JWT cookie |
| `GET` | `/api/flights` | Get All Flight Schedules | Array of `FlightSchedule` from `vw_FlightAvailability` |
| `POST` | `/api/create-booking` | Atomic Multi-Seat Booking | `{ flight_id: 3, seat_numbers: ["12A", "12B"] }` |
| `GET` | `/api/view-ticket/:flight_id` | Get Confirmed Boarding Pass | Boarding pass with array of booked seat numbers |
| `POST` | `/api/cancel-booking` | Cancel Bookings via Stored Procedure | `{ booking_ids: [102, 103] }` |
| `POST` | `/api/update-profile` | Update Profile Information | `{ first_name, last_name, mobile }` |
| `POST` | `/api/forgot-password` | Send 6-Digit Password Reset OTP | `{ email }` → Sends email via SMTP |
| `POST` | `/api/change-password` | Reset Password via OTP or Current Password | `{ otp, new_password }` or `{ current_password, new_password }` |

---

## 5. Frontend Design System & UI Architecture

### 5.1 Design Aesthetic: "B2B Neo-Aviation Clean"
- **Visual Personality:** Cockpit heads-up displays (HUDs), aerospace telemetry, surgical precision, deep glassmorphism.
- **Depth & Surface Treatment:**
  - **Light Mode ("Day Runways"):** Canvas `#F8FAFC` (`bg-slate-50`). Frosted cards use `backdrop-blur-xl bg-white/70 border border-slate-200/70 shadow-lg`.
  - **Dark Mode ("Night Operations"):** Canvas `#020617` (`dark:bg-slate-950`). Frosted cards use `dark:backdrop-blur-xl dark:bg-slate-900/60 dark:border-white/10 dark:shadow-2xl`.
  - Specular highlight: Sub-pixel top rim line simulating light refraction.
- **Brand Accent:** Aerospace Cobalt Blue `#2563EB` (`bg-blue-600 hover:bg-blue-700 text-white`).

### 5.2 Typography System
- **Geist Sans (`font-sans`):** Headings, marketing copy, descriptions, form input text, buttons.
- **Geist Mono (`font-mono tracking-wider`):** Strictly enforced for all telemetry data:
  - Airport IATA Codes (`CMB`, `JFK`, `LHR`)
  - Seat designators (`12A`, `14C`)
  - Timestamps and flight durations (`08:30 UTC`, `14h 20m`)
  - Flight identification codes (`#FL-204`)
  - Booking reference hashes (`#BK-90214`)
  - Currency prices (`$250.00`, `$850.00`)

### 5.3 Real-Time Seat Availability Badge Logic
Derived strictly from `remaining_seats`:
- **High Availability (`remaining_seats > 10`):** Emerald green badge
  `bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20`
- **Normal Availability (`remaining_seats >= 6 && <= 10`):** Slate blue badge
  `bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20`
- **Critical Capacity (`remaining_seats >= 1 && <= 5`):** Pulsing amber warning badge
  `bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 animate-pulse`
- **Sold Out (`remaining_seats === 0`):** Neutral strikethrough badge
  `bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 line-through`

---

## 6. Frontend Code Rules & Strict Constraints

When generating code for this repository, you **must adhere to these exact constraints**:

### 1. TypeScript Strictness (`verbatimModuleSyntax: true`)
The project tsconfig has `verbatimModuleSyntax` enabled.
- ✅ **CORRECT:** `import type { FlightSchedule } from '@/lib/types'`
- ❌ **WRONG:** `import { FlightSchedule } from '@/lib/types'` (Will break the build!)

### 2. TanStack Router Only
The application uses TanStack Router (`@tanstack/react-router`).
- ✅ **CORRECT:** `import { Link } from '@tanstack/react-router'`
- ❌ **WRONG:** `import { Link } from 'react-router-dom'` (react-router-dom is NOT installed!)

### 3. Installed Components & Paths
Only use the components installed in the project:
- `import { Button } from '@/components/ui/button'`
- `import { Input } from '@/components/ui/input'`
- `import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'`
- `import { useTheme } from '@/components/ui/theme-provider'`
- Icons: `import { ... } from 'lucide-react'`
- For complex controls (sliders, select menus, modal dialogs, checkboxes, tabs), implement them using clean semantic HTML + Tailwind CSS utilities within the file.

### 4. Single-File Export Structure
Export the main page as a default function:
```tsx
export default function PageName() { ... }
```

### 5. Always Include Standalone Mock Data
Every page must have complete mock data at the top of the file so it renders immediately out of the box with zero external dependencies.

---

## 7. Main UI Screens Breakdown

| Screen Route | File Name | Screen Description |
| :--- | :--- | :--- |
| `/flights` | `FlightDiscoveryPage.tsx` | Search HUD, filter sidebar (price range, time of day, availability), list of flight cards with route vectors, duration, remaining seats badge, and fare. |
| `/book/$flightId` | `SeatSelectionPage.tsx` | 2.5D orthographic aircraft cabin view (3-3 seating), interactive seat pills (Available, Selected, Occupied), floating calculation drawer with seat pills, baggage add-on, total fare, and confirm button. |
| `/login` | `AuthPage.tsx` | Glassmorphic split-card authentication with tab switching ("Sign In" vs "Create Passenger Account"), input validation, and password reset OTP verification modal. |
| `/ticket/$flightId` | `TicketViewPage.tsx` | Skeuomorphic boarding pass card with perforated tear line, notched cutouts, QR/barcode simulation, passenger details, seat list, and print/download buttons. |
| `/profile` | `ProfilePage.tsx` | Passenger profile details, frequent flyer badge, active upcoming flights with countdown, cancellation modal with refund preview, and past flight history table. |
| `/` | *(Future)* | Scroll-responsive 3D Three.js / GSAP aircraft interaction page (separate future milestone). |

---

## 8. Master Prompt for Google AI Studio

Copy and paste this exact prompt template into Google AI Studio when requesting any screen:

```markdown
# TASK: Generate [Screen Name] for SkyTrust Airlines

Read the attached "PROJECT_CONTEXT_FOR_AI_STUDIO.md". 

Generate a single-file, production-ready React 19 component in TypeScript for `src/pages/[PageName].tsx`.

### MANDATORY CONSTRAINTS:
1. Pure UI only — DO NOT write live backend fetch or API calls. The developer connects the backend manually.
2. Provide rich, realistic mock data at the top of the file so the page renders interactively in standalone mode.
3. Use strict `import type { ... }` for all TypeScript type-only imports.
4. Use `import { Link } from '@tanstack/react-router'` for internal navigation links.
5. Use only installed primitives:
   - `import { Button } from '@/components/ui/button'`
   - `import { Input } from '@/components/ui/input'`
   - `import { Card, CardContent } from '@/components/ui/card'`
   - `import { useTheme } from '@/components/ui/theme-provider'`
   - `import { ... } from 'lucide-react'`
6. Follow the B2B Neo-Aviation Clean aesthetic with glassmorphic containers (`backdrop-blur-xl`), aerospace cobalt `#2563EB`, Geist Sans/Mono fonts, and full dual-theme support (light and dark mode via `.dark`).
7. Implement realistic interactive states: state toggles, interactive buttons, modal dialogs, loading skeletons, and empty state fallbacks.

### SPECIFIC REQUIREMENTS FOR THIS SCREEN:
[List your custom requirements for the specific screen here...]
```

