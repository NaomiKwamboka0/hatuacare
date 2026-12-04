import { useCallback, useEffect, useMemo, useState } from "react"
import { toast } from "sonner"
import {
  ArrowDown, ArrowLeftRight, ArrowUp, ChevronDown, CircleAlert, ExternalLink, Filter, Info, Link2, Plus, Search,
  ShoppingCart, TriangleAlert, X,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { cn } from "@/lib/utils"
import { sheet, type Cell, type SheetRow, type SheetTab, type SheetView, type SummaryCard } from "@/lib/api"

const TABS: SheetTab[] = ["Summary", "Stock", "Patients", "Supplies", "Items", "Sources"]
/** Rows that need someone to act. Used by the "Needs action" switch on Stock. */
const NEEDS = "Out*|Order*|Too much*"

/** "Order*" = starts with, "Expired|Wasted" = any of, else exact. */
function matches(value: Cell, rule: string) {
  const v = String(value ?? "")
  return rule.split("|").some((r) => (r.endsWith("*") ? v.startsWith(r.slice(0, -1)) : v === r))
}

const text = (v: Cell) => String(v ?? "").trim()
const isNum = (v: Cell) => typeof v === "number" || (v !== "" && v != null && !isNaN(Number(v)))
const num = (v: Cell) => (typeof v === "number" ? v.toLocaleString("en-KE") : text(v))

function urgency(v: Cell) {
  const s = text(v)
  return s.startsWith("Out") ? 0 : s.startsWith("Order") ? 1 : s.startsWith("Too much") ? 2 : 3
}

/** "2026-12-02 13:37" becomes "Today 13:37", "Yesterday 13:37" or "2 Dec 13:37". */
function when(v: Cell) {
  const m = text(v).match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}:\d{2})/)
  if (!m) return text(v)
  const d = new Date(+m[1], +m[2] - 1, +m[3])
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const diff = Math.round((today.getTime() - d.getTime()) / 86_400_000)
  const day = diff === 0 ? "Today" : diff === 1 ? "Yesterday" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short" })
  return `${day} ${m[4]}`
}

const Quiet = ({ children }: { children: React.ReactNode }) => (
  <p className="text-xs text-muted-foreground">{children}</p>
)

/** One chip. Colour lives in the small icon only, the words carry the meaning. */
function Chip({ icon: Icon, tone, children }: { icon: typeof CircleAlert; tone: string; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border bg-background px-2.5 py-1 text-xs font-medium">
      <Icon className={cn("size-3.5 shrink-0", tone)} aria-hidden />
      {children}
    </span>
  )
}

function TodoChip({ what, move }: { what: string; move: string }) {
  const out = what.startsWith("Out")
  const label = out ? what.replace(/^Out:?\s*/i, "").replace(/^./, (c) => c.toUpperCase()) : what
  const [Icon, tone] = out ? [CircleAlert, "text-red-600"] : what.startsWith("Order") ? [ShoppingCart, "text-amber-700"] : [ArrowLeftRight, "text-indigo-600"]
  return (
    <div className="grid gap-1">
      <div><Chip icon={Icon} tone={tone}>{label}</Chip></div>
      {move && <Quiet>{move}</Quiet>}
    </div>
  )
}

/** A column as the reader sees it. One column can show several sheet columns. */
type Col = {
  label: string
  sort?: string
  right?: boolean
  wide?: boolean
  card?: "title" | "todo"
  cell: (r: SheetRow) => React.ReactNode
  hideInCard?: (r: SheetRow) => boolean
}

const g = (r: SheetRow, k: string) => r[k] as Cell

