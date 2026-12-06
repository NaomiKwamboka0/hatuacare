/**
 * HatuaCare: the ward's Google Sheet is the database, the postman and the doorman.
 *
 * Setup, once (5 minutes):
 * 1. In the sheet: Extensions → Apps Script. Paste this file. Save.
 * 2. Project Settings: time zone (GMT+03:00) Nairobi. Script properties:
 *      HATUA_SECRET = any long random text (give the same text to HatuaCare)
 *      ADMIN_EMAIL  = you@example.com  (who decides on blocked users)
 *      TEAM_EMAILS  = in-charge@…, matron@…  (optional: urgent alerts are emailed here)
 * 2b. Run setup() once (pick it in the toolbar, press Run). It makes the Users tab with you as admin,
 *     and makes HATUA_SECRET for you if it isn't there yet (the log shows it). Then run selfTest().
 *     Add a row for each nurse who should sign in: name and email (phone only if you want SMS codes).
 * 3. Deploy → New deployment → Web app. Execute as: Me. Who has access: Anyone. Copy the /exec link.
 *    Google asks you to allow "send email as you" once. That's for the codes and alerts.
 * 4. Give the link and the secret to whoever runs HatuaCare (HATUA_SHEET_WEBHOOK, HATUA_SHEET_SECRET).
 *
 * HatuaCare adds rows to Patients, Supplies, Items, Alerts and the Kardex tabs (Patient list, Shift notes), reads Users, and asks this script to
 * email sign-in codes and to ask the admin about blocked users. Columns are matched by name.
 */
const WRITABLE = ['Patients', 'Supplies', 'Items', 'Alerts', 'Patient list', 'Shift notes'];
const READABLE = ['Patients', 'Supplies', 'Items', 'Users', 'Patient list', 'Shift notes'];
const DATE_COLS = { 'Time': 'yyyy-mm-dd hh:mm', 'Expiry date': 'yyyy-mm-dd' };
const INK = '#3730A3';   // HatuaCare indigo

function prop_(k) { return PropertiesService.getScriptProperties().getProperty(k); }
function ok_(s) { const secret = prop_('HATUA_SECRET'); return secret && s === secret; }

// doGet and doPost answer the web app link. Pressing Run on them in the editor gives them no request,
// so they explain that instead of failing. To check the script from the editor, run selfTest().
const NOT_FROM_EDITOR = 'doGet and doPost run when the web app link is opened, not from the Run button. ' +
  'In the editor, run setup() and then selfTest() instead.';

function doGet(e) {
  if (!e || !e.parameter) { Logger.log(NOT_FROM_EDITOR); return json_({ ok: false, error: NOT_FROM_EDITOR }); }
  const p = e.parameter;
  if (p.action === 'decide') return decide_(p.token, p.choice);   // admin clicked Yes / No in the email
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
    if (p.tab === 'Users') delete o.Token;   // the unblock token never leaves the sheet
    o._row = i + 2;
    rows.push(o);
  });
  return json_({ ok: true, rows: rows });
}

function doPost(e) {
  if (!e || !e.postData) { Logger.log(NOT_FROM_EDITOR); return json_({ ok: false, error: NOT_FROM_EDITOR }); }
  let body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'the request was not JSON' }); }
  if (!ok_(body.secret)) return json_({ ok: false, error: 'bad secret' });
  if (body.action === 'send_code') return json_(sendCode_(body));
  if (body.action === 'ask_admin') return json_(askAdmin_(body));
  if (body.action === 'set_user') return json_(setUser_(body.email, body.status, body.token));
  if (WRITABLE.indexOf(body.tab) < 0) return json_({ ok: false, error: 'tab is read-only' });
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(body.tab);
  if (!sh) {
    sh = ss.insertSheet(body.tab);
    sh.appendRow(body.columns);
    sh.setFrozenRows(1);
    // A signed note is never changed: anyone editing a Shift notes cell is warned first. Corrections are new notes.
    if (body.tab === 'Shift notes') sh.protect().setDescription('HatuaCare shift notes: add a correction instead of editing').setWarningOnly(true);
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    let head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
    // New columns (like Patient name and Patient ID) are added at the end of an older sheet, never dropped.
    const missing = body.columns.filter(c => head.indexOf(c) < 0);
    if (missing.length) {
      sh.getRange(1, head.length + 1, 1, missing.length).setValues([missing]);
      head = head.concat(missing);
    }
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
    return json_({ ok: true, added: out.length, first: first });   // first = sheet row number of the new row
  } finally {
    lock.releaseLock();
  }
}

