// Supplies by voice + stock maths. Port of hatuacare/supplies.py (keep the two in step).
import defaults from "./items.json"

export const KG_CO2E_PER_KG = 1.074 // Rizan et al. 2021, high-temperature incineration
const BURNED = new Set(["infectious", "sharps", "pharmaceutical"])

export interface Item {
  item_id: string; item: string; unit: string; aliases: string[]
  lead_time_days: number; safety_days: number; max_days: number
  unit_cost_ksh: number; unit_weight_kg: number; waste_stream: string
}

export interface StockEvent {
  recorded_at: string; ward: string; item_id: string; item: string; event: string
  qty: number; unit: string; batch_expiry: string; transcript: string
}

const SW: Record<string, number> = {
  moja: 1, mbili: 2, tatu: 3, nne: 4, tano: 5, sita: 6, saba: 7, nane: 8, tisa: 9, kumi: 10,
  ishirini: 20, thelathini: 30, arobaini: 40, hamsini: 50, mia: 100,
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  twenty: 20, fifty: 50, hundred: 100, "a box of": 100, "a dozen": 12,
}

const CUES: [string, RegExp][] = [
  ["expire", /\b(?:expired|expiring today|zime?expire|zimepita tarehe|imepita tarehe|past expiry)\b/],
  ["waste", /\b(?:wasted|dropped|broken|broke|contaminated|discarded|thrown away|opened and not used|imeharibika|zimeharibika|imeanguka|zimeanguka|imevunjika|tumetupa)\b/],
  ["receive", /\b(?:received|receive|delivered|got from stores|from stores|supplied|tumepokea|nimepokea|imefika|zimefika|zimeletwa)\b/],
  ["count", /\b(?:left|remaining|remain|in stock|stock is|stock ni|we have|balance|zimebaki|imebaki|tuna)\b/],
  ["use", /\b(?:used|use|using|gave|given|administered|tumetumia|nimetumia|imetumika|zimetumika)\b/],
]
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"]
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
const pad = (n: number) => String(n).padStart(2, "0")

export function loadCatalogue(rows?: Record<string, unknown>[] | null): Item[] {
  const src = rows && rows.length ? rows : (defaults as Record<string, unknown>[])
  return src.filter((r) => r.item_id || r.item).map((r) => {
    const lead = Number(r.lead_time_days || 7)
    const name = String(r.item)
    return {
      item_id: String(r.item_id || name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "")),
      item: name, unit: String(r.unit || "piece"),
      aliases: [...String(r.aliases || "").split(/[|,]/).map((a) => a.trim().toLowerCase()).filter(Boolean), name.toLowerCase()],
      lead_time_days: lead, safety_days: Number(r.safety_days || lead), max_days: Number(r.max_days || 60),
      unit_cost_ksh: Number(r.unit_cost_ksh || 0), unit_weight_kg: Number(r.unit_weight_kg || 0),
      waste_stream: String(r.waste_stream || "general"),
    }
  })
}

function qtyNear(clause: string, span: [number, number]): number | null {
  let best: number | null = null, dist = 1e9
  for (const m of clause.matchAll(/\b\d+(?:[.,]\d+)?\b/g)) {
    const s = m.index!, e = s + m[0].length
    if (/^\s*(?:mg|mcg|g|ml|iu|units?|%|cm|kg)\b/.test(clause.slice(e))) continue // a dose or size
    if (/^(?:19|20)\d\d$/.test(m[0]) || /\d+[/-]\d+/.test(clause.slice(Math.max(0, s - 3), e + 3))) continue
    const d = Math.min(Math.abs(s - span[1]), Math.abs(span[0] - e))
    if (d < dist) { best = parseFloat(m[0].replace(",", ".")); dist = d }
  }
  if (best === null) {
    for (const [w, n] of Object.entries(SW)) {
      const m = clause.match(new RegExp(`\\b${w}\\b`))
      if (m) {
        const d = Math.min(Math.abs(m.index! - span[1]), Math.abs(span[0] - (m.index! + m[0].length)))
        if (d < dist) { best = n; dist = d }
      }
    }
  }
  return best
}

