// Sends the sign-in codes and the admin's Yes / No email through a free email service.
// Tried in order, first one with a key wins:
//   Brevo  (BREVO_API_KEY)  free: 300 emails a day, no domain needed, just confirm the sender address
//   Resend (RESEND_API_KEY) free: 100 a day; without your own domain it only delivers to your own address
// If neither is set, the Google Sheet's Apps Script sends them (Gmail, about 100 a day).

export type Mail = { to: string; toName?: string; subject: string; html: string; text: string }

const sender = () => process.env.MAIL_FROM || process.env.HATUA_ADMIN_EMAIL || ""
const senderName = () => process.env.MAIL_FROM_NAME || "HatuaCare"

export const mailReady = () => Boolean(process.env.BREVO_API_KEY || process.env.RESEND_API_KEY)

export async function sendMail(m: Mail): Promise<string> {
  if (process.env.BREVO_API_KEY && !sender()) console.error("[HatuaCare] Brevo needs MAIL_FROM (or HATUA_ADMIN_EMAIL) as the sender address.")
  else if (process.env.BREVO_API_KEY) {
    const r = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": process.env.BREVO_API_KEY, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ sender: { email: sender(), name: senderName() }, to: [{ email: m.to, name: m.toName || undefined }],
                             subject: m.subject, htmlContent: m.html, textContent: m.text }),
    })
    if (r.ok) return "brevo"
    console.error("[HatuaCare] Brevo:", r.status, await r.text())
  }
  if (process.env.RESEND_API_KEY) {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({ from: `${senderName()} <${process.env.MAIL_FROM || "onboarding@resend.dev"}>`, to: [m.to],
                             subject: m.subject, html: m.html, text: m.text }),
    })
    if (r.ok) return "resend"
    console.error("[HatuaCare] Resend:", r.status, await r.text())
  }
  return ""
}

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!)
const card = (inner: string) =>
  `<div style="font-family:Arial,sans-serif;max-width:440px;margin:auto;padding:24px;border:1px solid #E0E7FF;border-radius:14px">
   <div style="font-weight:bold;color:#3730A3;font-size:18px;margin-bottom:12px">HatuaCare</div>${inner}</div>`

export function codeMail(to: string, name: string, code: string): Mail {
  const hi = name ? `Hi ${esc(name)},` : "Hi,"
  return {
    to, toName: name, subject: `${code} is your HatuaCare code`,
    text: `${hi.replace(/&\w+;/g, "")}\n\nYour HatuaCare sign-in code is ${code}. It works once and expires in 60 seconds. Don't share it.`,
    html: card(`<p>${hi}</p><p>Your sign-in code:</p>
      <div style="font-size:32px;letter-spacing:8px;font-weight:bold;color:#3730A3;background:#EEF2FF;padding:14px;text-align:center;border-radius:10px">${code}</div>
      <p style="color:#6B7280;font-size:13px">It works once and expires in 60 seconds. Don't share it with anyone.</p>`),
  }
}

export function adminMail(admin: string, who: { email: string; name?: string; role?: string; at: string }, yes: string, no: string): Mail {
  const label = `${esc(who.name || who.email)}${who.role ? ` (${esc(who.role)})` : ""}`
  return {
    to: admin, subject: `Unblock ${who.name || who.email} on HatuaCare?`,
    text: `${who.name || who.email} <${who.email}> typed three wrong codes at ${who.at}. Sign-in is paused for 15 minutes.\n\nLet them back in now: ${yes}\nKeep them out (and sign them out everywhere): ${no}`,
    html: card(`<p><b>${label}</b> typed three wrong sign-in codes at ${esc(who.at)}. Sign-in is paused for 15 minutes.</p>
      <p style="color:#6B7280;font-size:13px">${esc(who.email)}</p><p>Let them back in now? If this wasn't them, choose No: it keeps them out and signs them out on every phone.</p>
      <a href="${yes}" style="display:inline-block;background:#3730A3;color:#fff;padding:10px 22px;border-radius:8px;text-decoration:none;margin-right:8px">Yes, unblock</a>
      <a href="${no}" style="display:inline-block;background:#fff;color:#B91C1C;border:1px solid #FCA5A5;padding:10px 22px;border-radius:8px;text-decoration:none">No, keep blocked</a>`),
  }
}
