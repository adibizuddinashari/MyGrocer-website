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
    const code = 'P' + String(sheet.getLastRow()).padStart(3, '0'); // row 2 = P001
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
    return reply({ ok: true, code: code });
  } catch (err) {
    return reply({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
