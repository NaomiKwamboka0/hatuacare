// The "Ward sheet" screen: the same tabs as the Google Sheet, with plain explanations,
// filters and a link back to every row. Port of hatuacare/sheet_views.py.
import words from "./words.json"
import { capacity } from "./reports"
import { ITEM_COLS, PATIENT_COLS, SUPPLY_COLS, patientToSheet, supplyToSheet } from "./schema"
import { stockStatus, wasteSummary, type Item } from "./supplies"

type R = Record<string, unknown>
export const ORDER = words.order as string[]
const ABOUT = words.about as Record<string, { what: string; breakdown: { term: string; means: string }[]; can_add: boolean }>

function links(base: string, gids: Record<string, number>) {
  const root = base.split("#")[0].split("/edit")[0] + "/edit"
  return Object.fromEntries(ORDER.map((t) => [t, t in gids ? `${root}#gid=${gids[t]}` : root]))
}
const rowLink = (url: string, row: unknown) => (row && url.includes("#gid=") ? `${url}&range=A${row}` : "")

function stockRows(ledger: R[], cat: Item[], today: string) {
  return stockStatus(ledger, cat, today).map((s) => ({
    Ward: s.ward, Item: s.item, "In stock": s.on_hand, "Used per day": s.daily_use, "Days left": s.days_of_cover ?? "",
    "What to do": s.action.startsWith("Stock-out") ? "Out: request today" : s.action.startsWith("Order") ? `Order ${s.suggested_order}`
      : s.action.startsWith("Overstocked") ? "Too much: don't order" : "OK",
    Move: s.transfer || "", _source: `Worked out from ${s.item} rows in Supplies for ${s.ward}`,
    _goto: { tab: "Supplies", filters: { Ward: s.ward, Item: s.item } },
  }))
}

function summary(notes: R[], ledger: R[], cat: Item[], now: string) {
  const today = now.slice(0, 10)
  const stock = stockRows(ledger, cat, today)
  const raw = stockStatus(ledger, cat, today)
  const cap = capacity(notes, now)
  const w = wasteSummary(ledger, cat)
  const n = (p: (t: string) => boolean) => stock.filter((s) => p(String(s["What to do"]))).length
  const tied = raw.reduce((t, s) => t + s.excess_value_ksh, 0)
  const exp = raw.reduce((t, s) => t + s.expiry_risk_ksh, 0)
  const kg = Math.round(Object.values(w.waste_kg).reduce((a, b) => a + Number(b), 0) * 10) / 10
  const ksh = (x: number) => `KSh ${x.toLocaleString("en-KE")}`
  return [
    { key: "waiting", label: "Patients ready to go home but still in a bed", value: cap.beds_blocked_now,
      hint: "Each one is a bed another patient could use today.", tone: cap.beds_blocked_now ? "bad" : "",
      goto: { tab: "Patients", filters: { "What happened": "Ready to go home" } } },
    { key: "out", label: "Items out of stock", value: n((t) => t.startsWith("Out")), hint: "Ask stores today.",
      tone: n((t) => t.startsWith("Out")) ? "bad" : "", goto: { tab: "Stock", filters: { "What to do": "Out: request today" } } },
    { key: "order", label: "Items to order", value: n((t) => t.startsWith("Order")), hint: "Order before they run out.",
      tone: n((t) => t.startsWith("Order")) ? "warn" : "", goto: { tab: "Stock", filters: { "What to do": "Order*" } } },
    { key: "tied", label: "Money on shelves we don't need", value: ksh(tied), hint: "More than 60 days of stock. Move it or don't buy more.",
      tone: tied ? "good" : "", goto: { tab: "Stock", filters: { "What to do": "Too much: don't order" } } },
    { key: "expiring", label: "May expire before it's used", value: ksh(exp), hint: "Use these first, or send them to a busier ward.",
      tone: exp ? "bad" : "", goto: { tab: "Supplies", filters: { "What happened": "Received" } } },
    { key: "lost", label: "Money lost to expiry and breakage", value: ksh(w.lost_ksh), hint: "Money that bought nothing.",
      tone: w.lost_ksh ? "bad" : "", goto: { tab: "Supplies", filters: { "What happened": "Expired|Wasted" } } },
    { key: "kg", label: "Waste from supplies", value: `${kg} kg`, hint: `Avoidable: ${w.avoidable_kg} kg`, goto: { tab: "Supplies", filters: {} } },
    { key: "co2", label: "Carbon from burning it", value: `${w.kg_co2e} kg CO2e`,
      hint: `Avoidable: ${w.avoidable_kg_co2e} kg. Factor from Rizan et al. 2021 (see Sources).`, goto: { tab: "Sources", filters: {} } },
  ]
}

export function view(tab: string, d: { notes: R[]; ledger: R[]; cat: Item[]; now: string; sheetUrl: string; gids: Record<string, number> }) {
  const L = links(d.sheetUrl, d.gids)
  const a = ABOUT[tab]
  const base = { tab, what: a.what, breakdown: a.breakdown, sheet_link: L[tab], can_add: a.can_add,
    filters: (words.filters as Record<string, string[]>)[tab] || [], connected: Object.keys(d.gids).length > 0 }
  if (tab === "Summary") return { ...base, cards: summary(d.notes, d.ledger, d.cat, d.now), columns: [], rows: [] }
  if (tab === "Stock") return { ...base, columns: ["Ward", "Item", "In stock", "Used per day", "Days left", "What to do", "Move"],
    rows: stockRows(d.ledger, d.cat, d.now.slice(0, 10)) }
  if (tab === "Sources") return { ...base, columns: ["Source", "Used for", "Notes", "Link"], rows: words.sources }
  if (tab === "Items") return { ...base, columns: ITEM_COLS, rows: d.cat.map((c) => ({
    Item: c.item, Unit: c.unit, "Price (KSh)": c.unit_cost_ksh, "Days to deliver": c.lead_time_days,
    "Weight per unit (kg)": c.unit_weight_kg, "Waste type": c.waste_stream, "Other names": c.aliases.slice(0, -1).join(", "),
    _source: "Set by the ward in-charge" })) }
  const isP = tab === "Patients"
  const src = isP ? d.notes : d.ledger
  const rows = src.map((r) => {
    const f = isP ? patientToSheet(r) : supplyToSheet(r)
    return { ...f, Time: String(f.Time ?? ""), _link: rowLink(L[tab], r._row), _row: r._row,
      _source: isP ? `Spoken by a ${r.approved_by_role || "nurse"} and approved at ${f.Time}` : `Said: “${r.transcript || "typed in the app"}”` }
  }).sort((x, y) => String(y.Time).localeCompare(String(x.Time)))
  return { ...base, columns: isP ? PATIENT_COLS : SUPPLY_COLS, rows }
}
