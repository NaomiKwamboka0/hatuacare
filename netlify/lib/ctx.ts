// Each facility that signs up gets its own workspace: its own wards, its own Google Sheet, its own stored rows.
// The API wraps every request in runWs(), and sheet.ts reads the current workspace from here.
import { AsyncLocalStorage } from "node:async_hooks"

export interface Ward { name: string; beds: number }
export interface Ws {
  id: string; owner: string; facility: string; county: string; level: string
  wards: Ward[]; webhook: string; secret: string; sheetUrl: string; sample: boolean
  steps: Record<string, boolean>
}
const als = new AsyncLocalStorage<Ws | null>()
export const runWs = <T>(ws: Ws | null, fn: () => Promise<T>) => als.run(ws, fn)
export const curWs = (): Ws | null => als.getStore() ?? null
