/* Pop-up for the main MyGrocer site, linking to the fair page.
   Add before </body> on mygrocer.com.my:
   <script src="FOLDER/assets/popup.js" defer></script>
   The link follows the folder this file sits in, so renaming the folder is safe.
   Shows on every visit and refresh, and stops by itself after the fair. */
(() => {
  const ENDS = '2027-01-04T00:00:00+08:00';
  const page = new URL('../', document.currentScript.src).href;
  const mast = new URL('img/masthead-2027.webp', document.currentScript.src).href;

  if (Date.now() >= Date.parse(ENDS)) return;

  const TEXT = {
    ms: { title: 'Pesta Borong di Puchong', date: '2–3 Januari 2027', offer: 'Borong dulu, bayar kemudian. Diskaun 30% semua item, sehingga RM150 setiap transaksi.', go: 'Lihat tawaran Pesta Borong', close: 'Tutup' },
    en: { title: 'Pesta Borong in Puchong', date: '2–3 January 2027', offer: 'Shop wholesale now, pay later. 30% off every item, up to RM150 per transaction.', go: 'See the Pesta Borong offer', close: 'Close' }
  };

  const css = document.createElement('style');
  css.textContent = `
.fair-pop{box-sizing:border-box;width:min(520px,calc(100vw - 32px));max-height:calc(100dvh - 32px);margin:auto;padding:40px 32px 36px;text-align:center;border:0;border-radius:0;background:#FFDE17;color:#5E2668;font:400 18px/1.6 "Noto Sans",system-ui,sans-serif;overflow:auto}
.fair-pop::backdrop{background:rgb(27 20 48/.7)}
.fair-pop h2{margin:0 auto;width:min(443px,100%)}
.fair-pop h2 img{display:block;width:100%;height:auto}
.fair-pop h2 span{display:none;font:800 26px/33px BioRhyme,Georgia,serif;letter-spacing:-.01em;color:#5E2668}
.fair-pop .d{margin:0;font:800 45px/76px BioRhyme,Georgia,serif;letter-spacing:-.02em;color:#863694;white-space:nowrap}
.fair-pop p{margin:0 0 20px;font-weight:700;font-size:18px;line-height:26px}
.fair-pop a,.fair-pop button{display:flex;align-items:center;justify-content:center;width:100%;min-height:56px;box-sizing:border-box;font:700 17px/24px "Noto Sans",system-ui,sans-serif;cursor:pointer}
.fair-pop a{background:#863694;color:#fff;text-decoration:none}
.fair-pop a:hover{background:#5E2668}
.fair-pop a:active{transform:scale(.98)}
.fair-pop button{margin-top:4px;border:0;background:none;color:#5E2668;text-decoration:underline 1px;text-underline-offset:5px}
.fair-pop button:hover{text-decoration-thickness:2px}
.fair-pop button:active{transform:translateY(1px)}
.fair-pop :focus-visible{outline:3px solid #5E2668;outline-offset:3px}
@media (max-width:560px){
  .fair-pop{text-align:left;padding:40px 32px 36px}
  .fair-pop h2{width:auto}.fair-pop h2 img{display:none}.fair-pop h2 span{display:block}
  .fair-pop .d{font-size:32px;line-height:44px;padding-bottom:8px}
  .fair-pop p{font-size:16px;line-height:24px;margin-bottom:16px}
}`;

  function show() {
    const t = TEXT[document.documentElement.lang === 'en' ? 'en' : 'ms'];
    const d = document.createElement('dialog');
    d.className = 'fair-pop';
    d.setAttribute('aria-labelledby', 'fairPopTitle');
    d.setAttribute('data-lenis-prevent', '');
    d.innerHTML = `<h2 id="fairPopTitle"><img src="${mast}" width="900" height="394" alt="${t.title}"><span>${t.title}</span></h2><div class="d">${t.date}</div><p>${t.offer}</p><a>${t.go}</a><button type="button">${t.close}</button>`;
    d.querySelector('a').href = page;
    d.querySelector('button').addEventListener('click', () => d.close());
    d.addEventListener('click', e => { if (e.target === d) d.close(); });
    d.addEventListener('close', () => d.remove());
    document.head.append(css);
    document.body.append(d);
    d.showModal();
  }
  setTimeout(show, 1500);
})();
