import { useCallback, useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { AlertTriangle, ArrowRight, Bell, BellRing, Check, ChevronRight, Info, Users } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { alertsApi, type Alert, type SheetTab } from "@/lib/api"
import { cn } from "@/lib/utils"

const LEVEL = {
  urgent: { label: "Do now", dot: "bg-red-500", card: "border-red-200 bg-red-50/60", icon: AlertTriangle, text: "text-red-700" },
  action: { label: "Today", dot: "bg-amber-500", card: "border-amber-200 bg-amber-50/50", icon: BellRing, text: "text-amber-800" },
  info: { label: "Good to know", dot: "bg-indigo-500", card: "border-indigo-200 bg-indigo-50/50", icon: Info, text: "text-indigo-800" },
} as const

const SEEN_KEY = "hatuacare.seenAlerts"

function seen(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]"))
  } catch {
    return new Set()
  }
}

/** The bell in the header, the red bar under it, and the side panel with every alert. */
export function useAlerts() {
  const [alerts, setAlerts] = useState<Alert[]>([])
  const [team, setTeam] = useState<{ notified: number; pending?: number }>({ notified: 0 })

  const load = useCallback(async () => {
    try {
      const r = await alertsApi.list()
      setAlerts(r.alerts)
      setTeam(r.team)
      // pop a phone notification for urgent alerts this device hasn't shown yet
      const s = seen()
      const fresh = r.alerts.filter((a) => a.level === "urgent" && !s.has(a.id))
      if (fresh.length && "Notification" in window && Notification.permission === "granted") {
        fresh.forEach((a) => new Notification("HatuaCare: do now", { body: a.title, tag: a.id }))
      }
      fresh.forEach((a) => s.add(a.id))
      try { localStorage.setItem(SEEN_KEY, JSON.stringify([...s])) } catch { /* private mode */ }
    } catch {
      /* server not reachable: keep the last list */
    }
  }, [])

  useEffect(() => {
    load()
    const t = setInterval(load, 60_000)
    return () => clearInterval(t)
  }, [load])

  return { alerts, team, reload: load, setAlerts }
}

export function NotificationBell({ count, urgent, onClick }: { count: number; urgent: number; onClick: () => void }) {
  return (
    <button onClick={onClick} aria-label={`${count} alerts`}
      className="relative inline-flex size-9 items-center justify-center rounded-full border bg-background hover:bg-muted">
      {urgent ? <BellRing className="size-4 text-red-600" /> : <Bell className="size-4" />}
      {count > 0 && (
        <span className={cn("absolute -top-1 -right-1 min-w-5 rounded-full px-1 text-center text-[11px] leading-5 font-semibold text-white",
          urgent ? "bg-red-600" : "bg-amber-500")}>
          {count}
        </span>
      )}
    </button>
  )
}

export function NotificationBar({ alerts, onOpen }: { alerts: Alert[]; onOpen: () => void }) {
  const urgent = alerts.filter((a) => a.level === "urgent")
  const top = urgent[0] ?? alerts.find((a) => a.level === "action")
  if (!top) return null
  const L = LEVEL[top.level]
  return (
    <button onClick={onOpen}
      className={cn("flex w-full items-center gap-3 border-b px-4 py-2.5 text-left text-sm",
        top.level === "urgent" ? "bg-red-600 text-white" : "bg-amber-50 text-amber-900")}>
      <L.icon className="size-4 shrink-0" />
      <span className="min-w-0 flex-1 truncate">
        <b>{top.level === "urgent" ? "Do now: " : "Today: "}</b>{top.title}
        {urgent.length > 1 && <span className="opacity-80"> · and {urgent.length - 1} more</span>}
      </span>
      <span className="hidden shrink-0 items-center gap-1 font-medium sm:inline-flex">What to do <ChevronRight className="size-4" /></span>
    </button>
  )
}

export function NotificationPanel({ open, onOpenChange, alerts, team, onDone, onGoto }: {
  open: boolean
  onOpenChange: (o: boolean) => void
  alerts: Alert[]
  team: { notified: number; pending?: number }
  onDone: (id: string) => void
  onGoto: (g: { tab: SheetTab; filters: Record<string, string> }) => void
}) {
  const [perm, setPerm] = useState<string>(() => ("Notification" in window ? Notification.permission : "unsupported"))
  const listRef = useRef<HTMLDivElement>(null)

  const askPermission = async () => {
    if (!("Notification" in window)) return
    const p = await Notification.requestPermission()
    setPerm(p)
    if (p === "granted") toast.success("Urgent alerts will pop up on this device")
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 sm:max-w-md">
        <SheetHeader className="border-b">
          <SheetTitle>Alerts</SheetTitle>
          <SheetDescription>
            What the team should do, who should do it, and why. Mark it done when it's handled.
          </SheetDescription>
          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-muted-foreground">
            <Users className="size-3.5" />
            {team.pending ? `${team.pending} urgent alert(s) will email the team once the Google Sheet is linked`
              : team.notified ? `${team.notified} urgent alert(s) just emailed to the team`
              : "Urgent alerts are emailed to the team and logged in the sheet's Alerts tab"}
          </div>
          {perm !== "granted" && perm !== "unsupported" && (
            <Button size="sm" variant="outline" className="mt-2 w-fit" onClick={askPermission}>
              <BellRing /> Pop up urgent alerts on this phone
            </Button>
          )}
        </SheetHeader>
        <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto p-4">
          {alerts.length === 0 && (
            <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              Nothing needs doing right now.
            </p>
          )}
          {alerts.map((a) => {
            const L = LEVEL[a.level]
            return (
              <div key={a.id} className={cn("rounded-xl border p-3", L.card)}>
                <div className="flex items-center gap-2 text-xs">
                  <span className={cn("size-2 rounded-full", L.dot)} />
                  <span className={cn("font-semibold", L.text)}>{L.label}</span>
                  <span className="text-muted-foreground">· {a.kind}</span>
                </div>
                <p className="mt-1.5 font-medium leading-snug">{a.title}</p>
                <ol className="mt-2 list-decimal space-y-0.5 pl-5 text-sm">
                  {a.do.map((d) => <li key={d}>{d}</li>)}
                </ol>
                <p className="mt-2 text-xs text-muted-foreground"><b>Who:</b> {a.who}</p>
                <p className="text-xs text-muted-foreground"><b>Why:</b> {a.why}</p>
                <div className="mt-3 flex gap-2">
                  <Button size="sm" onClick={() => onDone(a.id)}><Check /> Done</Button>
                  <Button size="sm" variant="ghost" onClick={() => onGoto(a.goto)}>
                    See the rows <ArrowRight />
                  </Button>
                </div>
              </div>
            )
          })}
        </div>
      </SheetContent>
    </Sheet>
  )
}
