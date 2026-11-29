/**
 * HatuaCare → HATUA MAPPINGS sheet.
 *
 * 1. Open the HATUA MAPPINGS sheet → Extensions → Apps Script. Paste this file.
 * 2. Project Settings → Script properties → add HATUA_SECRET = any long random text.
 * 3. Deploy → New deployment → Web app. Execute as: Me. Who has access: Anyone.
 * 4. Copy the /exec URL into HATUA_SHEET_WEBHOOK and the secret into HATUA_SHEET_SECRET.
 *
 * Every approved note lands as one row in the "HatuaCare_Ward_Notes" tab,
 * so the ward in-charge can watch notes arrive live.
 */
const TAB = 'HatuaCare_Ward_Notes';

function doPost(e) {
  const body = JSON.parse(e.postData.contents);
  const secret = PropertiesService.getScriptProperties().getProperty('HATUA_SECRET');
  if (!secret || body.secret !== secret) {
    return json_({ ok: false, error: 'bad secret' });
  }
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(TAB);
  if (!sh) {
    sh = ss.insertSheet(TAB);
  }
  if (sh.getLastRow() === 0) {
    sh.appendRow(body.columns);
    sh.setFrozenRows(1);
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (body.rows.length) {
      sh.getRange(sh.getLastRow() + 1, 1, body.rows.length, body.rows[0].length).setValues(body.rows);
    }
  } finally {
    lock.releaseLock();
  }
  return json_({ ok: true, added: body.rows.length });
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