function columnsFor(tab: SheetTab, raw: string[]): Col[] {
  if (tab === "Stock") {
    return [
      {
        label: "Item", sort: "Item", card: "title",
        cell: (r) => (<><p className="font-medium">{text(g(r, "Item"))}</p><Quiet>{text(g(r, "Ward"))}</Quiet></>),
      },
      {
        label: "In stock", sort: "In stock", right: true,
        cell: (r) => (<><p className="tabular-nums">{num(g(r, "In stock"))}</p>
          {text(g(r, "Used per day")) && <Quiet>{num(g(r, "Used per day"))} a day</Quiet>}</>),
      },
      { label: "Days left", sort: "Days left", right: true, cell: (r) => <span className="tabular-nums">{num(g(r, "Days left"))}</span> },
      {
        label: "To do", sort: "What to do", card: "todo",
        hideInCard: (r) => text(g(r, "What to do")) === "OK" || !text(g(r, "What to do")),
        cell: (r) => text(g(r, "What to do")) === "OK" || !text(g(r, "What to do"))
          ? <span className="sr-only">OK</span>
          : <TodoChip what={text(g(r, "What to do"))} move={text(g(r, "Move"))} />,
      },
    ]
  }
  if (tab === "Supplies") {
    return [
      {
        label: "Item", sort: "Item", card: "title",
        cell: (r) => (<><p className="font-medium">{text(g(r, "Item"))}</p>
          <Quiet>{[text(g(r, "Ward")), text(g(r, "What was said")) && `“${text(g(r, "What was said"))}”`].filter(Boolean).join(" · ")}</Quiet></>),
      },
      {
        label: "Quantity", sort: "Qty", right: true,
        cell: (r) => {
          const what = text(g(r, "What happened")), exp = text(g(r, "Expiry date"))
          return (<><p className="font-medium tabular-nums">{num(g(r, "Qty"))}</p>
            {what && what !== "Used" && <p className="text-xs font-medium">{what.toLowerCase()}</p>}
            {exp && <Quiet>expires {exp}</Quiet>}</>)
        },
      },
      { label: "When", sort: "Time", cell: (r) => <span title={text(g(r, "Time"))} className="whitespace-nowrap">{when(g(r, "Time"))}</span> },
    ]
  }
  if (tab === "Patients") {
    const vitals = (r: SheetRow) => [["BP", "BP"], ["Pulse", "Pulse"], ["Temp", "Temp °C"], ["SpO2", "SpO2 %"], ["", "Other readings"]]
      .map(([l, k]) => [l, text(g(r, k))] as const).filter(([, v]) => v)
    return [
      {
        label: "Patient", sort: "Bed", card: "title",
        cell: (r) => (<><p className="font-medium">{text(g(r, "Bed")) ? `Bed ${text(g(r, "Bed"))}` : "No bed given"}</p>
          <Quiet>{[text(g(r, "IP No.")) && `IP ${text(g(r, "IP No."))}`, text(g(r, "Ward"))].filter(Boolean).join(" · ")}</Quiet></>),
      },
      {
        label: "What happened", sort: "What happened",
        cell: (r) => (<><p>{text(g(r, "What happened"))}</p>
          {text(g(r, "Medicine given")) && <Quiet>Medicine: {text(g(r, "Medicine given"))}</Quiet>}
          {text(g(r, "Note")) && <Quiet>{text(g(r, "Note"))}</Quiet>}</>),
        wide: true,
      },
      {
        label: "Vitals",
        hideInCard: (r) => vitals(r).length === 0,
        cell: (r) => (
          <p className="flex flex-wrap gap-x-3 gap-y-0.5">
            {vitals(r).map(([l, v]) => (
              <span key={l + v} className="whitespace-nowrap">{l && <span className="text-muted-foreground">{l} </span>}<span className="tabular-nums">{v}</span></span>
            ))}
          </p>
        ),
      },
      {
        label: "When", sort: "Time",
        cell: (r) => (<><p className="whitespace-nowrap" title={text(g(r, "Time"))}>{when(g(r, "Time"))}</p>
          {text(g(r, "Approved by")) && <Quiet>Approved by {text(g(r, "Approved by"))}</Quiet>}</>),
      },
      {
        label: "Warning", sort: "Warning", card: "todo",
        hideInCard: (r) => !text(g(r, "Warning")),
        cell: (r) => text(g(r, "Warning")) ? <Chip icon={TriangleAlert} tone="text-red-600">{text(g(r, "Warning"))}</Chip> : <span className="sr-only">No warning</span>,
      },
    ]
  }
  // Items, Sources and anything new: show the sheet's own columns, without the spreadsheet furniture.
  return raw.map((c, i) => ({
    label: c, sort: c, card: i === 0 ? ("title" as const) : undefined,
    right: undefined,
    wide: ["Note", "What was said", "Notes", "Used for", "Other names", "Move"].includes(c),
    cell: (r: SheetRow) => <CellView col={c} value={g(r, c)} />,
  }))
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
  return <>{typeof v === "number" ? v.toLocaleString("en-KE") : String(v)}</>
}

