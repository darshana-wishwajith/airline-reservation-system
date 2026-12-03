import { useMemo, useState } from "react"
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react"
import { cn } from "cn"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

/*
 * Date + time picker in the shadcn style (Popover + calendar grid + Selects).
 * Value is a UTC wall-clock string "YYYY-MM-DDTHH:mm" (same as <input type="datetime-local">).
 */

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"]
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
const pad = (n: number) => String(n).padStart(2, "0")

function parse(value: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value)
  if (!m) return null
  return { y: +m[1], mo: +m[2] - 1, d: +m[3], h: +m[4], mi: +m[5] }
}

const dayKey = (y: number, mo: number, d: number) => `${y}-${pad(mo + 1)}-${pad(d)}`

function todayKey() {
  const n = new Date()
  return dayKey(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate())
}

function label(value: string) {
  const p = parse(value)
  if (!p) return null
  const d = new Date(Date.UTC(p.y, p.mo, p.d))
  const date = d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })
  return `${date} · ${pad(p.h)}:${pad(p.mi)}`
}

const timeTrigger =
  "!h-9 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/50 px-3 font-mono text-sm cursor-pointer"
const menu =
  "rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-1 shadow-xl max-h-60"

export function DateTimePicker({
  id,
  value,
  onChange,
  minDate,
  placeholder = "Pick a date and time",
  invalid,
}: {
  id?: string
  value: string
  onChange: (value: string) => void
  /** Earliest selectable day, "YYYY-MM-DD" */
  minDate?: string
  placeholder?: string
  invalid?: boolean
}) {
  const parsed = parse(value)
  const [open, setOpen] = useState(false)
  const start = parsed ?? (() => {
    const n = new Date()
    return { y: n.getUTCFullYear(), mo: n.getUTCMonth() }
  })()
  const [view, setView] = useState({ y: start.y, mo: start.mo })

  const cells = useMemo(() => {
    const first = new Date(Date.UTC(view.y, view.mo, 1)).getUTCDay()
    const days = new Date(Date.UTC(view.y, view.mo + 1, 0)).getUTCDate()
    const out: { y: number; mo: number; d: number; outside: boolean }[] = []
    for (let i = 0; i < 42; i++) {
      const dt = new Date(Date.UTC(view.y, view.mo, i - first + 1))
      out.push({ y: dt.getUTCFullYear(), mo: dt.getUTCMonth(), d: dt.getUTCDate(), outside: i < first || i >= first + days })
    }
    return out
  }, [view])

  const hour = parsed ? parsed.h : 9
  const minute = parsed ? parsed.mi : 0
  const minuteOptions = useMemo(() => {
    const list = Array.from({ length: 12 }, (_, i) => i * 5)
    return list.includes(minute) ? list : [...list, minute].sort((a, b) => a - b)
  }, [minute])

  function set(next: Partial<{ y: number; mo: number; d: number; h: number; mi: number }>) {
    const base = parsed ?? { y: view.y, mo: view.mo, d: 1, h: hour, mi: minute }
    const v = { ...base, ...next }
    onChange(`${dayKey(v.y, v.mo, v.d)}T${pad(v.h)}:${pad(v.mi)}`)
  }

  const shift = (delta: number) =>
    setView((v) => {
      const d = new Date(Date.UTC(v.y, v.mo + delta, 1))
      return { y: d.getUTCFullYear(), mo: d.getUTCMonth() }
    })

  const selectedKey = parsed ? dayKey(parsed.y, parsed.mo, parsed.d) : null
  const today = todayKey()

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (next && parsed) setView({ y: parsed.y, mo: parsed.mo })
      }}
    >
      <PopoverTrigger
        id={id}
        aria-invalid={invalid || undefined}
        className={cn(
          "flex h-11 w-full items-center gap-2.5 rounded-lg border border-slate-200 bg-white/80 px-3.5 text-left text-sm outline-none transition-colors cursor-pointer",
          "hover:border-slate-300 focus-visible:border-blue-500 focus-visible:ring-3 focus-visible:ring-blue-500/20 data-[popup-open]:border-blue-500 data-[popup-open]:ring-3 data-[popup-open]:ring-blue-500/20",
          "dark:border-slate-700 dark:bg-slate-950/50 aria-invalid:border-red-500",
        )}
      >
        <CalendarDays className="h-4 w-4 shrink-0 text-slate-400" />
        <span className={cn("flex-1 truncate", parsed ? "font-medium text-slate-900 dark:text-slate-100" : "text-slate-400")}>
          {label(value) ?? placeholder}
        </span>
        {parsed && <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">UTC</span>}
      </PopoverTrigger>

      <PopoverContent align="start" className="w-[300px] gap-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 shadow-xl">
        <div className="flex items-center justify-between">
          <button type="button" onClick={() => shift(-1)} aria-label="Previous month" className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <p className="text-sm font-semibold" aria-live="polite">
            {MONTHS[view.mo]} {view.y}
          </p>
          <button type="button" onClick={() => shift(1)} aria-label="Next month" className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div role="grid" aria-label={`${MONTHS[view.mo]} ${view.y}`} className="grid grid-cols-7 gap-0.5 text-center">
          {WEEKDAYS.map((w) => (
            <span key={w} className="py-1 text-[11px] font-medium text-slate-400">{w}</span>
          ))}
          {cells.map((c) => {
            const key = dayKey(c.y, c.mo, c.d)
            const disabled = !!minDate && key < minDate
            const selected = key === selectedKey
            return (
              <button
                key={key}
                type="button"
                disabled={disabled}
                aria-pressed={selected}
                aria-label={new Date(Date.UTC(c.y, c.mo, c.d)).toDateString()}
                onClick={() => {
                  set({ y: c.y, mo: c.mo, d: c.d })
                  if (c.outside) setView({ y: c.y, mo: c.mo })
                }}
                className={cn(
                  "h-9 rounded-lg text-sm transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-30",
                  selected
                    ? "bg-blue-600 font-semibold text-white hover:bg-blue-600"
                    : "hover:bg-slate-100 dark:hover:bg-slate-800",
                  !selected && c.outside && "text-slate-300 dark:text-slate-600",
                  !selected && key === today && "font-semibold text-blue-600 ring-1 ring-inset ring-blue-500/40 dark:text-blue-400",
                )}
              >
                {c.d}
              </button>
            )
          })}
        </div>

        <div className="border-t border-slate-200 dark:border-slate-800 pt-3">
          <p className="mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">Time (UTC, 24-hour)</p>
          <div className="grid grid-cols-2 gap-2">
            <Select value={String(hour)} onValueChange={(v) => set({ h: Number(v) })}>
              <SelectTrigger aria-label="Hour" className={timeTrigger}>
                <SelectValue>{(v) => (v == null ? "Hour" : `${pad(Number(v))} h`)}</SelectValue>
              </SelectTrigger>
              <SelectContent className={menu}>
                {Array.from({ length: 24 }, (_, h) => (
                  <SelectItem key={h} value={String(h)} className="font-mono">{pad(h)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={String(minute)} onValueChange={(v) => set({ mi: Number(v) })}>
              <SelectTrigger aria-label="Minute" className={timeTrigger}>
                <SelectValue>{(v) => (v == null ? "Minute" : `${pad(Number(v))} min`)}</SelectValue>
              </SelectTrigger>
              <SelectContent className={menu}>
                {minuteOptions.map((m) => (
                  <SelectItem key={m} value={String(m)} className="font-mono">{pad(m)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex justify-between">
          <button
            type="button"
            onClick={() => {
              const n = new Date()
              setView({ y: n.getUTCFullYear(), mo: n.getUTCMonth() })
            }}
            className="rounded-lg px-2 py-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-500/10 cursor-pointer"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-lg bg-blue-600 px-3 py-1 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
          >
            Done
          </button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
