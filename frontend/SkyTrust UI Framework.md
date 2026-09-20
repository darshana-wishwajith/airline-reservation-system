# SkyTrust UI/UX Design System & HCI Framework

**A B2B Neo-Aviation Clean, Glassmorphic Frosted, Dynamic Scrollytelling Architecture**

---

## 1. Executive Summary & Design Principles

SkyTrust is an enterprise-grade airline reservation system that balances deep relational data integrity with cutting-edge, precision-engineered user experience design. The visual identity rejects generic, overly flat enterprise patterns in favor of **B2B Neo-Aviation Clean**: a synthesis of surgical slate precision, aerospace cobalt branding, and physical glassmorphic depth.

### 1.1 Core Design Pillars

- **Precision Aerodynamics** — Clean, structured informational density inspired by flight telemetry, modern cockpit heads-up displays (HUDs), and global logistical tracking systems.
- **Depth through Glassmorphism** — Structural containers float above dynamic canvases using multi-layered frosted glass (`backdrop-blur-xl`), sub-pixel boundaries, and refractive specular sheen lines, avoiding flat, opaque blocks.
- **Deterministic Feedback & Pessimistic Protection** — State management prioritizes transactional clarity. When reserving physical seat inventory, interactive surfaces morph into transactional locked states to prevent race conditions and double-submits.
- **Dual-Spectrum Theming** — Native, zero-flicker dynamic switching between **Day Runways** (crisp slate haze surfaces with cobalt accents) and **Night Operations** (deep obsidian canvas with luminescent runway markers).

---

## 2. Color Palette & Token Architecture

The design token architecture uses CSS Custom Properties formatted in HSL (Hue, Saturation, Lightness) channel values to allow dynamic alpha composite adjustments across glassmorphic layers.

### 2.1 CSS Design Tokens

```css
@layer base {
  :root {
    /* Base Surfaces & Canvas */
    --background: 210 40% 98%; /* #F8FAFC - Crisp Slate Haze */
    --foreground: 222 47% 11%; /* #0F172A - Deep Obsidian Slate */

    /* Neo-Aviation Brand Identity */
    --primary: 221 83% 53%; /* #2563EB - Aerospace Cobalt Blue */
    --primary-foreground: 210 40% 98%; /* #FFFFFF */
    --primary-glow: 221 83% 53% / 0.15; /* Soft ambient focus aura */

    /* Secondary & Structural Muted Panels */
    --secondary: 214 32% 91%; /* #E2E8F0 - Panel Surface */
    --secondary-foreground: 222 47% 11%;
    --muted: 215 16% 47%; /* #64748B - Telemetry Subtitles */
    --muted-foreground: 215 16% 47%;

    /* Precision Frosted Glass Surfaces */
    --glass-bg: 0 0% 100% / 0.65; /* Frosted White Overlay */
    --glass-border: 214 32% 91% / 0.70; /* Semi-transparent structural boundary */
    --glass-sheen: 0 0% 100% / 0.40; /* Specular top-edge refraction */
    --card: 0 0% 100% / 0.75;
    --card-foreground: 222 47% 11%;

    /* Telemetry & Seat Availability States */
    --status-success: 142 71% 45%; /* #10B981 - Seat Open / Confirmed */
    --status-success-bg: 142 71% 45% / 0.12;
    --status-warning: 38 92% 50%; /* #F59E0B - Critical Capacity (<5 seats) */
    --status-warning-bg: 38 92% 50% / 0.12;
    --status-danger: 0 84% 60%; /* #EF4444 - Locked / Collision / 409 */
    --status-danger-bg: 0 84% 60% / 0.12;
    --status-occupied: 215 16% 47%; /* #64748B - Non-interactive / Sold Out */
    --status-occupied-bg: 215 20% 90% / 0.50;

    /* Dividers, Borders & Focus Rings */
    --border: 214 32% 91%;
    --input: 214 32% 91%;
    --ring: 221 83% 53%;
    --radius: 0.5rem; /* 8px base border radius */
  }

  .dark { /* Night Operations Surfaces & Deep Space Canvas */
    --background: 222 47% 5%; /* #020617 - Deep Space Obsidian */
    --foreground: 210 40% 98%; /* #F8FAFC - Luminescent White */

    /* Night Runway Branding */
    --primary: 217 91% 60%; /* #3B82F6 - Runway Beacon Blue */
    --primary-foreground: 222 47% 5%;
    --primary-glow: 217 91% 60% / 0.35;

    /* Secondary & Dark Panel Tints */
    --secondary: 217 33% 15%; /* #1E293B */
    --secondary-foreground: 210 40% 98%;
    --muted: 215 20% 65%; /* #94A3B8 */
    --muted-foreground: 215 20% 65%;

    /* Dark Frosted Glass Surfaces */
    --glass-bg: 222 47% 8% / 0.65; /* Obsidian frosted glass */
    --glass-border: 217 33% 25% / 0.50; /* Equivalent to border-white/10 */
    --glass-sheen: 210 40% 98% / 0.08; /* Sub-pixel top rim light */
    --card: 222 47% 8% / 0.75;
    --card-foreground: 210 40% 98%;

    /* Night Vision Telemetry & Seat States */
    --status-success: 158 64% 52%; /* #34D399 - Night Vision Emerald */
    --status-success-bg: 158 64% 52% / 0.15;
    --status-warning: 45 93% 47%; /* #FBBF24 */
    --status-warning-bg: 45 93% 47% / 0.15;
    --status-danger: 0 91% 71%; /* #F87171 */
    --status-danger-bg: 0 91% 71% / 0.15;
    --status-occupied: 215 25% 27%; /* #334155 */
    --status-occupied-bg: 215 25% 20% / 0.60;

    /* Dark Borders & Highlights */
    --border: 217 33% 18%;
    --input: 217 33% 18%;
    --ring: 217 91% 60%;
  }
}
```

