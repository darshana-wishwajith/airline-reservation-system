import { cn } from "cn"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

export interface FormSelectOption {
  value: string
  label: string
  hint?: string
}

/** shadcn Select styled to match the app's form inputs (h-11, rounded-lg). */
export function FormSelect({
  id,
  value,
  onChange,
  options,
  placeholder = "Select…",
  disabledValues = [],
}: {
  id?: string
  value: string
  onChange: (value: string) => void
  options: FormSelectOption[]
  placeholder?: string
  disabledValues?: string[]
}) {
  const byValue = new Map(options.map((o) => [o.value, o]))
  return (
    <Select value={value || null} onValueChange={(v) => onChange(String(v ?? ""))}>
      <SelectTrigger
        id={id}
        className={cn(
          "!h-11 w-full rounded-lg border border-slate-200 bg-white/80 px-3.5 text-sm cursor-pointer transition-colors",
          "hover:border-slate-300 focus-visible:border-blue-500 focus-visible:ring-3 focus-visible:ring-blue-500/20 data-[popup-open]:border-blue-500",
          "dark:border-slate-700 dark:bg-slate-950/50",
        )}
      >
        <SelectValue placeholder={placeholder}>
          {(v) => {
            const o = v == null ? undefined : byValue.get(String(v))
            return o ? (
              <span className="truncate font-medium text-slate-900 dark:text-slate-100">{o.label}</span>
            ) : (
              <span className="text-slate-400">{placeholder}</span>
            )
          }}
        </SelectValue>
      </SelectTrigger>
      <SelectContent
        alignItemWithTrigger={false}
        className="w-auto min-w-(--anchor-width) max-w-[22rem] max-h-64 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-1 shadow-xl"
      >
        {options.map((o) => (
          <SelectItem
            key={o.value}
            value={o.value}
            disabled={disabledValues.includes(o.value)}
            className="rounded-md py-2 pl-2.5 cursor-pointer data-[highlighted]:bg-blue-500/10"
          >
            <span className="font-medium">{o.label}</span>
            {o.hint && <span className="text-xs text-slate-500 dark:text-slate-400">{o.hint}</span>}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
