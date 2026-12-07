// HatuaCare API. One function answers /api/*; the Google Sheet is the database.
import * as advisor from "./lib/advisor"
import * as alerts from "./lib/alerts"
import * as auth from "./lib/auth"
import { extract, nowLocal, toRow } from "./lib/extract"
import * as kardex from "./lib/kardex"
import { handover } from "./lib/reports"
import { ITEM_COLS, PATIENT_COLS, SUPPLY_COLS, assignPatientId, itemFromSheet, patientFromSheet, patientToSheet, supplyFromSheet, supplyToSheet } from "./lib/schema"
import { runWs, type Ws } from "./lib/ctx"
import { append, linked, readTab, sheetUrl, tabIds } from "./lib/sheet"
import * as wsLib from "./lib/workspace"
import * as talk from "./lib/talk"
import { extractSupplies, loadCatalogue, type Item } from "./lib/supplies"
import { ORDER, view } from "./lib/views"

type R = Record<string, unknown>
const COOKIE = "hc_session"
const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", ...headers } })
const VITALS = ["bed", "patient_ref", "temp_c", "bp_systolic", "pulse_bpm", "resp_rate", "spo2_pct", "fetal_heart_bpm",
  "cervix_cm", "pain_score", "blood_sugar_mmol", "urine_ml"]

function cookie(req: Request, name: string) {
  const m = (req.headers.get("cookie") || "").match(new RegExp(`(?:^|; )${name}=([^;]*)`))
  return m ? m[1] : undefined
}

async function load(parts: ("notes" | "ledger" | "items")[]) {
  const [notes, ledger, items] = await Promise.all([
    parts.includes("notes") ? readTab("Patients").then((r) => r.map(patientFromSheet)) : Promise.resolve([] as R[]),
    parts.includes("ledger") ? readTab("Supplies").then((r) => r.map(supplyFromSheet)) : Promise.resolve([] as R[]),
    parts.includes("items") ? readTab("Items").then((r) => r.filter((x) => x.Item && x.Unit).map(itemFromSheet)).catch(() => [] as R[]) : Promise.resolve([] as R[]),
  ])
  const cat: Item[] = loadCatalogue(items.length ? items : null)
  return { notes, ledger, cat }
}

// Every request runs inside its facility's workspace, so each facility sees only its own wards, rows and Google Sheet.
// Sign-in (/auth/*) never runs in a facility: who may sign in, and where the code goes, must not depend on a sheet
// that whoever is asking linked. The admin and HATUA_ALLOWED_EMAILS always use the site's own sheet.
export default async (req: Request) => {
  const path = new URL(req.url).pathname.replace(/^\/api/, "") || "/"
  const early = auth.readSession(cookie(req, COOKIE))
  const ws = early && !path.startsWith("/auth/") && !auth.isEnvUser(early.email) ? await wsLib.wsForEmail(early.email) : null
  return runWs(ws, () => handle(req, ws))
}
const SIGNED_OUT = `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax; Secure`

