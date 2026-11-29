import { useCallback, useEffect, useState } from "react"
import { Calculator } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { api, type WardReturn } from "@/lib/api"

const COLS: [keyof WardReturn, string][] = [
  ["admissions", "Admitted"],
  ["discharges", "Discharged"],
  ["transfers_out", "Transferred"],
  ["deaths", "Died"],
  ["occupied_beds", "Occupied"],
  ["patients_flagged", "Flagged"],
]

export function BedReturnPanel({ active }: { active: boolean }) {
  const [day, setDay] = useState(() => new Date().toISOString().slice(0, 10))
  const [beds, setBeds] = useState("")
  const [wards, setWards] = useState<[string, WardReturn][] | null>(null)

  const load = useCallback(() => {
    api
      .dbr(day, Number(beds) || 0)
      .then((j) => setWards(Object.entries(j.wards)))
      .catch(() => setWards([]))
  }, [day, beds])

  useEffect(() => {
    if (active) load()
  }, [active, load])

  return (
    <Card>
      <CardHeader>
        <CardTitle>Daily Bed Return</CardTitle>
        <CardDescription>Counted from the notes approved on this day. Nothing to fill in by hand.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid grid-cols-2 items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <div className="grid gap-2">
            <Label htmlFor="day">Date</Label>
            <Input id="day" type="date" value={day} onChange={(e) => setDay(e.target.value)} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="beds">Beds in ward</Label>
            <Input id="beds" type="number" min={0} placeholder="optional" value={beds} onChange={(e) => setBeds(e.target.value)} />
          </div>
          <Button variant="outline" className="col-span-2 sm:col-span-1" onClick={load}>
            <Calculator /> Build
          </Button>
        </div>
        {wards?.length === 0 && (
          <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">No notes for this day.</p>
        )}
        {wards?.map(([name, w]) => (
          <div key={name} className="space-y-3">
            <h3 className="font-medium">{name}</h3>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {COLS.map(([k, label]) => (
                <div
                  key={k}
                  className={`rounded-lg border p-3 ${k === "patients_flagged" && w[k] ? "border-destructive/50 bg-destructive/5" : "bg-muted/30"}`}
                >
                  <p className="text-xs text-muted-foreground">{label}</p>
                  <p className="text-2xl font-semibold tabular-nums">{String(w[k] ?? 0)}</p>
                  {k === "occupied_beds" && w.occupancy_pct !== undefined && (
                    <p className="text-xs text-muted-foreground">{w.occupancy_pct}% of beds</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