### 2.2 Functional Palette Mapping

| Role | Light | Dark | Usage |
|---|---|---|---|
| **Primary Brand Surface** | `#2563EB` Cobalt Blue | `#3B82F6` | Core action triggers (Search Flights, Confirm Booking, Sign In) and active seat selections |
| **Success Accent** | `#10B981` | `#34D399` | High seat availability indicators (>10 seats remaining), payment confirmations, 201 Created states |
| **Warning Accent** | `#F59E0B` | `#FBBF24` | Low availability warnings (<5 seats left), cancellation fee deduction notices |
| **Danger Accent** | `#EF4444` | `#F87171` | 409 Conflict alerts, duplicate seat collision errors, destructive booking cancellation triggers |
| **Neutral Slate** | `#64748B` | `#334155` | Non-interactive occupied seats, disabled buttons, secondary airport codes |

---

## 3. Typography & Information Hierarchy

Strict dual-font stack prioritizing clarity for both high-density data and branding: **Geist Sans** (Primary) paired with **Geist Mono** (Telemetry/Data).

### 3.1 Font Stack Definitions

- **Primary Body & Display**: `Geist Sans, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif` — marketing copy, modal titles, form labels, button labels.
- **Telemetry & Monospace Data**: `Geist Mono, "SF Mono", Menlo, Consolas, monospace` — strictly enforced for Airport IATA Codes (CMB, JFK), Seat Positions (12A), Booking Reference Hashes, Timestamps, Flight Numbers, and Currency Totals.

### 3.2 Typographic Hierarchy Scale

| Level | Size | Line Height | Weight | Tracking | Context |
|---|---|---|---|---|---|
| **Display Hero** | `text-4xl md:text-5xl lg:text-6xl` (36–60px) | `leading-[1.1]` | `font-extrabold` (800) | `tracking-tight` (-0.02em) | Primary landing page hero headlines |
| **H1 Primary Page/Screen Header** | `text-2xl md:text-3xl` (24–30px) | `leading-tight` (1.25) | `font-bold` (700) | `tracking-tight` (-0.015em) | Dashboard titles, checkout headers, search result titles |
| **H2 Section & Card Title** | `text-lg md:text-xl` (18–20px) | `leading-snug` (1.35) | `font-semibold` (600) | `tracking-normal` (0em) | Modal headers, ticket card sections, baggage calculator drawers |
| **Body Regular** | `text-sm` (14px) | `leading-relaxed` (1.6) | `font-normal` (400) | — | Passenger inputs, explanatory text, system descriptions |
| **Telemetry & Metadata** | `text-xs` (12px) | `leading-none` (1.0) | `font-medium` (500), `font-mono`, `uppercase` | `tracking-wider` (0.05em) | Micro-badges, seat coordinates, gate identifiers, flight statuses |

---

## 4. Spacing, Elevation & Layout Foundations

### 4.1 8-Point Geometric Spacing Grid

All layout margins, paddings, and flex/grid gaps strictly align with an 8pt architectural stride:

