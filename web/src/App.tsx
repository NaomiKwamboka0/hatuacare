import { useEffect, useState } from "react"
import { Toaster } from "sonner"
import { Activity, BedDouble, ClipboardList, ExternalLink, Mic, Package, Wifi, WifiOff } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { api, type Status } from "@/lib/api"
import { RecordPanel } from "@/panels/record"
import { HandoverPanel } from "@/panels/handover"
import { BedReturnPanel } from "@/panels/bed-return"
import { WardOpsPanel } from "@/panels/ward-ops"

export default function App() {
  const [status, setStatus] = useState<Status | null>(null)
  const [tab, setTab] = useState("record")

  useEffect(() => {
    api.status().then(setStatus).catch(() => setStatus(null))
  }, [])

  const voiceReady = !!status?.speech.available

  return (
    <div className="min-h-svh">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Activity className="size-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold leading-tight tracking-tight">HatuaCare</h1>
              <p className="text-sm text-muted-foreground">Sema, kagua, hifadhi · Speak, check, save</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge variant={voiceReady ? "default" : "secondary"}>
              <Mic /> {voiceReady ? "OpenJarvis voice" : "Phone voice"}
            </Badge>
            <Badge variant={status?.sheet_connected ? "default" : "outline"}>
              {status?.sheet_connected ? <Wifi /> : <WifiOff />}
              {status?.sheet_connected ? "Sheet live" : "Saving on device"}
            </Badge>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-6">
        <Tabs value={tab} onValueChange={setTab} className="gap-6">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="record">
              <Mic /> Record
            </TabsTrigger>
            <TabsTrigger value="handover">
              <ClipboardList /> Handover
            </TabsTrigger>
            <TabsTrigger value="ward">
              <Package /> Ward
            </TabsTrigger>
            <TabsTrigger value="dbr">
              <BedDouble /> Beds
            </TabsTrigger>
          </TabsList>
          <TabsContent value="record">
            <RecordPanel voiceReady={voiceReady} />
          </TabsContent>
          <TabsContent value="handover">
            <HandoverPanel active={tab === "handover"} />
          </TabsContent>
          <TabsContent value="ward">
            <WardOpsPanel active={tab === "ward"} />
          </TabsContent>
          <TabsContent value="dbr">
            <BedReturnPanel active={tab === "dbr"} />
          </TabsContent>
        </Tabs>

        {status?.sheet_url && (
          <a
            className="mt-8 flex items-center justify-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
            href={status.sheet_url}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open the ward database (Google Sheet) <ExternalLink className="size-3.5" />
          </a>
        )}
      </main>
      <Toaster position="top-center" richColors />
    </div>
  )
}