async function handle(req: Request, ws: Ws | null) {
  const url = new URL(req.url)
  const path = url.pathname.replace(/^\/api/, "") || "/"
  const method = req.method
  const body = method === "POST" ? ((await req.json().catch(() => ({}))) as R) : {}
  const authOn = process.env.HATUA_AUTH !== "off"

  try {
    // ---------------------------------------------------------- open routes
    if (path === "/status") {
      const jarvis = process.env.OPENJARVIS_URL
      let speech: R = { available: false }
      if (jarvis) {
        try { speech = (await (await fetch(`${jarvis}/v1/speech/health`)).json()) as R } catch { /* offline */ }
      }
      return json({ openjarvis_url: jarvis || "", speech, sheet_connected: linked(), sheet_url: sheetUrl(),
        facility: ws?.facility || process.env.HATUA_FACILITY || "", county: ws?.county || "", wards: ws?.wards || [], workspace: Boolean(ws) })
    }
    if (path === "/auth/request" && method === "POST") return json(await auth.requestCode(String(body.email || body.phone || "")))
    if (path === "/auth/register" && method === "POST") {
      const email = String(body.email || "")
      const invitedOnly = await auth.onlyInvited(email)
      if (!invitedOnly && (await auth.knownEmail(email))) return json({ ok: false, reason: "exists", message: "This email already has an account. Choose Sign in." })
      if (invitedOnly) await wsLib.dropInvite(email)
      const r = await wsLib.register(body)
      if (!r.ok) return json(r)
      return json(await auth.requestCode(email))
    }
    if (path === "/auth/options") return json({ roles: wsLib.ROLES, levels: wsLib.LEVELS, counties: wsLib.COUNTIES })
    if (path === "/auth/verify" && method === "POST") {
      const r = (await auth.verify(String(body.email || body.phone || ""), String(body.code || ""))) as R
      if (r.ok) {
        const s = encodeURIComponent(String(r.session)); delete r.session
        return json(r, 200, { "Set-Cookie": `${COOKIE}=${s}; Path=/; Max-Age=${auth.SESSION_TTL}; HttpOnly; SameSite=Lax; Secure` })
      }
      return json(r)
    }
    if (path === "/auth/me") {
      if (!authOn) return json({ signed_in: true, name: "Demo", role: "", auth: false })
      const s = auth.readSession(cookie(req, COOKIE))
      if (s && (await auth.revoked(s.email))) return json({ signed_in: false, auth: true }, 200, { "Set-Cookie": SIGNED_OUT })
      return json({ signed_in: Boolean(s), ...(s || {}), auth: true })
    }
    // POST only, so a link or image on another site can't sign people out
    if (path === "/auth/logout" && method === "POST") return json({ ok: true }, 200, { "Set-Cookie": SIGNED_OUT })
    if (path === "/auth/state") return json({ status: await auth.status(url.searchParams.get("email") || "") })
    if (path === "/auth/decide") {
      const phone = await auth.demoDecide(url.searchParams.get("token") || "", url.searchParams.get("choice") || "")
      return new Response(`<meta name=viewport content="width=device-width"><div style="font-family:Arial;max-width:420px;margin:60px auto">
        <b style="color:#3730A3">HatuaCare</b><h2>${phone ? "Done" : "This link has already been used"}</h2></div>`, { headers: { "Content-Type": "text/html" } })
    }

    // ---------------------------------------------------------- signed-in routes
    const me = auth.readSession(cookie(req, COOKIE))
    if (authOn && !me) return json({ detail: "Please sign in" }, 401)
    // the admin chose "No, keep blocked": end this session now, not when the cookie runs out
    if (authOn && me && (await auth.revoked(me.email))) return json({ detail: "Please sign in" }, 401, { "Set-Cookie": SIGNED_OUT })
    const who = me?.role || "Nurse"

    if (path === "/transcribe") {
      const jarvis = process.env.OPENJARVIS_URL
      if (!jarvis) return json({ detail: "OpenJarvis isn't connected; using the phone's own voice typing." }, 502)
      const r = await fetch(`${jarvis}/v1/speech/transcribe`, { method: "POST", body: await req.formData() })
      return json(await r.json(), r.status)
    }

    if (path === "/extract" && method === "POST") {
      const { cat, notes, ledger } = await load(["items", "notes", "ledger"])
      const now = nowLocal()
      const row: R = toRow(extract(String(body.transcript || ""), String(body.ward || ""), now))
      row.facility = ws?.facility || process.env.HATUA_FACILITY || ""
      const supplies = extractSupplies(String(body.transcript || ""), cat, String(body.ward || ""), now)
      const isNote = VITALS.some((k) => row[k] !== null && row[k] !== "") || row.event !== "observation"
      row.is_patient_note = isNote || !supplies.length
      row.supplies = supplies
      // where it will land in the sheet, so the floating sheet can show the row number
      row.next_rows = { Patients: notes.length + 2, Supplies: ledger.length + 2 }
      row.sheet_preview = { Patients: patientToSheet(row), Supplies: supplies.map((x) => supplyToSheet({ ...x })) }
      return json(row)
    }

    // talk it through: HatuaCare asks for the empty columns, one or two at a time, until the row is complete
    if (path === "/talk" && method === "POST") {
      const t = await talk.turn(talk.cleanMessages(body.messages), String(body.ward || "").slice(0, 40), String(body.lang || ""),
        (body.state && typeof body.state === "object" ? body.state : {}) as Partial<talk.TalkState>)
      if (t.row) {
        const row = t.row as R
        row.facility = ws?.facility || process.env.HATUA_FACILITY || ""
        row.is_patient_note = true; row.supplies = []
        row.sheet_preview = { Patients: patientToSheet(row), Supplies: [] }
        if (t.done) row.next_rows = { Patients: (await load(["notes"])).notes.length + 2 }
      }
      return json(t)
    }

    // HatuaCare's spoken replies in a natural voice (English); the phone's own voice is used when this answers 404
    if (path === "/speak" && method === "POST") {
      const audio = await talk.speech(String(body.text || ""))
      if (!audio) return json({ detail: "No natural voice set up" }, 404)
      return new Response(audio, { headers: { "Content-Type": "audio/wav", "Cache-Control": "no-store" } })
    }

    if (path === "/approve" && method === "POST") {
      const row = { ...(body.row as R) }
      if (!row.transcript) return json({ detail: "Nothing to save" }, 400)
      const supplies = ((row.supplies as R[]) || []).filter((s) => !["", "0", 0, null, undefined].includes(s.qty as never))
      const isNote = row.is_patient_note !== false
      delete row.supplies; delete row.is_patient_note; delete row.next_rows; delete row.sheet_preview
      const out: R = { saved_on_device: !linked(), sent: 0, queued: 0, rows: {} }
      if (isNote) {
        row.approved_by_role = who
        let earlier: R[] = []
        if (!row.patient_id && row.patient_ref) { try { earlier = (await load(["notes"])).notes } catch { /* a new ID is fine */ } }
        Object.assign(row, assignPatientId(row, earlier))
        const r = await append("Patients", PATIENT_COLS, [patientToSheet(row)])
        out.sent = Number(out.sent) + 1; (out.rows as R).Patients = r.first
      }
      if (supplies.length) {
        for (const s of supplies) { s.qty = Number(s.qty); s.ward = s.ward || row.ward || "" }
        const r = await append("Supplies", SUPPLY_COLS, supplies.map(supplyToSheet))
        out.sent = Number(out.sent) + supplies.length; (out.rows as R).Supplies = r.first
      }
      out.stock_rows = supplies.length
      if (isNote) out.patient_id = row.patient_id || ""
      if (ws && !ws.steps.note) { ws.steps.note = true; await wsLib.saveWs(ws) }
      return json(out)
    }


    // ---------------------------------------------------------- Kardex: the patient list and the shift notes
    if (path === "/kardex") {
      const [plist, notes] = await Promise.all([readTab("Patient list"), readTab("Shift notes")])
      return json({ patients: kardex.latestPatients(plist), notes: notes.slice(-500).reverse(), shift: kardex.shiftAt(nowLocal()),
        options: { sexes: kardex.SEXES, statuses: kardex.STATUSES, shifts: kardex.SHIFTS, conditions: kardex.CONDITIONS, flags: kardex.SAFETY_FLAGS, no_allergies: kardex.NO_ALLERGIES } })
    }
    if (path === "/kardex/patient" && method === "POST") {
      try {
        const known = kardex.latestPatients(await readTab("Patient list"))
        const row = kardex.patientRow(body, me?.name || who, nowLocal(), known)
        const r = await append("Patient list", kardex.PATIENT_LIST_COLS, [row])
        return json({ ok: true, patient: row, row: r.first, saved_on_device: !linked() })
      } catch (e) {
        if (e instanceof kardex.KardexError) return json({ ok: false, detail: e.message }, 400)
        throw e
      }
    }
    if (path === "/kardex/note" && method === "POST") {
      try {
        const [plist, notes] = await Promise.all([readTab("Patient list"), readTab("Shift notes")])
        const row = kardex.noteRow(body, { name: me?.name || "", role: who }, nowLocal(), kardex.latestPatients(plist), notes)
        const r = await append("Shift notes", kardex.NOTE_COLS, [row])
        return json({ ok: true, note: row, row: r.first, saved_on_device: !linked() })
      } catch (e) {
        if (e instanceof kardex.KardexError) return json({ ok: false, detail: e.message }, 400)
        throw e
      }
    }

    // ---------------------------------------------------------- set-up (only the person who signed the facility up can change it)
    if (path === "/onboard") {
      if (!ws) return json({ legacy: true })
      return json({ legacy: false, ...wsLib.publicWs(ws), mine: ws.owner === me?.email, staff: await wsLib.staffOf(ws), counties: wsLib.COUNTIES, levels: wsLib.LEVELS, roles: wsLib.ROLES })
    }
    if (path.startsWith("/onboard/") && method === "POST") {
      if (!ws) return json({ detail: "This workspace was set up by the admin." }, 400)
      if (ws.owner !== me?.email) return json({ detail: "Only the person who set up the facility can change this." }, 403)
      // every visitor shares the demo, so one visitor must not rename it, wipe it or point it at their own sheet
      if (auth.isDemo(me?.email)) return json({ detail: "The demo is shared by every visitor, so its set-up can't be changed. Create an account for your facility to try set-up." }, 403)
      const step = path.slice("/onboard/".length)
      if (step === "facility") {
        ws.facility = String(body.facility || ws.facility).replace(/[<>]/g, "").trim().slice(0, 80) || ws.facility
        ws.county = wsLib.COUNTIES.includes(String(body.county)) ? String(body.county) : ws.county
        ws.level = wsLib.LEVELS.includes(String(body.level)) ? String(body.level) : ws.level
      } else if (step === "wards") {
        ws.wards = wsLib.cleanWards(body.wards); ws.steps.wards = ws.wards.length > 0
      } else if (step === "sheet-test") {
        return json(await wsLib.testSheet(String(body.link || ""), String(body.secret || "")))
      } else if (step === "sheet") {
        const t = await wsLib.testSheet(String(body.link || ""), String(body.secret || ""))
        if (!t.ok) return json(t)
        ws.webhook = String(body.link).trim(); ws.secret = String(body.secret).trim()
        ws.sheetUrl = wsLib.validSheetUrl(String(body.sheet_url || "")) ? String(body.sheet_url).trim() : ""
        ws.steps.sheet = true
      } else if (step === "sheet-skip") {
        ws.webhook = ""; ws.secret = ""; ws.steps.sheet = true
      } else if (step === "team") {
        // checked against the site's own staff list (no facility), so the admin and the Users tab can't be claimed
        const added = await wsLib.addStaff(ws, (body.people as R[]) || [], (e) => runWs(null, () => auth.knownEmail(e)))
        ws.steps.team = true; await wsLib.saveWs(ws)
        return json({ ok: true, added, ...wsLib.publicWs(ws), staff: await wsLib.staffOf(ws) })
      } else if (step === "sample") {
        ws.sample = body.on === true
        await wsLib.clearLocal(ws)
      } else if (step === "skip") {
        const k = String(body.step || ""); if (k in ws.steps) ws.steps[k] = true
      } else return json({ detail: "No such step" }, 404)
      await wsLib.saveWs(ws)
      return json({ ok: true, ...wsLib.publicWs(ws) })
    }

    if (path === "/sync") {
      const { notes, ledger, cat } = await load(["notes", "ledger", "items"])
      return json({ ok: true, at: nowLocal(), patients: notes.length, supplies: ledger.length, items: cat.length })
    }

    if (path === "/notes") return json((await load(["notes"])).notes.slice(-200))
    if (path === "/handover") return json(handover((await load(["notes"])).notes))

    if (path === "/alerts") {
      const { notes, ledger, cat } = await load(["notes", "ledger", "items"])
      const found = await alerts.build(notes, ledger, cat)
      const team = await alerts.notifyTeam(found)
      const counts = Object.fromEntries(["urgent", "action", "info"].map((l) => [l, found.filter((a) => a.level === l).length]))
      return json({ alerts: found, team, counts })
    }
    const done = path.match(/^\/alerts\/([^/]+)\/done$/)
    if (done && method === "POST") { await alerts.markDone(done[1], me?.name || who); return json({ ok: true }) }

    if (path === "/advisor" && method === "POST") {
      const messages = ((body.messages as { role: "user" | "assistant"; content: string }[]) || [])
        .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string").slice(-12)
      if (!messages.length || messages.at(-1)!.role !== "user") return json({ detail: "Ask a question first." }, 400)
      let context = ""
      if (body.use_ward !== false && linked()) {
        try {
          const d = await load(["notes", "ledger", "items"])
          const now = nowLocal()
          const sum = view("Summary", { ...d, now, sheetUrl: sheetUrl(), gids: {} }) as unknown as { cards: R[] }
          const st = view("Stock", { ...d, now, sheetUrl: sheetUrl(), gids: {} }) as unknown as { rows: R[] }
          const found = await alerts.build(d.notes, d.ledger, d.cat, now)
          context = advisor.wardContext(sum.cards, found as unknown as R[], st.rows)
        } catch { /* answer without ward data */ }
      }
      return json(await advisor.ask(messages, body.answer_now === true, context))
    }
    if (path === "/advisor/info") return json({ ready: Boolean(advisor.config().key), model: advisor.config().model })

    if (path === "/sheet") return json({ tabs: ORDER, sheet_url: sheetUrl(), connected: linked() })
    const tabM = path.match(/^\/sheet\/([A-Za-z]+)$/)
    if (tabM) {
      const tab = tabM[1]
      if (!ORDER.includes(tab)) return json({ detail: "No such tab" }, 404)
      if (method === "POST") return json(await addRow(tab, body, who))
      const [d, gids] = await Promise.all([load(["notes", "ledger", "items"]), tabIds()])
      return json(view(tab, { ...d, now: nowLocal(), sheetUrl: sheetUrl(), gids }))
    }

    return json({ detail: "Not found" }, 404)
  } catch (e) {
    return json({ detail: e instanceof Error ? e.message : String(e) }, 502)
  }
}