| Token | Value | Usage |
|---|---|---|
| `spacing-1` | 4px (0.25rem) | Micro-gaps between badges and icon offsets |
| `spacing-2` | 8px (0.5rem) | Internal padding for buttons, seat pills, compact table cells |
| `spacing-3` | 12px (0.75rem) | Form field vertical padding and input gaps |
| `spacing-4` | 16px (1.0rem) | Standard card body padding and column gutter spacing |
| `spacing-6` | 24px (1.5rem) | Outer panel padding, modal margins, widget gaps |
| `spacing-8` | 32px (2.0rem) | Page section boundaries and major layout dividers |
| `spacing-12` | 48px (3.0rem) | Hero banner margins and desktop section buffers |
| `spacing-16` | 64px (4.0rem) | 3D scroll narrative step offsets |

### 4.2 Elevation, Depth & Frosted Glass Treatment

Containers use multi-layered light physical refraction rather than heavy, muddy solid drop shadows.

**Frosted Glass Panel (`.glass-panel`)**
- Backdrop Blur: `backdrop-blur-xl` (24px blur filter)
- Light Background: `hsl(var(--glass-bg))` (White at 65% opacity)
- Dark Background: `hsl(var(--glass-bg))` (Obsidian Slate at 65% opacity)
- Structural Border: `1px solid hsl(var(--glass-border))`
- Specular Refraction Highlight: `box-shadow: inset 0 1px 0 0 hsl(var(--glass-sheen)), 0 10px 25px -5px rgba(0,0,0,0.05), 0 8px 10px -6px rgba(0,0,0,0.01)`

**Elevated Floating Modal / Drawer (`.glass-modal`)**
- Backdrop Blur: `backdrop-blur-2xl` (40px blur filter)
- Border: `1px solid hsl(var(--glass-border))`
- Deep Drop Shadow: `0 25px 50px -12px rgba(0,0,0,0.18)`
- Dark Mode Shadow: `0 25px 50px -12px rgba(0,0,0,0.65)`

**Active Interactive Seat Halo (`.seat-glow`)**
- Box Shadow: `0 0 15px 2px hsl(var(--primary) / 0.45)`

### 4.3 Border Radius System

| Element Type | Radius |
|---|---|
| Seat Selection Pins & Utility Chips | `rounded-md` (6px) or `rounded-full` |
| Form Inputs, Trigger Buttons & Dropdowns | `rounded-lg` (8px) |
| Information Cards, HUD Panels & Floating Headers | `rounded-xl` (12px) |
| Large Drawers, Dialogs & Ticket View Shells | `rounded-2xl` (16px) |

---

## 5. Architectural Component Specifications

### 5.1 Hybrid Orthographic Glass Seat Grid (`/book/:flight_id`)

The seat selection interface provides a clear 2.5D perspective while remaining easily readable on mobile and desktop screens.

- **Perspective Canvas**: Container applies a 3D isometric plane tilt: `style="perspective: 1000px;"` with an inner shell using `transform: rotateX(12deg); transform-style: preserve-3d;`.
- **Stride Configuration**: Standard 3-3 commercial cabin configuration: `[Seat A][Seat B][Seat C] --- [Aisle Buffer: 32px] --- [Seat D][Seat E][Seat F]`.
- **Interactive Seat Pill Specs**:
  - Dimensions: Fixed ratio square `w-11 h-11 md:w-12 md:h-12`
  - Physical Headrest Cutout: Inset top curvature rendering a subtle curved border (`border-t-2 border-primary/20`)
  - Micro-Badges: Each seat features a floating badge centered with `font-mono text-xs font-semibold`

**Interactive States**

| State | Classes |
|---|---|
| **Available** | `bg-white/40 dark:bg-slate-900/40 border border-slate-300 dark:border-slate-700 text-foreground hover:border-primary hover:bg-primary/10 hover:scale-105 active:scale-95 transition-all cursor-pointer` |
| **Selected** | `bg-blue-600 border-blue-400 text-white shadow-lg shadow-blue-500/30 scale-105 animate-pulse cursor-pointer` |
| **Occupied** | `bg-slate-200/50 dark:bg-slate-800/50 border-transparent text-slate-400 dark:text-slate-600 cursor-not-allowed pointer-events-none opacity-60` |

**Real-Time Summary HUD Drawer**
- Floating fixed panel docked at bottom-right viewport.
- Displays: Selected Seat Badges (e.g., 12A, 12B), Real-time Total (`base_fare × count`), and Confirm Booking Action Button.

### 5.2 Flight Discovery & Search HUD

- **Search Form Card**: Floating pill layout housing Origin Code input, Destination Code input, Date Selector, and Search Action button.
- **Input Styling**: `h-11 px-4 rounded-lg border border-slate-300/80 dark:border-slate-800 bg-white/50 dark:bg-slate-900/50 backdrop-blur-sm text-foreground focus:ring-2 focus:ring-primary focus:border-transparent font-sans text-sm`

