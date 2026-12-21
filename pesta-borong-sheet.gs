/* Receives the Pesta Borong sign-up forms and adds one row per sign-up
   to "MyGrocer Form Sheet" (Sheet1). Columns:
   Masa | Borang | Kod pas | Nama | WhatsApp | E-mel | Niaga | Baucar (RM) | Sah hingga

   Set up once, signed in to the MyGrocer Google account:
   1. Open the sheet > Extensions > Apps Script. Replace the code with this file. Save.
   2. Deploy > New deployment > type "Web app".
      Execute as: Me.  Who has access: Anyone.  Deploy, and allow access.
   3. Copy the Web app URL (ends in /exec) into formEndpoint in assets/config.js.
   After changing this code, use Deploy > Manage deployments > Edit > New version,
   so the URL stays the same.

   Kept outside pesta-borong/ so the deploy does not copy it to the server. */

const SHEET = 'Sheet1';

// Keep these the same as maxVoucher, voucherDays and voucherFrom in assets/config.js.
// The limit here is the one that counts: whatever a page sends, no row goes above it.
const MAX_VOUCHER = 30;
const VOUCHER_DAYS = 7;
const VOUCHER_FROM = '2027-01-02T00:00:00+08:00';
const SEND_EMAIL = true; // e-mails the voucher to the member. Free Google accounts: about 100 a day.

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const d = JSON.parse(e.postData.contents || '{}');
    const sheet = SpreadsheetApp.getActive().getSheetByName(SHEET);

    // One voucher per WhatsApp number. A number already in the sheet gets its old pass back:
    // its first voucher stays, unless it signed up without one (then this voucher is added).
    const phone = normalise(d.whatsapp);
    if (!/^01\d{8,9}$/.test(phone)) return reply({ ok: false, error: 'whatsapp' });
    const won = Math.min(MAX_VOUCHER, Math.max(0, Math.floor(Number(d.baucar) || 0)));
    const until = lastDay();
    const last = sheet.getLastRow();
    if (phone && last > 1) {
      const rows = sheet.getRange(2, 1, last - 1, 9).getValues();
      for (let i = 0; i < rows.length; i++) {
        if (normalise(rows[i][4]) !== phone) continue;
        let voucher = Math.min(MAX_VOUCHER, Number(rows[i][7]) || 0);
        let sah = rows[i][8] || until;
        if (!voucher && won) {
          voucher = won;
          sah = until;
          sheet.getRange(i + 2, 8, 1, 2).setValues([[voucher, sah]]);
          sendVoucher(d.emel, voucher, rows[i][2], sah);
        }
        return reply({ ok: true, code: rows[i][2], baucar: voucher, sah: new Date(sah).toISOString(), existing: true });
      }
    }

    const code = 'P' + String(last).padStart(3, '0'); // row 2 = P001
    // A leading apostrophe stops Sheets reading phone numbers as numbers or formulas
    const text = v => "'" + String(v || '').slice(0, 200);
    sheet.appendRow([
      new Date(),
      d.borang === 'daftar' ? 'Daftar' : 'Baucar',
      code,
      text(d.nama),
      text(d.whatsapp),
      text(d.emel),
      text(d.niaga),
      won,
      won ? until : ''
    ]);
    if (won) sendVoucher(d.emel, won, code, until);
    return reply({ ok: true, code: code, baucar: won, sah: until.toISOString() });
  } catch (err) {
    return reply({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

// Seven days from today, or from the first day of the fair if that is later
function lastDay() {
  const from = Math.max(Date.now(), Date.parse(VOUCHER_FROM));
  return new Date(from + (VOUCHER_DAYS - 1) * 864e5);
}

// A failed e-mail never blocks the sign-up: the voucher is already in the sheet
function sendVoucher(to, voucher, code, until) {
  if (!SEND_EMAIL || !/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(String(to || ''))) return;
  try {
    const day = Utilities.formatDate(new Date(until), 'Asia/Kuala_Lumpur', 'd/M/yyyy');
    MailApp.sendEmail({
      to: String(to),
      name: 'MyGrocer',
      subject: 'Baucar RM' + voucher + ' bos dari MyGrocer',
      body: 'Hi Bos!\n\nBaucar: RM' + voucher + '\nKod pas: ' + code + '\nSah hingga: ' + day +
        '\n\nGuna di gudang MyGrocer, No. 19, Jalan PP 11/4, Alam Perdana Industrial Park, 47130 Puchong. ' +
        'Beritahu nombor WhatsApp bos di kaunter.\n\nJumpa di Pesta Borong, 2–3 Januari 2027!'
    });
  } catch (err) {
    console.error(err);
  }
}

// 012-345 6789, +60123456789 and 60123456789 all become 0123456789
function normalise(v) {
  let n = String(v || '').replace(/\D/g, '');
  if (n.startsWith('60')) n = '0' + n.slice(2);
  return n;
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