/* ---------------------------------------------------------------- sign-in */

/** Run once from the editor: settings, the Users tab with the admin as the first user, and the tabs HatuaCare writes to. */
function setup() {
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('ADMIN_EMAIL')) props.setProperty('ADMIN_EMAIL', Session.getEffectiveUser().getEmail() || '');
  let made = false;
  if (!props.getProperty('HATUA_SECRET')) {
    props.setProperty('HATUA_SECRET', Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, ''));
    made = true;
  }
  const sh = usersSheet_();
  if (sh.getLastRow() < 2) {
    sh.appendRow(['Admin', '', prop_('ADMIN_EMAIL'), 'Admin', 'Active', 'Email', '', '', '']);   // signs in with this email
  }
  sh.getRange('B:B').setNumberFormat('@');   // keep phone numbers as text (+2547…)
  Logger.log('Admin: ' + prop_('ADMIN_EMAIL'));
  Logger.log((made ? 'Made a new HATUA_SECRET. ' : 'HATUA_SECRET was already set. ') +
    'Copy it from Project Settings → Script properties into Vercel as HATUA_SHEET_SECRET. Never paste it in a chat or a public file.');
  Logger.log('Next: run selfTest(), then Deploy → New deployment → Web app (Execute as: Me, Who has access: Anyone).');
}

/** Run from the editor to check the script without the app. It reads every tab, checks the secret,
 *  and writes one test row to Alerts, then deletes it. Nothing else in the sheet changes. */
function selfTest() {
  const results = [];
  const check = (name, pass, detail) => { results.push((pass ? 'PASS  ' : 'FAIL  ') + name + (detail ? ': ' + detail : '')); };
  const secret = prop_('HATUA_SECRET');
  check('HATUA_SECRET is set', !!secret, secret ? '' : 'run setup() first');
  check('ADMIN_EMAIL is set', !!prop_('ADMIN_EMAIL'), prop_('ADMIN_EMAIL') || 'run setup() first');
  const read = (params) => JSON.parse(doGet({ parameter: params }).getContent());
  check('Run button explains itself', JSON.parse(doGet().getContent()).ok === false);
  check('Wrong secret is refused', read({ secret: 'wrong', tab: 'Patients' }).error === 'bad secret');
  if (secret) {
    const meta = read({ secret: secret, tab: '_meta' });
    check('Tab list', meta.ok, (meta.tabs || []).map(t => t.name).join(', '));
    READABLE.forEach(tab => {
      const r = read({ secret: secret, tab: tab });
      check('Read ' + tab, r.ok, r.ok ? r.rows.length + ' rows' : r.error);
    });
    const users = read({ secret: secret, tab: 'Users' });
    check('Users never show the unblock token', users.ok && users.rows.every(u => !('Token' in u)));
    const post = (body) => JSON.parse(doPost({ postData: { contents: JSON.stringify(body) } }).getContent());
    check('Write with wrong secret is refused', post({ secret: 'wrong', tab: 'Alerts', columns: ['Time'], rows: [['x']] }).ok === false);
    check('Users tab cannot be written by the app', post({ secret: secret, tab: 'Users', columns: ['Name'], rows: [['x']] }).ok === false);
    const cols = ['Time', 'Level', 'Alert', 'Who', 'What to do', 'Why'];
    const w = post({ secret: secret, tab: 'Alerts', columns: cols,
      rows: [[Utilities.formatDate(new Date(), 'Africa/Nairobi', 'yyyy-MM-dd HH:mm'), 'info', 'selfTest row, deleted straight away', '', '', '']] });
    check('Write a row to Alerts', w.ok === true, w.ok ? 'row ' + w.first : (w.error || ''));
    if (w.ok && w.first) {
      const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Alerts');
      const text = sh.getRange(w.first, cols.indexOf('Alert') + 1).getValue();
      check('The row landed under the right heading', text === 'selfTest row, deleted straight away');
      if (text === 'selfTest row, deleted straight away') sh.deleteRow(w.first);
    }
  }
  const failed = results.filter(r => r.indexOf('FAIL') === 0).length;
  results.push(failed ? failed + ' check(s) failed.' : 'All checks passed. Deploy the web app next.');
  Logger.log(results.join('\n'));
  return results;
}

