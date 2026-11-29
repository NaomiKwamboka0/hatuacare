export type Row = Record<string, string | number | boolean | null>

export interface Status {
  openjarvis_url: string
  speech: { available: boolean; reason?: string }
  sheet_connected: boolean
  sheet_url: string
  facility: string
}

export interface SbarCard {
  bed: string
  ward: string
  situation: string
  background: string
  assessment: string
  recommendation: string
  last_check: string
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
  extract: (transcript: string, ward: string) =>
    fetch("/api/extract", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ transcript, ward }),
    }).then((r) => json<Row>(r)),
  approve: (row: Row) =>
    fetch("/api/approve", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ row }),
    }).then((r) => json<{ saved_on_device: boolean; sent?: number; queued?: number }>(r)),
  handover: () => fetch("/api/handover").then((r) => json<SbarCard[]>(r)),
  dbr: (day: string, beds: number) =>
    fetch(`/api/dbr?${new URLSearchParams({ day, beds_total: String(beds || 0) })}`).then((r) =>
      json<{ date: string; wards: Record<string, WardReturn> }>(r),
    ),
}
