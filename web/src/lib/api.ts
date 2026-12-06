import { extractOnPhone, isNetworkError, keepForLater, sendWaiting } from "./offline"

export type Row = Record<string, string | number | boolean | null | unknown[]>

export interface Status {
  openjarvis_url: string
  speech: { available: boolean; reason?: string }
  sheet_connected: boolean
  sheet_url: string
  facility: string
  county?: string
  wards?: { name: string; beds: number }[]
  workspace?: boolean
}

export interface SbarCard {
  bed: string
  ward: string
  situation: string
  background: string
  assessment: string
  recommendation: string
  last_check: string
  name?: string
  patient_id?: string
  ip?: string
}

export interface WardReturn {
  admissions: number
  discharges: number
  transfers_out: number
  deaths: number
  occupied_beds: number
  patients_flagged: number
  occupancy_pct?: number
}

async function json<T>(r: Response): Promise<T> {
  if (r.status === 401) {  // the 12-hour shift session ended: back to sign-in
    window.location.reload()
    throw new Error("Please sign in")
  }
  if (!r.ok) throw new Error(await r.text())
  return r.json() as Promise<T>
}

export const api = {
  status: () => fetch("/api/status").then((r) => json<Status>(r)),
  transcribe: (audio: Blob, language: string) => {
    const fd = new FormData()
    fd.append("file", audio, "note.webm")
    fd.append("language", language)
    return fetch("/api/transcribe", { method: "POST", body: fd }).then((r) =>
      json<{ text: string; language?: string }>(r),
    )
  },
  // With no internet, the note is read on the phone with the same rules.
  extract: (transcript: string, ward: string) =>
    fetch("/api/extract", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ transcript, ward }),
    }).then((r) => json<Row>(r)).catch((e) => {
      if (isNetworkError(e)) return extractOnPhone(transcript, ward) as Row
      throw e
    }),
  // With no internet, the approved note waits in the phone's outbox and is sent when the network is back.
  approve: (row: Row) =>
    fetch("/api/approve", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ row }),
    }).then((r) => json<{ saved_on_device: boolean; sent?: number; queued?: number; rows?: { Patients?: number; Supplies?: number } }>(r))
      .then((res) => { void sendWaiting(); return res })
      .catch((e) => {
        if (!isNetworkError(e)) throw e
        return { saved_on_device: true, sent: 0, queued: keepForLater(row) }
      }),
  sync: () => fetch("/api/sync", { method: "POST" }).then((r) => json<{ ok?: boolean; at?: string; patients?: number; supplies?: number }>(r)),
  handover: () => fetch("/api/handover").then((r) => json<SbarCard[]>(r)),
  dbr: (day: string, beds: number) =>
    fetch(`/api/dbr?${new URLSearchParams({ day, beds_total: String(beds || 0) })}`).then((r) =>
      json<{ date: string; wards: Record<string, WardReturn> }>(r),
    ),
}

export interface StockRow {
  ward: string
  item_id: string
  item: string
  unit: string
  on_hand: number
  daily_use: number
  days_of_cover: number | null
  action: string
  suggested_order: number
  excess_units: number
  excess_value_ksh: number
  expiry_risk_units: number
  expiry_risk_ksh: number
  transfer?: string
}

export interface Waste {
  lost_ksh: number
  lost_units: Record<string, number>
  waste_kg: Record<string, number>
  kg_co2e: number
  avoidable_kg: number
  avoidable_kg_co2e: number
  factor_note: string
}

export interface Capacity {
  avg_length_of_stay_days: number | null
  discharges_measured: number
  avg_discharge_delay_hours: number | null
  beds_blocked_now: number
  bed_hours_lost_now: number
  waiting: { ward: string; bed: string; waiting_hours: number }[]
}

export interface SupplyEvent {
  item_id: string
  item: string
  event: string
  qty: number | string
  unit: string
  batch_expiry: string
  ward: string
}

export const ops = {
  stock: () => fetch("/api/stock").then((r) => json<StockRow[]>(r)),
  waste: (days = 30) => fetch(`/api/waste?days=${days}`).then((r) => json<Waste>(r)),
  capacity: () => fetch("/api/capacity").then((r) => json<Capacity>(r)),
}

