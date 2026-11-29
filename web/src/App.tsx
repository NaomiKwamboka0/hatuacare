import { sendWaiting, waiting } from "@/lib/offline"
import { useEffect, useState } from "react"
import { Toaster } from "sonner"
import { Activity, Bot, ClipboardList, LogOut, Mic, RefreshCw, Sheet, Wifi, WifiOff } from "lucide-react"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { alertsApi, api, type SheetTab, type Status } from "@/lib/api"
import { NotificationBar, NotificationBell, NotificationPanel, useAlerts } from "@/components/notifications"
import { RecordPanel } from "@/panels/record"
import { HandoverPanel } from "@/panels/handover"
import { SheetPanel } from "@/panels/sheet"
import { SignIn } from "@/panels/sign-in"
import { AdvisorPanel } from "@/panels/advisor"

export default function App() {
  const [me, setMe] = useState<{ signed_in: boolean; name?: string; auth?: boolean } | null>(null)
  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then(setMe).catch(() => setMe({ signed_in: false }))
  }, [])
  if (!me) return null
  if (!me.signed_in) return <><SignIn onSignedIn={(name) => setMe({ signed_in: true, name, auth: true })} /><Toaster position="top-center" /></>
  return <Workspace me={me} onSignOut={async () => { await fetch("/api/auth/logout", { method: "POST" }); setMe({ signed_in: false }) }} />
}

