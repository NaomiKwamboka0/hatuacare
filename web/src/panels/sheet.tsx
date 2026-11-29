import { useCallback, useEffect, useMemo, useState } from "react"
import { toast } from "sonner"
import {
  ArrowDown, ArrowUp, ChevronDown, ExternalLink, Filter, Info, Link2, Plus, Search, X,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { cn } from "@/lib/utils"
import { sheet, type Cell, type SheetRow, type SheetTab, type SheetView, type SummaryCard } from "@/lib/api"

const TABS: SheetTab[] = ["Summary", "Stock", "Patients", "Supplies", "Items", "Sources"]
const COL_LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"

/** "Order*" = starts with, "Expired|Wasted" = any of, else exact. */
function matches(value: Cell, rule: string) {
  const v = String(value ?? "")
  return rule.split("|").some((r) => (r.endsWith("*") ? v.startsWith(r.slice(0, -1)) : v === r))
}

function todoClass(v: string) {
  if (v.startsWith("Out")) return "bg-red-50 text-red-700 ring-red-200"
  if (v.startsWith("Order")) return "bg-amber-50 text-amber-800 ring-amber-200"
  if (v.startsWith("Too much")) return "bg-indigo-50 text-indigo-700 ring-indigo-200"
  if (v === "OK") return "bg-slate-100 text-slate-700 ring-slate-200"
  return ""
}

function CellView({ col, value }: { col: string; value: Cell }) {
  const v = value ?? ""
  if (col === "Link" && v) {
    return (
      <a href={String(v)} target="_blank" rel="noopener noreferrer"
        className="inline-flex items-center gap-1 text-primary underline-offset-2 hover:underline">
        Open <ExternalLink className="size-3" />
      </a>
    )
  }
  if ((col === "What to do" || col === "Warning") && v) {
    const cls = col === "Warning" ? "bg-red-50 text-red-700 ring-red-200" : todoClass(String(v))
    return <span className={cn("rounded-md px-1.5 py-0.5 text-xs font-medium ring-1 ring-inset", cls)}>{String(v)}</span>
  }
  return <>{typeof v === "number" ? v.toLocaleString("en-KE") : String(v)}</>
}

const isNum = (v: Cell) => typeof v === "number" || (v !== "" && v != null && !isNaN(Number(v)))

export function SheetPanel({ initialTab = "Summary", initialFilters = {}, syncKey = 0 }: {
  initialTab?: SheetTab; initialFilters?: Record<string, string>; syncKey?: number
}) {
  const [tab, setTab] = useState<SheetTab>(initialTab)
  const [data, setData] = useState<SheetView | null>(null)
  const [q, setQ] = useState("")
  const [filters, setFilters] = useState<Record<string, string>>(initialFilters)
  const [sort, setSort] = useState<{ col: string; dir: 1 | -1 } | null>(null)
  const [showAbout, setShowAbout] = useState(false)
  const [adding, setAdding] = useState(false)
  const [items, setItems] = useState<string[]>([])

  const load = useCallback((t: SheetTab) => {
    setData(null)
    sheet.view(t).then(setData).catch(() => toast.error("Could not load this tab."))
  }, [])

  useEffect(() => { load(tab) }, [tab, load, syncKey])
  // live: changes made straight in Google Sheets show up here within 30 seconds
  useEffect(() => {
    const t = window.setInterval(() => {
      if (document.visibilityState === "visible") sheet.view(tab).then(setData).catch(() => undefined)
    }, 30_000)
    return () => window.clearInterval(t)
  }, [tab])
  useEffect(() => {
    sheet.view("Items").then((v) => setItems(v.rows.map((r) => String(r.Item)))).catch(() => undefined)
  }, [])

  const go = (t: SheetTab, f: Record<string, string> = {}) => {
    setTab(t); setFilters(f); setQ(""); setSort(null); setAdding(false)
  }

  const options = useMemo(() => {
    const o: Record<string, string[]> = {}
    for (const c of data?.filters ?? []) {
      o[c] = [...new Set((data?.rows ?? []).map((r) => String(r[c] ?? "")).filter(Boolean))].sort()
    }
    return o
  }, [data])

  const rows = useMemo(() => {
    let r = data?.rows ?? []
    for (const [c, v] of Object.entries(filters)) if (v) r = r.filter((row) => matches(row[c] as Cell, v))
    if (q.trim()) {
      const s = q.toLowerCase()
      r = r.filter((row) => (data?.columns ?? []).some((c) => String(row[c] ?? "").toLowerCase().includes(s)))
    }
    if (sort) {
      r = [...r].sort((a, b) => {
        const x = a[sort.col] as Cell, y = b[sort.col] as Cell
        const cmp = isNum(x) && isNum(y) ? Number(x) - Number(y) : String(x ?? "").localeCompare(String(y ?? ""))
        return cmp * sort.dir
      })
    }
    return r
  }, [data, filters, q, sort])

  const activeFilters = Object.entries(filters).filter(([, v]) => v)

  return (
    <div className="overflow-hidden rounded-xl border bg-card shadow-xs">
      {/* title bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
        <button className="flex items-center gap-2 text-left" onClick={() => setShowAbout((s) => !s)}>
          <h2 className="text-base font-semibold">{tab}</h2>
          <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
            <Info className="size-3" /> What is this?
            <ChevronDown className={cn("size-3 transition-transform", showAbout && "rotate-180")} />
          </span>
        </button>
        {data?.sheet_link && (
          <a href={data.sheet_link} target="_blank" rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
            Open in Google Sheets <ExternalLink className="size-3.5" />
          </a>
        )}
      </div>

      {/* explanation */}
      {showAbout && data && (
        <div className="space-y-3 border-b bg-accent/40 px-4 py-3 text-sm">
          <p>{data.what}</p>
          {data.breakdown.length > 0 && (
            <dl className="grid gap-1.5">
              {data.breakdown.map((b) => (
                <div key={b.term} className="grid gap-x-3 sm:grid-cols-[11rem_1fr]">
                  <dt className="font-medium">{b.term}</dt>
                  <dd className="text-muted-foreground">{b.means}</dd>
                </div>
              ))}
            </dl>
          )}
          {!data.connected && (
            <p className="text-xs text-muted-foreground">
              This device isn't linked to the Google Sheet yet, so you're seeing the copy saved here.
            </p>
          )}
        </div>
      )}

      {/* toolbar */}
      {tab !== "Summary" && (
        <div className="flex flex-wrap items-center gap-2 border-b bg-muted/30 px-3 py-2">
          <div className="relative min-w-40 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="h-8 bg-background pl-8" placeholder="Search this tab" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          {data?.filters.map((c) => (
            <NativeSelect key={c} size="sm" className="bg-background" aria-label={`Filter by ${c}`}
              value={options[c]?.includes(filters[c] ?? "") || !filters[c] ? (filters[c] ?? "") : ""}
              onChange={(e) => setFilters((f) => ({ ...f, [c]: e.target.value }))}>
              <NativeSelectOption value="">{c}: all</NativeSelectOption>
              {options[c]?.map((o) => <NativeSelectOption key={o} value={o}>{o}</NativeSelectOption>)}
            </NativeSelect>
          ))}
          {data?.can_add && (
            <Button size="sm" onClick={() => setAdding((a) => !a)}>
              <Plus /> Add row
            </Button>
          )}
        </div>
      )}

      {activeFilters.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-b px-3 py-2 text-xs">
          <Filter className="size-3.5 text-muted-foreground" />
          {activeFilters.map(([c, v]) => (
            <button key={c} onClick={() => setFilters((f) => ({ ...f, [c]: "" }))}
              className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 font-medium text-primary">
              {c}: {v.replace("*", "…").replace("|", " or ")} <X className="size-3" />
            </button>
          ))}
          <button className="text-muted-foreground hover:text-foreground" onClick={() => setFilters({})}>Clear</button>
        </div>
      )}

      {adding && data && <AddRow tab={tab} items={items} onDone={() => { setAdding(false); load(tab) }} />}

      {/* body */}
      <div className="min-h-64">
        {!data && <p className="p-6 text-sm text-muted-foreground">Loading…</p>}
        {data && tab === "Summary" && <SummaryGrid cards={data.cards ?? []} onOpen={(c) => go(c.goto.tab, c.goto.filters)} />}
        {data && tab !== "Summary" && (
          <div className="max-h-[60vh] overflow-auto">
            <table className="w-full border-collapse text-sm">
              <thead className="sticky top-0 z-10 bg-muted text-left">
                <tr className="text-[11px] text-muted-foreground">
                  <th className="w-10 border-r border-b bg-muted" />
                  {data.columns.map((c, i) => (
                    <th key={c} className="border-r border-b px-2 py-0.5 text-center font-normal">{COL_LETTERS[i]}</th>
                  ))}
                </tr>
                <tr>
                  <th className="border-r border-b bg-muted px-2 py-1.5 text-center text-[11px] font-normal text-muted-foreground">1</th>
                  {data.columns.map((c) => (
                    <th key={c} className="border-r border-b px-2 py-1.5 font-semibold whitespace-nowrap">
                      <button className="inline-flex items-center gap-1"
                        onClick={() => setSort((s) => (s?.col === c ? (s.dir === 1 ? { col: c, dir: -1 } : null) : { col: c, dir: 1 }))}>
                        {c}
                        {sort?.col === c && (sort.dir === 1 ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 && (
                  <tr><td colSpan={data.columns.length + 1} className="p-6 text-center text-muted-foreground">No rows match.</td></tr>
                )}
                {rows.map((r, i) => (
                  <Row key={i} n={i + 2} row={r} cols={data.columns} onGoto={(g) => go(g.tab, g.filters)} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* sheet tabs, like the bottom of Google Sheets */}
      <div className="flex items-center gap-1 overflow-x-auto border-t bg-muted/50 px-2 py-1.5">
        {TABS.map((t) => (
          <button key={t} onClick={() => go(t)}
            className={cn(
              "shrink-0 rounded-md px-3 py-1.5 text-sm transition-colors",
              t === tab ? "bg-background font-semibold text-primary shadow-xs ring-1 ring-border" : "text-muted-foreground hover:bg-background/60",
            )}>
            {t}
          </button>
        ))}
        <span className="ml-auto shrink-0 pl-2 text-xs text-muted-foreground">
          {tab !== "Summary" && data ? `${rows.length} of ${data.rows.length} rows` : ""}
        </span>
      </div>
    </div>
  )
}

function Row({ n, row, cols, onGoto }: {
  n: number; row: SheetRow; cols: string[]; onGoto: (g: { tab: SheetTab; filters: Record<string, string> }) => void
}) {
  const source = row._source
  return (
    <tr className="group hover:bg-accent/30">
      <td className="border-r border-b bg-muted/60 px-1 text-center text-[11px] text-muted-foreground">
        {row._link ? (
          <a href={row._link} target="_blank" rel="noopener noreferrer" title={`${source ?? ""} · open this row in Google Sheets`}
            className="inline-flex items-center gap-0.5 hover:text-primary">
            {n}<Link2 className="size-3 opacity-0 group-hover:opacity-100" />
          </a>
        ) : row._goto ? (
          <button title={source} onClick={() => onGoto(row._goto!)} className="inline-flex items-center gap-0.5 hover:text-primary">
            {n}<Link2 className="size-3 opacity-0 group-hover:opacity-100" />
          </button>
        ) : (
          <span title={source}>{n}</span>
        )}
      </td>
      {cols.map((c) => {
        const v = row[c] as Cell
        return (
          <td key={c} title={c === cols[0] ? source : undefined}
            className={cn("border-r border-b px-2 py-1.5 align-top", isNum(v) && c !== "Bed" && c !== "IP No." ? "text-right tabular-nums" : "",
              ["Note", "What was said", "Notes", "Used for", "Other names", "Move"].includes(c) ? "min-w-48" : "whitespace-nowrap")}>
            <CellView col={c} value={v} />
          </td>
        )
      })}
    </tr>
  )
}

function SummaryGrid({ cards, onOpen }: { cards: SummaryCard[]; onOpen: (c: SummaryCard) => void }) {
  const tone = (t?: string) =>
    t === "bad" ? "border-red-200 bg-red-50/60" : t === "warn" ? "border-amber-200 bg-amber-50/60" : t === "good" ? "border-indigo-200 bg-indigo-50/60" : "bg-background"
  return (
    <div className="grid gap-3 p-4 sm:grid-cols-2">
      {cards.map((c) => (
        <button key={c.key} onClick={() => onOpen(c)}
          className={cn("group rounded-xl border p-4 text-left transition-shadow hover:shadow-sm", tone(c.tone))}>
          <p className="text-sm text-muted-foreground">{c.label}</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{c.value}</p>
          <p className="mt-1 text-xs text-muted-foreground">{c.hint}</p>
          <p className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-primary">
            See where this comes from: {c.goto.tab} <Link2 className="size-3" />
          </p>
        </button>
      ))}
    </div>
  )
}

function AddRow({ tab, items, onDone }: { tab: SheetTab; items: string[]; onDone: () => void }) {
  const [f, setF] = useState<Record<string, string>>(
    tab === "Supplies" ? { "What happened": "Used" } : { Unit: "piece", "Waste type": "infectious", "Days to deliver": "7" },
  )
  const [busy, setBusy] = useState(false)
  const set = (k: string) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }))

  const save = async () => {
    setBusy(true)
    try {
      const r = await sheet.add(tab, f)
      toast.success(r.sent ? "Added to the Google Sheet" : "Added on this device")
      onDone()
    } catch (e) {
      toast.error(String(e instanceof Error ? e.message : e).replace(/^{"detail":"|"}$/g, ""))
    } finally {
      setBusy(false)
    }
  }

  const field = (k: string, el: React.ReactNode) => (
    <div className="grid gap-1.5">
      <Label className="text-xs text-muted-foreground">{k}</Label>
      {el}
    </div>
  )

  return (
    <div className="space-y-3 border-b bg-background px-4 py-4">
      <p className="text-sm font-medium">New row in {tab}</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {tab === "Supplies" ? (
          <>
            {field("Ward", <Input value={f.Ward ?? ""} onChange={set("Ward")} placeholder="Maternity" />)}
            {field("Item", (
              <NativeSelect className="w-full" value={f.Item ?? ""} onChange={set("Item")}>
                <NativeSelectOption value="">Choose…</NativeSelectOption>
                {items.map((i) => <NativeSelectOption key={i} value={i}>{i}</NativeSelectOption>)}
              </NativeSelect>
            ))}
            {field("What happened", (
              <NativeSelect className="w-full" value={f["What happened"]} onChange={set("What happened")}>
                {["Used", "Received", "Counted", "Expired", "Wasted"].map((o) => <NativeSelectOption key={o} value={o}>{o}</NativeSelectOption>)}
              </NativeSelect>
            ))}
            {field("Qty", <Input inputMode="numeric" value={f.Qty ?? ""} onChange={set("Qty")} />)}
            {f["What happened"] === "Received" && field("Expiry date", <Input type="date" value={f["Expiry date"] ?? ""} onChange={set("Expiry date")} />)}
          </>
        ) : (
          <>
            {field("Item", <Input value={f.Item ?? ""} onChange={set("Item")} placeholder="Sterile gloves" />)}
            {field("Unit", <Input value={f.Unit ?? ""} onChange={set("Unit")} />)}
            {field("Price (KSh)", <Input inputMode="decimal" value={f["Price (KSh)"] ?? ""} onChange={set("Price (KSh)")} />)}
            {field("Days to deliver", <Input inputMode="numeric" value={f["Days to deliver"] ?? ""} onChange={set("Days to deliver")} />)}
            {field("Waste type", (
              <NativeSelect className="w-full" value={f["Waste type"]} onChange={set("Waste type")}>
                {["infectious", "sharps", "pharmaceutical", "general"].map((o) => <NativeSelectOption key={o} value={o}>{o}</NativeSelectOption>)}
              </NativeSelect>
            ))}
            {field("Other names", <Input value={f["Other names"] ?? ""} onChange={set("Other names")} placeholder="glavu, gloves" />)}
          </>
        )}
      </div>
      <div className="flex gap-2">
        <Button size="sm" onClick={save} disabled={busy}>Save row</Button>
        <Button size="sm" variant="ghost" onClick={onDone}>Cancel</Button>
      </div>
    </div>
  )
}