function card_(title, inner) {
  return '<div style="font-family:Arial,sans-serif;background:#f5f5fa;padding:24px">' +
    '<div style="max-width:440px;margin:auto;background:#fff;border-radius:14px;padding:28px;border:1px solid #e4e4ee">' +
    '<div style="font-weight:bold;color:' + INK + ';font-size:15px;margin-bottom:14px">HatuaCare</div>' +
    '<div style="font-size:19px;font-weight:bold;color:#1d1d2b;margin-bottom:10px">' + title + '</div>' +
    inner + '</div></div>';
}

function sendCode_(b) {
  const code = String(b.code).replace(/\D/g, '');
  MailApp.sendEmail({
    to: b.email,
    subject: 'Your HatuaCare code: ' + code,
    body: 'Your HatuaCare sign-in code is ' + code + '. It works once and expires in 60 seconds. Don\'t share it.',
    htmlBody: card_('Your sign-in code',
      '<p style="color:#555;margin:0 0 16px">Hi ' + (b.name || '') + ', type this in HatuaCare. It works once and expires in <b>60 seconds</b>.</p>' +
      '<div style="font-size:34px;letter-spacing:10px;font-weight:bold;color:' + INK + ';background:#eef0ff;border-radius:10px;padding:14px;text-align:center">' + code + '</div>' +
      '<p style="color:#888;font-size:12px;margin-top:16px">Didn\'t ask for this? Ignore it. Nobody can sign in without the code.</p>'),
  });
  return { ok: true };
}

function usersSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName('Users');
  if (!sh) {
    sh = ss.insertSheet('Users');
    sh.appendRow(['Name', 'Phone', 'Email', 'Role', 'Status', 'Code by', 'Blocked at', 'Decided', 'Token']);
    sh.setFrozenRows(1);
  }
  return sh;
}

function digits_(p) {
  let d = String(p || '').replace(/\D/g, '');
  if (d.length === 10 && d[0] === '0') d = '254' + d.slice(1);
  if (d.length === 9) d = '254' + d;
  return d;
}

function setUser_(email, status, token) {
  const sh = usersSheet_();
  const v = sh.getDataRange().getValues();
  const h = v[0];
  const c = n => h.indexOf(n) + 1;
  for (let i = 1; i < v.length; i++) {
    if (String(v[i][c('Email') - 1]).trim().toLowerCase() === String(email).trim().toLowerCase()) {
      sh.getRange(i + 1, c('Status')).setValue(status);
      sh.getRange(i + 1, c('Token')).setValue(token || '');
      if (status === 'Blocked') sh.getRange(i + 1, c('Blocked at')).setValue(new Date());
      return { ok: true };
    }
  }
  return { ok: false, error: 'no such user' };
}