async function addRow(tab: string, b: R, who: string) {
  if (tab === "Supplies") {
    const { cat } = await load(["items"])
    const it = cat.find((c) => c.item.toLowerCase() === String(b.Item || "").trim().toLowerCase())
    if (!it) throw new Error(`'${b.Item}' is not in Items. Add it there first.`)
    const ev: Record<string, string> = { used: "use", received: "receive", counted: "count", expired: "expire", wasted: "waste" }
    const e = ev[String(b["What happened"] || "").toLowerCase()]
    if (!e) throw new Error("What happened must be Used, Received, Counted, Expired or Wasted.")
    const qty = Number(b.Qty)
    if (isNaN(qty)) throw new Error("Qty must be a number.")
    const r = await append("Supplies", SUPPLY_COLS, [supplyToSheet({ recorded_at: nowLocal(), ward: b.Ward || "", item: it.item,
      event: e, qty, batch_expiry: b["Expiry date"] || "", transcript: `Typed in the app by ${who}` })])
    return { sent: 1, row: r.first }
  }
  if (tab === "Items") {
    if (!String(b.Item || "").trim()) throw new Error("Give the item a name.")
    const r = await append("Items", ITEM_COLS, [{ Item: b.Item, Unit: b.Unit || "piece", "Price (KSh)": Number(b["Price (KSh)"] || 0),
      "Days to deliver": Number(b["Days to deliver"] || 7), "Weight per unit (kg)": Number(b["Weight per unit (kg)"] || 0),
      "Waste type": b["Waste type"] || "general", "Other names": b["Other names"] || "" }])
    return { sent: 1, row: r.first }
  }
  throw new Error("Rows can only be added to Supplies and Items.")
}
