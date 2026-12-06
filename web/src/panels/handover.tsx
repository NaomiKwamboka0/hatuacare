import { useCallback, useEffect, useState } from "react"
import { AlertTriangle, CheckCircle2, RefreshCw } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { api, type SbarCard } from "@/lib/api"

export function HandoverPanel({ active }: { active: boolean }) {
  const [cards, setCards] = useState<SbarCard[] | null>(null)
  const load = useCallback(() => {
    api.handover().then(setCards).catch(() => setCards([]))
  }, [])
  useEffect(() => {
    if (active) load()
  }, [active, load])

  return (
    <Card>
      <CardHeader>
        <CardTitle>Shift handover (SBAR)</CardTitle>
        <CardDescription>Latest approved note per bed. Patients with a warning come first.</CardDescription>
        <CardAction>
          <Button variant="outline" size="sm" onClick={load}>
            <RefreshCw /> Refresh
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-3">
        {cards?.length === 0 && <p className="text-sm text-muted-foreground">No approved notes yet.</p>}
        {cards?.map((c) => {
          const flagged = c.recommendation === "Review now"
          return (
            <div
              key={`${c.ward}-${c.bed}`}
              className={`rounded-lg border p-4 ${flagged ? "border-destructive/50 bg-destructive/5" : ""}`}
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-medium">
                    {c.ward || "Ward"} · Bed {c.bed}{c.name ? ` · ${c.name}` : ""}
                  </p>
                  {(c.patient_id || c.ip) && (
                    <p className="text-xs text-muted-foreground">
                      {[c.patient_id && `Patient ID ${c.patient_id}`, c.ip && `IP ${c.ip}`].filter(Boolean).join(" · ")}
                    </p>
                  )}
                </div>
                <Badge variant={flagged ? "destructive" : "secondary"}>
                  {flagged ? <AlertTriangle /> : <CheckCircle2 />}
                  {c.recommendation}
                </Badge>
              </div>
              <dl className="grid grid-cols-[1.5rem_1fr] gap-x-2 gap-y-1.5 text-sm">
                {(
                  [
                    ["S", c.situation],
                    ["B", c.background],
                    ["A", c.assessment],
                  ] as const
                ).map(([k, v]) => (
                  <div key={k} className="contents">
                    <dt className="font-semibold text-primary">{k}</dt>
                    <dd className="text-muted-foreground">{v}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3 text-xs text-muted-foreground">Last check {c.last_check.replace("T", " ")}</p>
            </div>
          )
        })}
      </CardContent>
    </Card>
  )
}