function expiry(clause: string): string {
  let m = clause.match(/(?:expir\w*|exp|tarehe ya mwisho)\D{0,12}(\d{4})[-/](\d{1,2})(?:[-/](\d{1,2}))?/)
  if (m) return `${m[1]}-${pad(+m[2])}-${pad(+(m[3] || 1))}`
  m = clause.match(/(?:expir\w*|exp)\D{0,12}(\d{1,2})[-/](\d{4})/)
  if (m) return `${m[2]}-${pad(+m[1])}-01`
  m = clause.match(/(?:expir\w*|exp)\w*\s+(?:in\s+)?([a-z]{3})[a-z]*\s+(\d{4})/)
  if (m && MONTHS.includes(m[1])) return `${m[2]}-${pad(MONTHS.indexOf(m[1]) + 1)}-01`
  return ""
}

export function extractSupplies(transcript: string, cat: Item[], ward = "", now = ""): StockEvent[] {
  const text = transcript.toLowerCase().split(/\s+/).filter(Boolean).join(" ")
  const clauses = text.split(/[.;\n]|,(?!\d)|\band\b|\bna\b(?= )/)
  const aliases = cat.flatMap((it) => it.aliases.map((a) => [a, it] as const)).sort((a, b) => b[0].length - a[0].length)
  const out: StockEvent[] = []
  let last = "use"
  for (let clause of clauses) {
    clause = (clause || "").trim()
    if (!clause) continue
    const ev = CUES.find(([, re]) => re.test(clause))?.[0]
    if (ev) last = ev
    let hit: [Item, [number, number]] | null = null
    for (const [a, it] of aliases) {
      const m = clause.match(new RegExp(`\\b${esc(a)}\\b`))
      if (m) { hit = [it, [m.index!, m.index! + m[0].length]]; break }
    }
    if (!hit) continue
    const q = qtyNear(clause, hit[1])
    if (q === null) continue
    out.push({ recorded_at: now, ward, item_id: hit[0].item_id, item: hit[0].item, event: ev || last, qty: q,
               unit: hit[0].unit, batch_expiry: expiry(clause), transcript: transcript.trim() })
  }
  return out
}

// ---------------------------------------------------------------- analytics

const dayOf = (s: string) => String(s).slice(0, 10)
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000)

export function withIds(ledger: Record<string, unknown>[], cat: Item[]) {
  const byName = new Map(cat.map((c) => [c.item.toLowerCase(), c.item_id]))
  return ledger.map((r) => (r.item_id ? r : { ...r, item_id: byName.get(String(r.item || "").trim().toLowerCase()) || "" }))
}

export interface StockRow {
  ward: string; item_id: string; item: string; unit: string; on_hand: number; daily_use: number
  days_of_cover: number | null; action: string; suggested_order: number; excess_units: number
  excess_value_ksh: number; expiry_risk_units: number; expiry_risk_ksh: number; transfer?: string
}