function Workspace({ me, onSignOut }: { me: { name?: string; auth?: boolean }; onSignOut: () => void }) {
  const [status, setStatus] = useState<Status | null>(null)
  const [tab, setTab] = useState("record")
  const [panel, setPanel] = useState(false)
  const [target, setTarget] = useState<{ tab: SheetTab; filters: Record<string, string>; n: number }>({ tab: "Summary", filters: {}, n: 0 })
  const { alerts, team, reload, setAlerts } = useAlerts()
  const urgent = alerts.filter((a) => a.level === "urgent").length
  const [syncKey, setSyncKey] = useState(0)
  const [syncing, setSyncing] = useState(false)
  const [syncedAt, setSyncedAt] = useState("")

  // Sync: read the Google Sheet again and redraw every screen with what's in it now
  const sync = async () => {
    setSyncing(true)
    try {
      const r = await api.sync()
      setSyncKey((k) => k + 1)
      await reload()
      setSyncedAt(new Date().toLocaleTimeString("en-KE", { hour: "2-digit", minute: "2-digit" }))
      toast.success(r.patients !== undefined ? `${status?.sheet_connected ? "In sync with Google Sheets" : "Up to date"}: ${r.patients} patient rows, ${r.supplies} supply rows` : "In sync")
    } catch (e) {
      toast.error(`Couldn't reach the Google Sheet. ${e instanceof Error ? e.message.replace(/^{"detail":"|"}$/g, "") : ""}`)
    } finally {
      setSyncing(false)
    }
  }

  const done = async (id: string) => {
    setAlerts((list) => list.filter((a) => a.id !== id))
    await alertsApi.done(id)
    reload()
  }
  const goto = (g: { tab: SheetTab; filters: Record<string, string> }) => {
    setTarget((t) => ({ ...g, n: t.n + 1 }))
    setTab("sheet")
    setPanel(false)
  }

  useEffect(() => {
    api.status().then(setStatus).catch(() => setStatus(null))
  }, [])

  // Offline: show it, count the notes waiting on this phone, and send them when the network is back.
  const [online, setOnline] = useState(navigator.onLine)
  const [queued, setQueued] = useState(waiting())
  useEffect(() => {
    const flush = async () => {
      const n = await sendWaiting()
      if (n) toast.success(n > 1 ? `Back online: sent the ${n} notes that were waiting on this phone` : "Back online: sent the note that was waiting on this phone")
    }
    const up = () => { setOnline(true); void flush() }
    const down = () => setOnline(false)
    const count = (e: Event) => setQueued((e as CustomEvent<number>).detail)
    window.addEventListener("online", up)
    window.addEventListener("offline", down)
    window.addEventListener("hatuacare-outbox", count)
    void flush()
    return () => {
      window.removeEventListener("online", up)
      window.removeEventListener("offline", down)
      window.removeEventListener("hatuacare-outbox", count)
    }
  }, [])

  const voiceReady = !!status?.speech.available

  return (
    <div className="min-h-svh">
      <header className="border-b bg-card">
        <div className={`mx-auto flex flex-wrap ${tab === "sheet" ? "max-w-6xl" : "max-w-3xl"} items-center justify-between gap-3 px-4 py-4`}>
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Activity className="size-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold leading-tight tracking-tight">HatuaCare</h1>
              <p className="text-sm text-muted-foreground">Sema, kagua, hifadhi · Speak, check, save</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={voiceReady ? "default" : "secondary"}>
              <Mic /> {voiceReady ? "OpenJarvis voice" : "Phone voice"}
            </Badge>
            {(!online || queued > 0) && (
              <Badge variant="secondary" title="Notes are read and saved on this phone, and sent when the network is back">
                <WifiOff /> {online ? `${queued} waiting to send` : `Offline${queued ? ` · ${queued} waiting` : ""}`}
              </Badge>
            )}
            <Badge variant={status?.sheet_connected ? "default" : "outline"}>
              {status?.sheet_connected ? <Wifi /> : <WifiOff />}
              {status?.sheet_connected ? "Sheet live" : "Saving on device"}
            </Badge>
            <button onClick={sync} disabled={syncing} title={syncedAt ? `Last synced ${syncedAt}` : "Sync with Google Sheets"}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border bg-background px-3 text-sm font-medium hover:bg-muted disabled:opacity-70">
              <RefreshCw className={`size-4 ${syncing ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">{syncing ? "Syncing…" : "Sync"}</span>
            </button>
            {me.auth && (
              <button onClick={onSignOut} title="Sign out"
                className="inline-flex h-9 items-center gap-1.5 rounded-full border bg-background px-3 text-sm hover:bg-muted">
                <span className="flex size-5 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">
                  {(me.name || "?").slice(0, 1).toUpperCase()}
                </span>
                <LogOut className="size-3.5 text-muted-foreground" />
              </button>
            )}
            <NotificationBell count={alerts.filter((a) => a.level !== "info").length} urgent={urgent} onClick={() => setPanel(true)} />
          </div>
        </div>
      </header>
      <NotificationBar alerts={alerts} onOpen={() => setPanel(true)} />
      <NotificationPanel open={panel} onOpenChange={setPanel} alerts={alerts} team={team} onDone={done} onGoto={goto} />

      <main className={`mx-auto px-4 py-6 ${tab === "sheet" ? "max-w-6xl" : "max-w-3xl"}`}>
        <Tabs value={tab} onValueChange={setTab} className="gap-6">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="record">
              <Mic /> Record
            </TabsTrigger>
            <TabsTrigger value="handover">
              <ClipboardList /> Handover
            </TabsTrigger>
            <TabsTrigger value="sheet">
              <Sheet /> <span className="sm:hidden">Sheet</span><span className="hidden sm:inline">Ward sheet</span>
            </TabsTrigger>
            <TabsTrigger value="advisor">
              <Bot /> Advisor
            </TabsTrigger>
          </TabsList>
          <TabsContent value="record">
            <RecordPanel voiceReady={voiceReady} sheetUrl={status?.sheet_url} connected={!!status?.sheet_connected} />
          </TabsContent>
          <TabsContent value="handover">
            <HandoverPanel key={syncKey} active={tab === "handover"} />
          </TabsContent>
          <TabsContent value="advisor">
            {tab === "advisor" && <AdvisorPanel />}
          </TabsContent>
          <TabsContent value="sheet">
            {tab === "sheet" && <SheetPanel key={target.n} syncKey={syncKey} initialTab={target.tab} initialFilters={target.filters} />}
          </TabsContent>
        </Tabs>

      </main>
      <Toaster position="top-center" />
    </div>
  )
}
