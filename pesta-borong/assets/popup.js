/* Pop-up for the main MyGrocer site, linking to the fair page.
   Add before </body> on mygrocer.com.my:
   <script src="FOLDER/assets/popup.js" defer></script>
   The link follows the folder this file sits in, so renaming the folder is safe.
   Shows once a day per visitor and stops by itself after the fair. */
(() => {
  const ENDS = '2027-01-04T00:00:00+08:00';
  const KEY = 'mygrocer.fair.popup';
  const page = new URL('../', document.currentScript.src).href;
  const today = new Date().toDateString();

  if (Date.now() >= Date.parse(ENDS)) return;
  try { if (localStorage.getItem(KEY) === today) return; } catch {}

  const TEXT = {
    ms: { title: 'Pesta Borong di Puchong', date: '2–3 Januari', body: 'Makanan disediakan. Hadiah di pintu. Diskaun hebat.', go: 'Main, dapat baucar', close: 'Tutup' },
    en: { title: 'Wholesale fair in Puchong', date: '2–3 January', body: 'Food provided. Door gifts. Big discounts.', go: 'Play for a voucher', close: 'Close' }
  };

  const css = document.createElement('style');
  css.textContent = `
.fair-pop{box-sizing:border-box;width:min(520px,calc(100vw - 32px));max-height:calc(100dvh - 32px);margin:auto;padding:40px 32px 28px;border:0;border-radius:0;background:#FFDE17;color:#5E2668;font:400 18px/1.6 "Noto Sans",system-ui,sans-serif;overflow:auto}
.fair-pop::backdrop{background:rgb(27 20 48/.7)}
.fair-pop h2{margin:0;font:800 clamp(26px,6vw,32px)/1.25 BioRhyme,Georgia,serif;letter-spacing:-.01em}
.fair-pop .d{margin:4px 0 16px;font:800 clamp(40px,11vw,60px)/1.1 BioRhyme,Georgia,serif;letter-spacing:-.02em;color:#863694}
.fair-pop p{margin:0 0 24px}
.fair-pop a,.fair-pop button{display:flex;align-items:center;justify-content:center;width:100%;min-height:56px;box-sizing:border-box;font:700 17px/24px "Noto Sans",system-ui,sans-serif;cursor:pointer}
.fair-pop a{background:#863694;color:#fff;text-decoration:none}
.fair-pop a:hover{background:#5E2668}
.fair-pop button{margin-top:8px;border:0;background:none;color:#5E2668;text-decoration:underline;text-underline-offset:5px}
.fair-pop :focus-visible{outline:3px solid #5E2668;outline-offset:3px}`;

  function show() {
    const t = TEXT[document.documentElement.lang === 'en' ? 'en' : 'ms'];
    const d = document.createElement('dialog');
    d.className = 'fair-pop';
    d.setAttribute('aria-labelledby', 'fairPopTitle');
    d.setAttribute('data-lenis-prevent', '');
    d.innerHTML = `<h2 id="fairPopTitle">${t.title}</h2><div class="d">${t.date}</div><p>${t.body}</p><a>${t.go}</a><button type="button">${t.close}</button>`;
    d.querySelector('a').href = page;
    d.querySelector('button').addEventListener('click', () => d.close());
    d.addEventListener('click', e => { if (e.target === d) d.close(); });
    d.addEventListener('close', () => d.remove());
    document.head.append(css);
    document.body.append(d);
    d.showModal();
    try { localStorage.setItem(KEY, today); } catch {}
  }
  setTimeout(show, 1500);
})();
