/**
 * HatuaCare: Google Sheets as the ward database.
 *
 * Setup (5 minutes):
 * 1. Open the ward's sheet (the HatuaCare Ward Database template, or HATUA MAPPINGS)
 *    → Extensions → Apps Script. Paste this file. Save.
 * 2. Project Settings → Script properties → add HATUA_SECRET = any long random text.
 * 2b. File → Settings → time zone: (GMT+03:00) Nairobi, so note times are local.
 * 3. Run setup() once from the editor (it creates any missing tabs and headers).
 * 4. Deploy → New deployment → Web app. Execute as: Me. Who has access: Anyone.
 * 5. Put the /exec URL in HATUA_SHEET_WEBHOOK and the secret in HATUA_SHEET_SECRET.
 *
 * Tabs:
 *   Ward_Notes    approved patient notes        (HatuaCare appends)
 *   Stock_Ledger  approved supply events        (HatuaCare appends)
 *   Stock_Items   item list, lead time, cost    (the in-charge edits)
 */
const WRITABLE = ['Ward_Notes', 'Stock_Ledger'];
const READABLE = ['Ward_Notes', 'Stock_Ledger', 'Stock_Items'];

function checkSecret_(s) {
  const secret = PropertiesService.getScriptProperties().getProperty('HATUA_SECRET');
  return secret && s === secret;
}

/** GET ?tab=Stock_Items&secret=… → { ok, rows: [{col: value}, …] } */
function doGet(e) {
  const p = e.parameter || {};
  if (!checkSecret_(p.secret)) return json_({ ok: false, error: 'bad secret' });
  if (READABLE.indexOf(p.tab) < 0) return json_({ ok: false, error: 'unknown tab' });
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(p.tab);
  if (!sh || sh.getLastRow() < 2) return json_({ ok: true, rows: [] });
  const values = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getDisplayValues();
  const head = values[0];
  const rows = values.slice(1)
    .filter(r => r.some(v => v !== ''))
    .map(r => Object.fromEntries(head.map((h, i) => [h, r[i]])));
  return json_({ ok: true, rows: rows });
}

/** POST { secret, tab, columns, rows: [[…], …] } → appends rows */
function doPost(e) {
  const body = JSON.parse(e.postData.contents);
  if (!checkSecret_(body.secret)) return json_({ ok: false, error: 'bad secret' });
  const tab = body.tab || 'Ward_Notes';
  if (WRITABLE.indexOf(tab) < 0) return json_({ ok: false, error: 'tab is read-only' });
  const sh = sheet_(tab, body.columns);
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    // write by header name, so the in-charge can reorder or add columns safely
    const head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
    // timestamps and expiry dates go in as real dates, so the formula tabs can compare them
    const DATES = ['recorded_at', 'batch_expiry'];
    const out = body.rows.map(r => head.map(h => {
      const i = body.columns.indexOf(h);
      const v = i < 0 ? '' : r[i];
      return DATES.indexOf(h) >= 0 && v ? new Date(v) : v;
    }));
    if (out.length) {
      const first = sh.getLastRow() + 1;
      sh.getRange(first, 1, out.length, head.length).setValues(out);
      DATES.forEach(d => {
        const c = head.indexOf(d);
        if (c >= 0) sh.getRange(first, c + 1, out.length, 1)
          .setNumberFormat(d === 'recorded_at' ? 'yyyy-mm-dd hh:mm' : 'yyyy-mm-dd');
      });
    }
  } finally {
    lock.releaseLock();
  }
  return json_({ ok: true, added: body.rows.length });
}

function sheet_(name, columns) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  if (sh.getLastRow() === 0 && columns) {
    sh.appendRow(columns);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, columns.length).setFontWeight('bold');
  }
  return sh;
}

function setup() {
  sheet_('Ward_Notes', ['recorded_at', 'approved_by_role', 'facility', 'ward', 'bed', 'patient_ref', 'event',
    'temp_c', 'bp_systolic', 'bp_diastolic', 'pulse_bpm', 'resp_rate', 'spo2_pct', 'pain_score',
    'blood_sugar_mmol', 'weight_kg', 'urine_ml', 'fetal_heart_bpm', 'cervix_cm', 'contractions_per_10min',
    'alert', 'news_score', 'flags', 'medications', 'notes', 'transcript']);
  sheet_('Stock_Ledger', ['recorded_at', 'approved_by_role', 'facility', 'ward', 'item_id', 'item', 'event',
    'qty', 'unit', 'batch_expiry', 'transcript']);
  sheet_('Stock_Items', ['item_id', 'item', 'unit', 'aliases', 'lead_time_days', 'safety_days', 'max_days',
    'unit_cost_ksh', 'unit_weight_kg', 'waste_stream']);
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
