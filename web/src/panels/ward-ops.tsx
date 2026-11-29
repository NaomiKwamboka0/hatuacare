import { useCallback, useEffect, useState } from "react"
import { ArrowRightLeft, BedDouble, Clock, Leaf, PackageCheck, PackageX, RefreshCw, Trash2 } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ops, type Capacity, type StockRow, type Waste } from "@/lib/api"

const ksh = (n: number) => `KSh ${Math.round(n).toLocaleString("en-KE")}`

function Stat({ icon: Icon, label, value, hint, tone }: {
  icon: typeof Clock; label: string; value: string; hint?: string; tone?: "bad" | "good"
}) {
  return (
    <div className={`rounded-xl border p-4 ${tone === "bad" ? "border-destructive/40 bg-destructive/5" : tone === "good" ? "border-primary/30 bg-accent/60" : "bg-muted/30"}`}>
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Icon className="size-3.5" /> {label}
      </div>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

function actionBadge(a: string) {
  if (a.startsWith("Stock-out")) return <Badge variant="destructive">{a}</Badge>
  if (a.startsWith("Order")) return <Badge className="bg-amber-100 text-amber-900 hover:bg-amber-100">{a}</Badge>
  if (a.startsWith("Overstocked")) return <Badge variant="secondary">{a}</Badge>
  return <Badge variant="outline">OK</Badge>
}

export function WardOpsPanel({ active }: { active: boolean }) {
  const [stock, setStock] = useState<StockRow[] | null>(null)
  const [waste, setWaste] = useState<Waste | null>(null)
  const [cap, setCap] = useState<Capacity | null>(null)

  const load = useCallback(() => {
    ops.stock().then(setStock).catch(() => setStock([]))
    ops.waste(30).then(setWaste).catch(() => setWaste(null))
    ops.capacity().then(setCap).catch(() => setCap(null))
  }, [])
  useEffect(() => {
    if (active) load()
  }, [active, load])

  const order = (stock ?? []).filter((s) => s.action !== "OK")
    .sort((a, b) => (a.action.startsWith("Stock") ? -1 : 0) - (b.action.startsWith("Stock") ? -1 : 0))
  const tiedUp = (stock ?? []).reduce((t, s) => t + s.excess_value_ksh, 0)
  const atRisk = (stock ?? []).reduce((t, s) => t + s.expiry_risk_ksh, 0)
  const outs = (stock ?? []).filter((s) => s.action.startsWith("Stock")).length

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Beds</CardTitle>
          <CardDescription>Capacity you already have: patients who are well enough to go but still in a bed.</CardDescription>
          <CardAction>
            <Button variant="outline" size="sm" onClick={load}>
              <RefreshCw /> Refresh
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Stat icon={BedDouble} label="Beds blocked now" value={String(cap?.beds_blocked_now ?? 0)}
              hint="Ready to go home, not yet discharged" tone={cap?.beds_blocked_now ? "bad" : undefined} />
            <Stat icon={Clock} label="Bed-hours lost" value={String(cap?.bed_hours_lost_now ?? 0)}
              hint="Since they were ready" tone={cap?.bed_hours_lost_now ? "bad" : undefined} />
            <Stat icon={Clock} label="Average stay" value={cap?.avg_length_of_stay_days != null ? `${cap.avg_length_of_stay_days} d` : "–"}
              hint={cap?.avg_discharge_delay_hours != null ? `Discharge delay ${cap.avg_discharge_delay_hours} h` : "Admission to discharge"} />
          </div>
          {cap?.waiting.map((w) => (
            <div key={`${w.ward}-${w.bed}`} className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm">
              <span>{w.ward || "Ward"} · Bed {w.bed}</span>
              <span className="text-muted-foreground">waiting {w.waiting_hours} h</span>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Supplies</CardTitle>
          <CardDescription>From what nurses said they used, received, counted, expired or wasted.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Stat icon={PackageX} label="Out of stock" value={String(outs)} tone={outs ? "bad" : undefined} />
            <Stat icon={PackageCheck} label="Do not buy: overstock" value={ksh(tiedUp)} hint="Money sitting on shelves" tone={tiedUp ? "good" : undefined} />
            <Stat icon={Clock} label="May expire before use" value={ksh(atRisk)} hint="Use first or move" tone={atRisk ? "bad" : undefined} />
          </div>
          {stock?.length === 0 && (
            <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              No supplies recorded yet. Say "we used 8 gloves" or "tumepokea sindano 100".
            </p>
          )}
          <div className="space-y-2">
            {order.map((s) => (
              <div key={`${s.ward}-${s.item_id}`} className="rounded-lg border p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium">
                    {s.item} <span className="font-normal text-muted-foreground">· {s.ward}</span>
                  </p>
                  {actionBadge(s.action)}
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {s.on_hand.toLocaleString()} on hand · {s.daily_use} a day ·{" "}
                  {s.days_of_cover == null ? "not used lately" : `${s.days_of_cover} days left`}
                  {s.excess_value_ksh > 0 && ` · ${ksh(s.excess_value_ksh)} more than needed`}
                </p>
                {s.transfer && (
                  <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-primary">
                    <ArrowRightLeft className="size-4" /> {s.transfer}
                  </p>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Waste and carbon (30 days)</CardTitle>
          <CardDescription>Expired and broken items cost twice: the money, and the incinerator.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Stat icon={Trash2} label="Lost to expiry and breakage" value={ksh(waste?.lost_ksh ?? 0)} tone={waste?.lost_ksh ? "bad" : undefined} />
            <Stat icon={Trash2} label="Waste from care" value={`${(Object.values(waste?.waste_kg ?? {}).reduce((a, b) => a + b, 0)).toFixed(1)} kg`}
              hint={`Avoidable: ${waste?.avoidable_kg ?? 0} kg`} />
            <Stat icon={Leaf} label="Carbon" value={`${waste?.kg_co2e ?? 0} kg CO₂e`} hint={`Avoidable: ${waste?.avoidable_kg_co2e ?? 0} kg`} />
          </div>
          {waste && Object.keys(waste.lost_units).length > 0 && (
            <div className="flex flex-wrap gap-2">
              {Object.entries(waste.lost_units).map(([k, v]) => (
                <Badge key={k} variant="outline">{v} × {k}</Badge>
              ))}
            </div>
          )}
          <p className="text-xs text-muted-foreground">{waste?.factor_note}</p>
        </CardContent>
      </Card>
    </div>
  )
}