function askAdmin_(b) {
  // lock_only: HatuaCare paused sign-in for 15 minutes and decides Yes / No itself, so the Users row stays Active.
  if (!b.lock_only) setUser_(b.email, 'Blocked', b.token);
  const admin = prop_('ADMIN_EMAIL') || b.admin;
  const url = b.decide_url || ScriptApp.getService().getUrl();
  const sep = b.decide_url ? '?' : '?action=decide&';
  const btn = (label, choice, bg, fg) =>
    '<a href="' + url + sep + 'choice=' + choice + '&token=' + encodeURIComponent(b.token) + '" ' +
    'style="display:inline-block;padding:12px 22px;border-radius:10px;font-weight:bold;text-decoration:none;margin-right:8px;background:' + bg + ';color:' + fg + '">' + label + '</a>';
  MailApp.sendEmail({
    to: admin,
    subject: 'HatuaCare: unblock ' + (b.name || b.email) + '?',
    body: (b.name || b.email) + ' typed a wrong code three times at ' + b.at + (b.lock_only ? '. Sign-in is paused for 15 minutes.\n\n' : ' and is blocked.\n\n') +
          'Yes, unblock: ' + url + sep + 'choice=yes&token=' + b.token + '\n' +
          'No, keep blocked: ' + url + sep + 'choice=no&token=' + b.token,
    htmlBody: card_('Unblock ' + (b.name || 'this person') + '?',
      '<p style="color:#555;margin:0 0 6px"><b>' + (b.name || '') + '</b> ' + (b.role ? '(' + b.role + ') ' : '') +
      'typed a wrong code three times' + (b.lock_only ? '. Sign-in is paused for 15 minutes.' : ' and is now blocked.') + '</p>' +
      '<p style="color:#888;font-size:13px;margin:0 0 20px">' + b.email + ' · ' + b.at + '</p>' +
      btn('Yes, let them back in', 'yes', INK, '#ffffff') + btn('No, keep blocked', 'no', '#f1f1f6', '#1d1d2b') +
      '<p style="color:#888;font-size:12px;margin-top:20px">If this wasn\'t them, choose No and check who has their phone.</p>'),
  });
  return { ok: true };
}

function decide_(token, choice) {
  const sh = usersSheet_();
  const v = sh.getDataRange().getValues();
  const h = v[0];
  const c = n => h.indexOf(n);
  for (let i = 1; i < v.length; i++) {
    if (token && v[i][c('Token')] === token) {
      const yes = choice === 'yes';
      sh.getRange(i + 1, c('Status') + 1).setValue(yes ? 'Active' : 'Blocked');
      sh.getRange(i + 1, c('Decided') + 1).setValue((yes ? 'Unblocked ' : 'Kept blocked ') + Utilities.formatDate(new Date(), 'Africa/Nairobi', 'd MMM, HH:mm'));
      sh.getRange(i + 1, c('Token') + 1).setValue('');
      const name = v[i][c('Name')];
      if (yes && v[i][c('Email')]) {
        MailApp.sendEmail({ to: v[i][c('Email')], subject: 'You can sign in to HatuaCare again',
          htmlBody: card_('You\'re unblocked', '<p style="color:#555">The admin has let you back in. Ask for a new code and sign in.</p>') });
      }
      return page_(yes ? name + ' can sign in again' : name + ' stays blocked',
        yes ? 'They\'ve been emailed. They can ask for a new code now.' : 'Nothing changes. You can unblock them later in the Users tab by setting Status to Active.');
    }
  }
  return page_('This link has already been used', 'Each Yes / No link works once. Check the Users tab to see the current status.');
}

function page_(title, text) {
  return HtmlService.createHtmlOutput(card_(title, '<p style="color:#555">' + text + '</p>'))
    .setTitle('HatuaCare').addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/* ---------------------------------------------------------------- alerts */

/** Urgent alerts also go to the team by email (TEAM_EMAILS script property). */
function emailTeam_(rows, cols) {
  const to = prop_('TEAM_EMAILS');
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