export function stockStatus(ledgerIn: Record<string, unknown>[], cat: Item[], today: string, windowDays = 14): StockRow[] {
  const ledger = withIds(ledgerIn, cat)
  const byId = new Map(cat.map((c) => [c.item_id, c]))
  const groups = new Map<string, Record<string, unknown>[]>()
  for (const r of ledger) {
    if (!byId.has(String(r.item_id))) continue
    const k = `${r.ward || "Unassigned"}\u0000${r.item_id}`
    if (!groups.has(k)) groups.set(k, [])
    groups.get(k)!.push(r)
  }
  const out: StockRow[] = []
  for (const k of [...groups.keys()].sort()) {
    const [ward, iid] = k.split("\u0000")
    const it = byId.get(iid)!
    const rows = groups.get(k)!.sort((a, b) => String(a.recorded_at).localeCompare(String(b.recorded_at)))
    let onHand = 0
    for (const r of rows) {
      const q = Number(r.qty || 0)
      if (r.event === "count") onHand = q
      else if (r.event === "receive") onHand += q
      else if (r.event === "use" || r.event === "expire" || r.event === "waste") onHand -= q
    }
    onHand = Math.max(0, onHand)
    const since = new Date(Date.parse(today) - windowDays * 86_400_000).toISOString().slice(0, 10)
    const used = rows.filter((r) => r.event === "use" && dayOf(String(r.recorded_at)) > since).reduce((t, r) => t + Number(r.qty || 0), 0)
    const first = rows.map((r) => dayOf(String(r.recorded_at))).sort()[0]
    const days = Math.max(1, Math.min(windowDays, daysBetween(first, today) + 1))
    const daily = used / days
    const cover = daily === 0 ? Infinity : onHand / daily
    const target = daily * (it.lead_time_days + it.safety_days + 14)
    const order = daily ? Math.max(0, Math.ceil(target - onHand)) : 0
    const excess = daily ? Math.max(0, onHand - daily * it.max_days) : 0
    let action = "OK"
    if (onHand <= 0) action = "Stock-out: request now"
    else if (cover < it.lead_time_days + it.safety_days) action = `Order ${order} ${it.unit}s`
    else if (daily && cover > it.max_days) action = "Overstocked: do not order"
    let atRisk = 0
    for (const r of rows) {
      if (r.event === "receive" && r.batch_expiry) {
        const left = daysBetween(today, String(r.batch_expiry).slice(0, 10))
        if (left <= 90) atRisk += Math.max(0, Math.min(Number(r.qty || 0), onHand) - daily * Math.max(left, 0))
      }
    }
    out.push({
      ward, item_id: iid, item: it.item, unit: it.unit, on_hand: Math.round(onHand * 10) / 10,
      daily_use: Math.round(daily * 10) / 10, days_of_cover: cover === Infinity ? null : Math.round(cover * 10) / 10,
      action, suggested_order: action.startsWith("Order") || action.startsWith("Stock-out") ? order : 0,
      excess_units: Math.round(excess), excess_value_ksh: Math.round(excess * it.unit_cost_ksh),
      expiry_risk_units: Math.round(atRisk), expiry_risk_ksh: Math.round(atRisk * it.unit_cost_ksh),
    })
  }
  for (const s of out) {
    if (!(s.action.startsWith("Order") || s.action.startsWith("Stock-out"))) continue
    for (const x of out) {
      if (x.item_id === s.item_id && x.ward !== s.ward && x.excess_units > 0) {
        const n = Math.min(x.excess_units, s.suggested_order || x.excess_units)
        s.transfer = `Take ${n} from ${x.ward} instead of buying`
        x.transfer = `Send ${n} to ${s.ward}`
      }
    }
  }
  return out
}

export function wasteSummary(ledgerIn: Record<string, unknown>[], cat: Item[], sinceDay = "") {
  const ledger = withIds(ledgerIn, cat)
  const byId = new Map(cat.map((c) => [c.item_id, c]))
  let lost = 0, avoidable = 0
  const units: Record<string, number> = {}
  const kg: Record<string, number> = { infectious: 0, sharps: 0, pharmaceutical: 0, general: 0 }
  for (const r of ledger) {
    const it = byId.get(String(r.item_id))
    if (!it || (sinceDay && dayOf(String(r.recorded_at)) < sinceDay)) continue
    const q = Number(r.qty || 0)
    if (["use", "expire", "waste"].includes(String(r.event))) kg[it.waste_stream] = (kg[it.waste_stream] || 0) + q * it.unit_weight_kg
    if (r.event === "expire" || r.event === "waste") {
      lost += q * it.unit_cost_ksh; units[it.item] = (units[it.item] || 0) + q; avoidable += q * it.unit_weight_kg
    }
  }
  const burned = Object.entries(kg).filter(([k]) => BURNED.has(k)).reduce((t, [, v]) => t + v, 0)
  const r2 = (x: number) => Math.round(x * 100) / 100
  return {
    lost_ksh: Math.round(lost), lost_units: units, waste_kg: Object.fromEntries(Object.entries(kg).map(([k, v]) => [k, r2(v)])),
    kg_co2e: r2(burned * KG_CO2E_PER_KG), avoidable_kg: r2(avoidable), avoidable_kg_co2e: r2(avoidable * KG_CO2E_PER_KG),
    factor_note: `${KG_CO2E_PER_KG} kg CO2e per kg incinerated (Rizan et al. 2021, high-temperature incineration)`,
  }
}
