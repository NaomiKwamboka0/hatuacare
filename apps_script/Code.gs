/**
 * HatuaCare: the ward's Google Sheet is the database.
 *
 * Setup, once (5 minutes):
 * 1. In the sheet: Extensions → Apps Script. Paste this file. Save.
 * 2. Project Settings: time zone (GMT+03:00) Nairobi. Script properties: add HATUA_SECRET = any long random text.
 * 3. Deploy → New deployment → Web app. Execute as: Me. Who has access: Anyone. Copy the /exec link.
 * 3b. Optional: add TEAM_EMAILS = in-charge@…, matron@… (comma separated). Urgent alerts are emailed to them.
 * 4. Give the link and the secret to whoever runs HatuaCare (HATUA_SHEET_WEBHOOK, HATUA_SHEET_SECRET).
 *
 * HatuaCare adds rows to "Patients", "Supplies" and (when the in-charge adds an item in the app) "Items". Columns are matched by name,
 * so you can move them around. Don't rename them.
 */
const WRITABLE = ['Patients', 'Supplies', 'Items', 'Alerts'];
const READABLE = ['Patients', 'Supplies', 'Items'];
const DATE_COLS = { 'Time': 'yyyy-mm-dd hh:mm', 'Expiry date': 'yyyy-mm-dd' };

function ok_(s) {
  const secret = PropertiesService.getScriptProperties().getProperty('HATUA_SECRET');
  return secret && s === secret;
}

function doGet(e) {
  const p = e.parameter || {};
  if (!ok_(p.secret)) return json_({ ok: false, error: 'bad secret' });
  if (p.tab === '_meta') {  // tab ids, so the app can link to a tab or a row
    return json_({ ok: true, tabs: SpreadsheetApp.getActiveSpreadsheet().getSheets()
      .map(s => ({ name: s.getName(), gid: s.getSheetId() })) });
  }
  if (READABLE.indexOf(p.tab) < 0) return json_({ ok: false, error: 'unknown tab' });
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(p.tab);
  if (!sh || sh.getLastRow() < 2) return json_({ ok: true, rows: [] });
  const v = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getDisplayValues();
  const head = v[0];
  const rows = [];
  v.slice(1).forEach((r, i) => {
    if (!r.some(x => x !== '')) return;
    const o = Object.fromEntries(head.map((h, j) => [h, r[j]]));
    o._row = i + 2;  // sheet row number
    rows.push(o);
  });
  return json_({ ok: true, rows: rows });
}

function doPost(e) {
  const body = JSON.parse(e.postData.contents);
  if (!ok_(body.secret)) return json_({ ok: false, error: 'bad secret' });
  if (WRITABLE.indexOf(body.tab) < 0) return json_({ ok: false, error: 'tab is read-only' });
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(body.tab);
  if (!sh) {
    sh = ss.insertSheet(body.tab);
    sh.appendRow(body.columns);
    sh.setFrozenRows(1);
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
    const out = body.rows.map(r => head.map(h => {
      const i = body.columns.indexOf(h);
      const val = i < 0 ? '' : r[i];
      return DATE_COLS[h] && val ? new Date(val) : val;   // real dates, so the Stock tab can count by day
    }));
    if (!out.length) return json_({ ok: true, added: 0 });
    const first = sh.getLastRow() + 1;
    sh.getRange(first, 1, out.length, head.length).setValues(out);
    head.forEach((h, c) => {
      if (DATE_COLS[h]) sh.getRange(first, c + 1, out.length, 1).setNumberFormat(DATE_COLS[h]);
    });
    if (body.tab === 'Alerts') emailTeam_(body.rows, body.columns);
    return json_({ ok: true, added: out.length });
  } finally {
    lock.releaseLock();
  }
}

/** Urgent alerts also go to the team by email (TEAM_EMAILS script property). */
function emailTeam_(rows, cols) {
  const to = PropertiesService.getScriptProperties().getProperty('TEAM_EMAILS');
  if (!to) return;
  const col = n => cols.indexOf(n);
  rows.forEach(r => {
    MailApp.sendEmail({
      to: to,
      subject: 'HatuaCare: ' + r[col('Alert')],
      body: r[col('Alert')] + '\n\nWho: ' + r[col('Who')] + '\nWhat to do: ' + r[col('What to do')] +
            '\nWhy: ' + r[col('Why')] + '\n\nOpen the ward sheet: ' + SpreadsheetApp.getActiveSpreadsheet().getUrl(),
    });
  });
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