/** The one small control on a row: open it in Google Sheets, or jump to where a number comes from. */
function RowAction({ row, label, onGoto }: { row: SheetRow; label: string; onGoto: (g: { tab: SheetTab; filters: Record<string, string> }) => void }) {
  const cls = "inline-flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
  const source = row._source
  if (row._link) {
    return (
      <a href={row._link} target="_blank" rel="noopener noreferrer" className={cls}
        title={`${source ?? ""} · open this row in Google Sheets`.replace(/^ · /, "")} aria-label={`Open ${label} in Google Sheets`}>
        <ExternalLink className="size-4" />
      </a>
    )
  }
  if (row._goto) {
    return (
      <button className={cls} title={source} aria-label={`See where ${label} comes from`} onClick={() => onGoto(row._goto!)}>
        <Link2 className="size-4" />
      </button>
    )
  }
  return null
}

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

  const cols = useMemo(() => columnsFor(tab, data?.columns ?? []), [tab, data])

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
    } else if (tab === "Stock") {
      // the question people open this with: what needs me today? Worst first.
      r = [...r].sort((a, b) => urgency(a["What to do"] as Cell) - urgency(b["What to do"] as Cell)
        || Number(a["Days left"] ?? 0) - Number(b["Days left"] ?? 0))
    } else if (tab === "Patients") {
      r = [...r].sort((a, b) => Number(!text(a.Warning as Cell)) - Number(!text(b.Warning as Cell)))
    }
    return r
  }, [data, filters, q, sort, tab])

  const needsOn = filters["What to do"] === NEEDS
  const toolbarFilters = (data?.filters ?? []).filter((c) => !(tab === "Stock" && c === "What to do") && !(tab === "Supplies" && c === "Item"))

  const activeFilters = Object.entries(filters).filter(([, v]) => v && !(tab === "Stock" && v === NEEDS))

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
          {toolbarFilters.map((c) => (
            <NativeSelect key={c} size="sm" className="bg-background" aria-label={`Filter by ${c}`}
              value={options[c]?.includes(filters[c] ?? "") || !filters[c] ? (filters[c] ?? "") : ""}
              onChange={(e) => setFilters((f) => ({ ...f, [c]: e.target.value }))}>
              <NativeSelectOption value="">{c}: all</NativeSelectOption>
              {options[c]?.map((o) => <NativeSelectOption key={o} value={o}>{o}</NativeSelectOption>)}
            </NativeSelect>
          ))}
          {tab === "Stock" && (
            <Button size="sm" variant={needsOn ? "default" : "outline"} aria-pressed={needsOn}
              onClick={() => setFilters((f) => ({ ...f, "What to do": needsOn ? "" : NEEDS }))}>
              Needs action only
            </Button>
          )}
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
          <div className="@container">
            {rows.length === 0 ? (
              <div className="p-8 text-center text-sm text-muted-foreground">
                {data.rows.length === 0 ? (
                  <p>Nothing in {tab} yet. Rows appear here when notes are approved or added in the Google Sheet.</p>
                ) : (
                  <>
                    <p>No rows match{q.trim() ? ` "${q.trim()}"` : ""}{activeFilters.length || needsOn ? " with these filters" : ""}.</p>
                    <Button className="mt-3" size="sm" variant="outline" onClick={() => { setQ(""); setFilters({}) }}>Clear search and filters</Button>
                  </>
                )}
              </div>
            ) : (
              <>
                <div className={cn("relative hidden max-h-[60vh] overflow-auto", tab === "Items" ? "@4xl:block" : "@2xl:block")}>
                  <table className="w-full border-collapse text-sm" aria-label={`${tab} in the ward sheet`}>
                    <thead className="sticky top-0 z-10 bg-muted text-left">
                      <tr>
                        {cols.map((c) => {
                          const on = c.sort && sort?.col === c.sort
                          return (
                            <th key={c.label} scope="col" aria-sort={on ? (sort!.dir === 1 ? "ascending" : "descending") : undefined}
                              className={cn("border-b px-3 py-2.5 text-xs font-medium whitespace-nowrap text-muted-foreground", c.right && "text-right")}>
                              {c.sort ? (
                                <button className={cn("inline-flex items-center gap-1 hover:text-foreground", c.right && "flex-row-reverse")}
                                  onClick={() => setSort((s) => (s && s.col === c.sort ? (s.dir === 1 ? { col: c.sort!, dir: -1 } : null) : { col: c.sort!, dir: 1 }))}>
                                  {c.label}
                                  {on && (sort!.dir === 1 ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}
                                </button>
                              ) : c.label}
                            </th>
                          )
                        })}
                        <th scope="col" className="w-10 border-b"><span className="sr-only">Open row</span></th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r, i) => {
                        const label = text(r[data.columns[0]] as Cell) || `row ${i + 1}`
                        return (
                          <tr key={i} className="hover:bg-accent/30">
                            {cols.map((c) => (
                              <td key={c.label} className={cn("border-b px-3 py-2.5 align-top", c.right && "text-right", c.wide && "min-w-48")}>
                                {c.cell(r)}
                              </td>
                            ))}
                            <td className="border-b px-1 py-1.5 align-top text-right"><RowAction row={r} label={label} onGoto={(x) => go(x.tab, x.filters)} /></td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>

                <ul className={cn("divide-y", tab === "Items" ? "@4xl:hidden" : "@2xl:hidden")}>
                  {rows.map((r, i) => {
                    const label = text(r[data.columns[0]] as Cell) || `row ${i + 1}`
                    const title = cols.find((c) => c.card === "title") ?? cols[0]
                    const todo = cols.filter((c) => c.card === "todo" && !c.hideInCard?.(r))
                    const rest = cols.filter((c) => c !== title && c.card !== "todo" && !c.hideInCard?.(r))
                    return (
                      <li key={i} className="grid gap-2 px-4 py-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">{title.cell(r)}</div>
                          <RowAction row={r} label={label} onGoto={(x) => go(x.tab, x.filters)} />
                        </div>
                        {todo.map((c) => <div key={c.label}>{c.cell(r)}</div>)}
                        <dl className="grid gap-1 text-sm">
                          {rest.map((c) => (
                            <div key={c.label} className="grid grid-cols-[6.5rem_1fr] gap-2">
                              <dt className="text-xs text-muted-foreground">{c.label}</dt>
                              <dd className="min-w-0">{c.cell(r)}</dd>
                            </div>
                          ))}
                        </dl>
                      </li>
                    )
                  })}
                </ul>
              </>
            )}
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