**Flight Results Table**
- Alternating frosted rows with subtle hover transitions (`hover:bg-primary/5`)
- Airport Codes highlighted in `font-mono font-bold text-sm tracking-wide text-foreground`
- Status Indicators:
  - Emerald pill for >10 seats remaining: `bg-emerald-500/10 text-emerald-600 border border-emerald-500/20`
  - Amber pulsing pill for <5 seats remaining: `bg-amber-500/10 text-amber-600 border border-amber-500/20`
  - Strikethrough slate pill for Sold Out: `bg-slate-200 dark:bg-slate-800 text-muted-foreground`

### 5.3 Skeuomorphic Digital Boarding Pass (`/ticket/:flight_id`)

- **Geometry**: Vertical card layout split into two distinct panels separated by a perforated divider line and half-circle notch cutouts on both left and right edges.
- **Top Itinerary Panel**: Flight Number, Origin Airport Code with City name, Arrow Route icon, Destination Airport Code with City name, Departure UTC timestamp, and Lead Passenger name.
- **Bottom Receipt Panel**: Assigned multi-seat badge array (12A, 12B), total fare paid, and an automated SVG QR/Barcode component encoding the reservation reference hash.
- **Action Controls**: Print Pass trigger and Return to Dashboard button.

---

## 6. Micro-Interactions & Animation Choreography

### 6.1 Motion Tokens (Framer Motion & CSS)

| Type | Duration | Easing | Usage |
|---|---|---|---|
| **Immediate Micro-Feedback** | 150ms | `easeOut` | Button clicks, hover scales, active tab switches |
| **Medium Transition** | 250ms | `[0.16, 1, 0.3, 1]` | Dropdown expansions, modal backdrop fades, seat selection transitions |
| **Orchestrated Screen Transitions** | 400ms | `[0.25, 1, 0.5, 1]` | Drawer slides, page route mounts |

### 6.2 Scrollytelling Timeline Choreography (GSAP ScrollTrigger)

| Scroll Range | Sequence |
|---|---|
| **0–20%** — Macro Orbit | Three.js camera orbits photorealistic 3D globe. Flight routes illuminate along geodesic arcs. |
| **20–45%** — Runway Descent | Camera plunges toward departure runway. Airplane accelerates and rotates up into climb attitude. |
| **45–65%** — Cruise Telemetry | Camera locks parallel to aircraft fuselage. Three.js Drei `<Html>` pins track geometry, exposing clickable hot-points (Baggage rules, Flight availability). |
| **65–85%** — Cabin Cutaway | Plane skin becomes transparent wireframe glass. Camera glides directly through fuselage into cabin center aisle. |
| **85–100%** — Seat Handoff | Camera swoops into Row 12. Cabin mesh aligns orthographically. UI seat reservation drawer slides up over canvas to initiate `/book/:flight_id`. |

---

## 7. HCI Safety Constraints & Defensive UX Patterns

- **Concurrency Defense Feedback**: Upon clicking "Confirm Booking," buttons instantly transition to a disabled state with an embedded loading spinner. This communicates that the system is executing row-level locks (`SELECT ... FOR UPDATE`) and prevents accidental double-charges.
- **Collision Handling**: On HTTP 409 Conflict responses (seat collision), the UI leaves the user on the seat map, deselects the contested seat, highlights it in solid occupied slate, and surfaces a persistent toast: *"Seat 12A was just reserved by another traveler. Please pick an alternative seat."*
- **Non-Blocking Baggage Calculators**: Baggage fee calculations run asynchronously in micro-modals, displaying instant estimates without clearing seat selections or reloading the checkout workflow.
- **Zero Empty States**: If flight searches return zero matches, the UI displays a clean glass card with suggestions for nearby dates rather than a blank screen.

---

## 8. AI Component Generation Prompt Rules

When using this specification inside AI code generation environments (Cursor, Claude, v0), enforce these rules:

1. Always use Tailwind CSS v4 arbitrary values mapped to the defined CSS variables (`hsl(var(--primary))`, `hsl(var(--glass-bg))`).
2. Always implement complete Dark Mode variants (`dark:...`) for all component surfaces, borders, and text tokens.
3. Import all system icons exclusively from `lucide-react`.
4. Wrap all airport codes, timestamps, seat numbers, and flight IDs in `font-mono tracking-wider`.
5. Maintain frosted glass container styling: `backdrop-blur-xl bg-white/65 border border-slate-200/70 shadow-xl dark:bg-slate-950/65 dark:border-white/10`.
6. Apply defensive loading states to any button triggering transactional API modifications (`POST /api/book`, `POST /api/cancel-booking`).
7. Maintain an 8pt layout stride without introducing non-standard padding or margin values.
