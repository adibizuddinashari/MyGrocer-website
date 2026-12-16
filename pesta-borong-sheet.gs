/* Receives the Pesta Borong sign-up forms and adds one row per sign-up
   to "MyGrocer Form Sheet" (Sheet1). Columns:
   Masa | Borang | Kod pas | Nama | WhatsApp | E-mel | Niaga | Baucar (RM)

   Set up once, signed in to the MyGrocer Google account:
   1. Open the sheet > Extensions > Apps Script. Replace the code with this file. Save.
   2. Deploy > New deployment > type "Web app".
      Execute as: Me.  Who has access: Anyone.  Deploy, and allow access.
   3. Copy the Web app URL (ends in /exec) into formEndpoint in assets/config.js.
   After changing this code, use Deploy > Manage deployments > Edit > New version,
   so the URL stays the same.

   Kept outside pesta-borong/ so the deploy does not copy it to the server. */

const SHEET = 'Sheet1';

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const d = JSON.parse(e.postData.contents || '{}');
    const sheet = SpreadsheetApp.getActive().getSheetByName(SHEET);

    // One voucher per WhatsApp number. A number already in the sheet gets its old pass back:
    // its first voucher stays, unless it signed up without one (then this voucher is added).
    const phone = normalise(d.whatsapp);
    const last = sheet.getLastRow();
    if (phone && last > 1) {
      const rows = sheet.getRange(2, 1, last - 1, 8).getValues();
      for (let i = 0; i < rows.length; i++) {
        if (normalise(rows[i][4]) !== phone) continue;
        let voucher = Number(rows[i][7]) || 0;
        if (!voucher && Number(d.baucar) > 0) {
          voucher = Number(d.baucar);
          sheet.getRange(i + 2, 8).setValue(voucher);
        }
        return reply({ ok: true, code: rows[i][2], baucar: voucher, existing: true });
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
      Number(d.baucar) || 0
    ]);
    return reply({ ok: true, code: code, baucar: Number(d.baucar) || 0 });
  } catch (err) {
    return reply({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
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
