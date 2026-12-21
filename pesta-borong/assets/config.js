/* Settings to change without touching the rest of the site.
   Every offer figure here is a proposal until the client approves it. */
window.FAIR = {
  // Name under the MyGrocer logo: "Plus", "XL", "BB", or "" for the logo alone.
  // To compare them without editing, add ?nama=plus, ?nama=xl or ?nama=bb to the address.
  tag: "",

  // Game
  seconds: 10,        // how long one round lasts
  ringgitPerNote: 1,  // RM per note caught
  maxVoucher: 30,     // highest voucher, in RM. Keep MAX_VOUCHER in pesta-borong-sheet.gs the same:
                      // that script has the final say, so a hacked page cannot save more.
  exampleStock: 100,  // stock used in the "Bos bayar" sum, in RM

  // Voucher validity: this many days, counted from the day it is saved, or from the
  // first day of the fair if it is saved before then. Same two values in the sheet script.
  voucherDays: 7,
  voucherFrom: "2027-01-02",

  // Sign-up. Empty = demo mode: the flow works but nothing is sent or saved.
  // Otherwise a URL that accepts a JSON POST and answers 2xx,
  // optionally with {"code": "P014"} to print on the pass.
  formEndpoint: "https://script.google.com/macros/s/AKfycby4Q9EUjO-7-A-WLhKqo1yNOr_tSwVkYTht0k9PdsZNOLTHk5PrSZAYlQKMGkRC9B1M/exec"
};
