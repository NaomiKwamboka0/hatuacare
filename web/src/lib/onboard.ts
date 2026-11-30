export interface Ward { name: string; beds: number }
export interface Onboard {
  legacy: boolean
  facility?: string; county?: string; level?: string; wards?: Ward[]
  sheet_connected?: boolean; sheet_url?: string; sample?: boolean
  steps?: Record<string, boolean>; owner?: string; mine?: boolean
  staff?: { email: string; name?: string; role?: string }[]
  counties?: string[]; levels?: string[]; roles?: string[]
}

export async function onboardGet(): Promise<Onboard> {
  return fetch("/api/onboard").then((r) => r.json())
}
export async function onboardPost<T = Onboard & { ok?: boolean; message?: string; added?: string[] }>(step: string, body: unknown = {}): Promise<T> {
  const r = await fetch(`/api/onboard/${step}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
  return r.json() as Promise<T>
}
