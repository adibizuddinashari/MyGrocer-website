/* Settings to change without touching the rest of the site.
   Every offer figure here is a proposal until the client approves it. */
window.FAIR = {
  // Name under the MyGrocer logo: "Plus", "XL", "BB", or "" for the logo alone.
  // To compare them without editing, add ?nama=plus, ?nama=xl or ?nama=bb to the address.
  tag: "Plus",

  // Game
  seconds: 10,        // how long one round lasts
  ringgitPerNote: 1,  // RM per note caught
  maxVoucher: 20,     // highest voucher, in RM
  exampleStock: 100,  // stock used in the "Bos bayar" sum, in RM

  // Sign-up. Empty = demo mode: the flow works but nothing is sent or saved.
  // Otherwise a URL that accepts a JSON POST and answers 2xx,
  // optionally with {"code": "P014"} to print on the pass.
  formEndpoint: "https://script.google.com/macros/s/AKfycbwkTg1TjnzBIZgrCmyR7iPCR-gvc6EM6eq4H5gJulf79KrmTMBlOKmNEjrPg60JC93M/exec"
};
