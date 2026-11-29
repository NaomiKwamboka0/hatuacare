import { useEffect, useRef, useState } from "react"
import { Check, ChevronDown, ChevronUp, ExternalLink, Radio, Sheet as SheetIcon } from "lucide-react"

import { cn } from "@/lib/utils"

type Cells = Record<string, unknown>
export interface LivePreview {
  Patients?: Cells
  Supplies?: Cells[]
}

const P_COLS = ["Time", "Ward", "Bed", "IP No.", "What happened", "BP", "Pulse", "Temp °C", "SpO2 %", "Other readings", "Warning"]
const S_COLS = ["Time", "Ward", "Item", "What happened", "Qty", "Expiry date"]
const LETTERS = "ABCDEFGHIJKLMNOP"

/** A small Google-Sheets-style window that floats over the Record screen and fills in
 *  the row while the nurse speaks, so she can see exactly what will be written and where. */
export function FloatingSheet({ preview, rows, state, sheetUrl, showPatient, connected = true }: {
  preview: LivePreview | null
  rows: { Patients?: number; Supplies?: number }
  state: "listening" | "writing" | "review" | "saved"
  sheetUrl?: string
  showPatient: boolean
  connected?: boolean
}) {
  const [open, setOpen] = useState(true)
  if (!preview) return null
  const supplies = preview.Supplies ?? []
  const label = { listening: "Listening · writing live", writing: "Writing what you said", review: "Check, then approve", saved: connected ? "Saved in Google Sheets" : "Saved on this device" }[state]

  return (
    <div className="fixed right-3 bottom-3 left-3 z-40 sm:left-auto sm:w-[34rem]">
      <div className="overflow-hidden rounded-xl border bg-card shadow-2xl shadow-indigo-950/15">
        <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-2 border-b bg-muted/60 px-3 py-2 text-left">
          <SheetIcon className="size-4 text-primary" />
          <span className="text-sm font-semibold">HatuaCare Ward Sheet</span>
          <span className={cn("ml-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium",
            state === "saved" ? "bg-indigo-100 text-indigo-800" : "bg-red-50 text-red-700")}>
            {state === "saved" ? <Check className="size-3" /> : <Radio className="size-3 animate-pulse" />} {label}
          </span>
          <span className="ml-auto text-muted-foreground">{open ? <ChevronDown className="size-4" /> : <ChevronUp className="size-4" />}</span>
        </button>
        {open && (
          <div className="max-h-[45vh] space-y-3 overflow-auto p-2">
            {showPatient && preview.Patients && (
              <MiniGrid tab="Patients" cols={P_COLS} rows={[preview.Patients]} firstRow={rows.Patients} saved={state === "saved"} />
            )}
            {supplies.length > 0 && (
              <MiniGrid tab="Supplies" cols={S_COLS} rows={supplies} firstRow={rows.Supplies} saved={state === "saved"} />
            )}
            {sheetUrl && (
              <a href={sheetUrl} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-1 text-xs font-medium text-primary hover:underline">
                Open in Google Sheets <ExternalLink className="size-3" />
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function MiniGrid({ tab, cols, rows, firstRow, saved }: {
  tab: string; cols: string[]; rows: Cells[]; firstRow?: number; saved: boolean
}) {
  return (
    <div>
      <p className="mb-1 px-1 text-xs text-muted-foreground">
        <b className="text-foreground">{tab}</b> tab · {saved ? "saved in" : "new"} row{rows.length > 1 ? "s" : ""}{" "}
        {firstRow ? (rows.length > 1 ? `${firstRow}–${firstRow + rows.length - 1}` : firstRow) : "…"}
      </p>
      <div className="overflow-x-auto rounded-md border">
        <table className="w-max border-collapse text-xs">
          <thead>
            <tr className="bg-muted text-[10px] text-muted-foreground">
              <th className="w-8 border-r border-b" />
              {cols.map((c, i) => <th key={c} className="border-r border-b px-2 font-normal">{LETTERS[i]}</th>)}
            </tr>
            <tr className="bg-muted/60">
              <th className="border-r border-b px-1 text-[10px] font-normal text-muted-foreground">1</th>
              {cols.map((c) => <th key={c} className="border-r border-b px-2 py-1 text-left font-semibold whitespace-nowrap">{c}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className={saved ? "bg-indigo-50/60" : "bg-amber-50/40"}>
                <td className="border-r border-b px-1 text-center text-[10px] font-semibold text-primary">{firstRow ? firstRow + i : "+"}</td>
                {cols.map((c) => <Cell key={c} value={r[c]} warn={c === "Warning"} />)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

/** A cell that flashes when its value changes, so the nurse sees what was just heard. */
function Cell({ value, warn }: { value: unknown; warn?: boolean }) {
  const text = value === null || value === undefined ? "" : String(value)
  const prev = useRef(text)
  const [flash, setFlash] = useState(false)
  useEffect(() => {
    if (prev.current !== text && text) {
      setFlash(true)
      const t = window.setTimeout(() => setFlash(false), 900)
      prev.current = text
      return () => window.clearTimeout(t)
    }
    prev.current = text
  }, [text])
  return (
    <td className={cn("max-w-48 truncate border-r border-b px-2 py-1 whitespace-nowrap transition-colors duration-700",
      flash && "bg-indigo-200/70", warn && text && "font-semibold text-red-700")} title={text}>
      {text || <span className="text-muted-foreground/50">·</span>}
    </td>
  )
}