export type SheetTab = "Summary" | "Stock" | "Patients" | "Supplies" | "Items" | "Sources"
export type Cell = string | number | null | undefined
export type SheetRow = Record<string, Cell | { tab: SheetTab; filters: Record<string, string> }> & {
  _link?: string
  _source?: string
  _goto?: { tab: SheetTab; filters: Record<string, string> }
}
export interface SummaryCard {
  key: string
  label: string
  value: string | number
  hint: string
  tone?: "bad" | "warn" | "good" | ""
  goto: { tab: SheetTab; filters: Record<string, string> }
}
export interface SheetView {
  tab: SheetTab
  what: string
  breakdown: { term: string; means: string }[]
  sheet_link: string
  can_add: boolean
  filters: string[]
  connected: boolean
  columns: string[]
  rows: SheetRow[]
  cards?: SummaryCard[]
}

export const sheet = {
  view: (tab: SheetTab) => fetch(`/api/sheet/${tab}`).then((r) => json<SheetView>(r)),
  add: (tab: SheetTab, row: Record<string, string>) =>
    fetch(`/api/sheet/${tab}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(row),
    }).then((r) => json<{ sent?: number; queued?: number }>(r)),
}

export interface Alert {
  id: string
  level: "urgent" | "action" | "info"
  kind: string
  title: string
  who: string
  do: string[]
  why: string
  goto: { tab: SheetTab; filters: Record<string, string> }
}

export const alertsApi = {
  list: () => fetch("/api/alerts").then((r) =>
    json<{ alerts: Alert[]; counts: Record<string, number>; team: { notified: number; pending?: number } }>(r)),
  done: (id: string) =>
    fetch(`/api/alerts/${id}/done`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }),
}

export interface AdvisorQuestions { type: "questions"; intro?: string; questions: { q: string; options?: string[] }[]; model?: string }
export interface AdvisorAnswer {
  type: "answer"; steps: string[]; answer: string; do_now?: string; check?: string
  confidence?: "high" | "medium" | "low"; used?: string[]; model?: string
  cites?: string[]; sources?: SourceLink[]; policy?: SourceLink[]; grounded?: boolean
}
export type SourceLink = { title: string; issuer: string; page: string; url: string; card?: string }
export type AdvisorReply = AdvisorQuestions | AdvisorAnswer
export type ChatMsg = { role: "user" | "assistant"; content: string }

export const advisorApi = {
  info: () => fetch("/api/advisor/info").then((r) => json<{ ready: boolean; model: string }>(r)),
  ask: (messages: ChatMsg[], opts: { answer_now?: boolean; use_ward?: boolean } = {}) =>
    fetch("/api/advisor", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages, ...opts }),
    }).then((r) => json<AdvisorReply>(r)),
}

// Talk it through: HatuaCare asks for the empty columns, one or two at a time, until the row is complete.
export interface TalkState { skipped: string[]; asked: string; warned: string[]; labels: string[]; lang: string }
export interface TalkReply {
  say: string; done: boolean; row: Row | null; missing: string[]; state: TalkState; ai: boolean; model?: string
  lang?: "en" | "sw"; voice?: boolean
}
export const talkApi = {
  turn: (messages: ChatMsg[], ward: string, lang: string, state: TalkState | null) =>
    fetch("/api/talk", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages, ward, lang, state }),
    }).then((r) => json<TalkReply>(r)),
}

// ---------------------------------------------------------------- Kardex
export type KRow = Record<string, string>
export interface KardexData {
  patients: KRow[]
  notes: KRow[]
  shift: { date: string; shift: string }
  options: { sexes: string[]; statuses: string[]; shifts: string[]; conditions: string[]; flags: string[]; no_allergies: string }
}
async function kpost<T>(path: string, body: unknown): Promise<T> {
  const r = await fetch(`/api/kardex/${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
  if (r.status === 401) { window.location.reload(); throw new Error("Please sign in") }
  const d = await r.json()
  if (!r.ok || d.ok === false) throw new Error(d.detail || "Couldn't save")
  return d as T
}
export const kardexApi = {
  load: () => fetch("/api/kardex").then((r) => json<KardexData>(r)),
  savePatient: (b: Record<string, unknown>) => kpost<{ patient: KRow; saved_on_device: boolean }>("patient", b),
  saveNote: (b: Record<string, unknown>) => kpost<{ note: KRow; saved_on_device: boolean }>("note", b),
}
