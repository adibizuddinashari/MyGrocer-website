(() => {
  const cfg = window.FAIR;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const rm = n => 'RM' + Math.round(n).toLocaleString('en-MY');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  /* Progress only, never names or numbers. Add ?reset to the address to start over. */
  const KEY = 'mygrocer.fair';
  let saved = { step: 1, voucher: 0, claimed: false, code: '' };
  try {
    if (new URLSearchParams(location.search).has('reset')) localStorage.removeItem(KEY);
    saved = { ...saved, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {}
  const cap = n => Math.min(cfg.maxVoucher, Math.max(0, Math.floor(Number(n) || 0)));
  saved.voucher = cap(saved.voucher);
  // Last day a voucher saved now can be used
  const lastDay = () => Math.max(Date.now(), Date.parse(cfg.voucherFrom + 'T00:00:00+08:00')) + (cfg.voucherDays - 1) * 864e5;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch {} };

  $$('.demo').forEach(el => { el.hidden = !!cfg.formEndpoint; });
  $$('[data-seconds]').forEach(el => { el.textContent = cfg.seconds; });

  const asked = { plus: 'Plus', xl: 'XL', bb: 'BB' }[(new URLSearchParams(location.search).get('nama') || '').toLowerCase()];
  const tag = asked || cfg.tag;
  $$('[data-tag]').forEach(el => { el.textContent = tag; el.hidden = !tag; });

  /* ---------- Focus: the game, then the voucher sign-up, each alone on screen ----------
     "game" and "result" hide the rest of the page so it cannot be scrolled to.
     Any link out of the current screen (skip, Terus ke laman, tiket masuk) opens the page. */
  const root = document.documentElement;
  const STAGE = { game: '#main', result: '#baucar' };
  let ready = false;
  const setStage = s => { root.dataset.stage = s; if (s === 'page' && ready) toPage(); };
  const deep = location.hash && location.hash !== '#main' && document.querySelector(location.hash);
  // Once a voucher is won the page opens as normal; "Main lagi" brings the game back until it is saved
  setStage(deep || saved.voucher > 0 ? 'page' : 'game');
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]:not([href="#"])');
    if (!a || root.dataset.stage === 'page') return;
    const to = document.querySelector(a.getAttribute('href'));
    if (to && !document.querySelector(STAGE[root.dataset.stage]).contains(to)) setStage('page');
  });

  /* ---------- Game ---------- */
  const game = $('#main'), layer = $('#notes'), clock = $('#clock'), title = $('#gameTitle');
  const start = $('#start'), tally = $('#tally'), result = $('#baucar');
  const OPEN_TITLE = title.textContent;
  const pad = n => String(n).padStart(2, '0');

  /* x, y and width as designed, on a 1440x900 and a 390x844 screen; r in degrees.
     play: card size while you play, against the size at rest. Desktop cards grow and
     phone cards shrink, so both cover about the same share of the screen. */
  const WIDE = { w: 1440, h: 900, play: 1.2, notes: [
    ['g', 70, 90, 240, -14], ['w', 330, 250, 160, 22], ['w', -50, 400, 260, 9], ['d', 150, 670, 300, -8], ['d', 560, -30, 200, 6],
    ['w', 940, 150, 180, -20], ['d', 1170, 50, 300, 12], ['g', 1180, 390, 220, -10], ['g', 1010, 690, 270, 16]] };
  const TALL = { w: 390, h: 844, play: 0.7, notes: [
    ['g', -30, 60, 190, -14], ['d', 210, 110, 200, 12], ['w', 24, 176, 130, 8], ['w', 14, 655, 150, -10], ['g', 225, 615, 210, 8]] };

  /* How hard the round is. Only one finger counts at a time, a grab is followed by a
     short wait, and a tap on empty space locks you out for a moment, so tapping with
     many fingers or mashing the screen doesn't pay. */
  const HARD = {
    speed: [0.28, 0.5],   // the original speed, as a share of the screen per second
    speedUp: 0,           // no speed-up as time runs out
    gap: 160,             // ms after a grab before the next one counts
    miss: 450             // ms locked out after tapping empty space
  };

  /* Sound, made in the browser so there is nothing to download. It starts on the
     Mula tap, because phones only allow sound after a tap. */
  const sfx = (() => {
    let ac = null;
    const tone = (f, at, dur, type, vol) => {
      const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(ac.destination);
      o.start(t); o.stop(t + dur + 0.02);
    };
    const on = () => ac && ac.state === 'running';
    return {
      unlock() {
        try {
          ac ??= new (window.AudioContext || window.webkitAudioContext)();
          if (ac.state === 'suspended') ac.resume();
        } catch { ac = null; }
      },
      // Cha-ching: two quick bright notes that climb a little with every catch
      grab(n) {
        if (!on()) return;
        const up = 2 ** (Math.min(n, 14) / 24);
        tone(988 * up, 0, 0.08, 'triangle', 0.22);
        tone(1480 * up, 0.055, 0.2, 'triangle', 0.2);
      },
      miss() { if (on()) tone(150, 0, 0.14, 'square', 0.05); },
      end() { if (on()) [784, 988, 1175, 1568].forEach((f, i) => tone(f, i * 0.09, 0.22, 'triangle', 0.18)); }
    };
  })();

  let set = WIDE, notes = [], count = 0, left = 0, last = 0, raf = 0, hop = 0, lock = 0;
  const rand = (a, b) => a + Math.random() * (b - a);
  const place = n => { n.el.style.transform = `translate(${n.x}px,${n.y}px) rotate(${n.r}deg)`; };

  function layout() {
    const W = game.clientWidth, H = game.clientHeight;
    set = W / H > 0.9 ? WIDE : TALL;
    const k = Math.min(1.15, Math.max(0.6, Math.min(W / set.w, H / set.h)));
    layer.textContent = '';
    notes = set.notes.map(([c, x, y, w, r]) => {
      const el = document.createElement('div');
      el.className = c;
      el.textContent = 'Hi Bos!';
      const nw = w * k, nh = nw * 0.467;
      el.style.width = nw + 'px';
      el.style.height = nh + 'px';
      el.style.fontSize = nw * 0.153 + 'px';
      layer.append(el);
      const n = { el, w: nw, h: nh, x: x / set.w * W, y: y / set.h * H, r, vx: 0, vy: 0, vr: 0, wob: rand(0, 6) };
      n.hx = n.x; n.hy = n.y; n.hr = r; n.px = 0; n.py = 0;
      place(n);
      return n;
    });
  }

  function launch(n) {
    const s = Math.max(game.clientWidth, game.clientHeight * 0.75);
    const late = game.dataset.state === 'play' ? 1 - Math.max(0, left) / cfg.seconds : 0;
    const a = rand(0, Math.PI * 2), v = rand(...HARD.speed) * s * (1 + HARD.speedUp * late);
    n.vx = Math.cos(a) * v; n.vy = Math.sin(a) * v; n.vr = rand(-70, 70); n.wob = rand(0, 6);
  }

  // A caught note blows back in from an edge, like the real machine
  function respawn(n) {
    const W = game.clientWidth, H = game.clientHeight;
    if (calm.matches) { n.x = rand(0, W - n.w); n.y = rand(0, H - n.h); n.r = rand(-12, 12); place(n); return; }
    const side = Math.floor(rand(0, 3));
    n.x = side === 0 ? -n.w : side === 1 ? W : rand(0, W - n.w);
    n.y = side === 2 ? H : rand(0, H - n.h);
    launch(n);
    if (side === 0) n.vx = Math.abs(n.vx) + 120;
    if (side === 1) n.vx = -Math.abs(n.vx) - 120;
    if (side === 2) n.vy = -Math.abs(n.vy) - 160;
    place(n);
  }

  /* Before the round the notes sway in the fan, and shy away from the mouse */
  let onScreen = true, idle = 0, mouse = null;
  function sway(now) {
    idle = 0;
    if (game.dataset.state !== 'open' || calm.matches || !onScreen) return;
    const t = now / 1000;
    for (const n of notes) {
      let tx = 0, ty = 0;
      if (mouse) {
        const dx = n.hx + n.w / 2 - mouse.x, dy = n.hy + n.h / 2 - mouse.y, d = Math.hypot(dx, dy) || 1;
        const push = Math.max(0, 260 - d) * 0.4;
        tx = dx / d * push; ty = dy / d * push;
      }
      n.px += (tx - n.px) * 0.08; n.py += (ty - n.py) * 0.08;
      n.x = n.hx + n.px + Math.sin(t * 0.9 + n.wob) * 9;
      n.y = n.hy + n.py + Math.cos(t * 1.1 + n.wob) * 12;
      n.r = n.hr + Math.sin(t * 0.8 + n.wob) * 3 + n.px * 0.1;
      place(n);
    }
    idle = requestAnimationFrame(sway);
  }
  const wake = () => { if (!idle) idle = requestAnimationFrame(sway); };
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; if (onScreen) wake(); }).observe(game);
  game.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const b = game.getBoundingClientRect();
    mouse = { x: e.clientX - b.left, y: e.clientY - b.top };
  });
  game.addEventListener('pointerleave', () => { mouse = null; });

  function grab(n) {
    if (game.dataset.state !== 'play') return;
    count++;
    lock = performance.now() + HARD.gap;
    sfx.grab(count);
    navigator.vibrate?.(12);
    tally.textContent = `${count} keping dapat`;
    const plus = document.createElement('div');
    plus.className = 'plus';
    plus.textContent = '+1';
    plus.style.transform = `translate(${n.x + n.w / 2}px,${n.y}px)`;
    plus.addEventListener('animationend', () => plus.remove());
    layer.append(plus);
    respawn(n);
  }

  // Only the first finger on the screen counts; extra fingers do nothing
  game.addEventListener('pointerdown', e => {
    if (game.dataset.state !== 'play' || !e.isPrimary) return;
    e.preventDefault();
    const now = performance.now();
    if (now < lock) return;
    const n = notes.find(n => n.el === e.target);
    if (n) grab(n);
    else { lock = now + HARD.miss; sfx.miss(); }
  });

  document.addEventListener('keydown', e => {
    if (game.dataset.state !== 'play' || e.code !== 'Space') return;
    e.preventDefault();
    if (e.repeat || performance.now() < lock) return;
    const W = game.clientWidth, H = game.clientHeight;
    const seen = notes.filter(n => n.x > 0 && n.y > 0 && n.x + n.w < W && n.y + n.h < H);
    if (seen.length) grab(seen[Math.floor(Math.random() * seen.length)]);
  });

  function frame(now) {
    // The clock runs in real time even on a slow phone. Only a gap of over a second
    // (a hidden tab) is skipped, so the round pauses with it.
    const gap = Math.max(0, now - last) / 1000;
    const dt = Math.min(0.05, gap);
    last = now;
    left -= gap > 1 ? dt : gap;
    if (left <= 0) return finish();
    clock.textContent = pad(Math.ceil(left));
    const W = game.clientWidth, H = game.clientHeight;
    if (calm.matches) {
      hop += dt;
      if (hop > 1.4) { hop = 0; notes.forEach(respawn); }
    } else {
      for (const n of notes) {
        n.wob += dt * 3;
        n.x += (n.vx + Math.sin(n.wob) * 90) * dt;
        n.y += (n.vy + Math.cos(n.wob * 1.3) * 90) * dt;
        n.r += n.vr * dt;
        const cx = n.x + n.w / 2, cy = n.y + n.h / 2;
        if (cx < 0) n.vx = Math.abs(n.vx); else if (cx > W) n.vx = -Math.abs(n.vx);
        if (cy < 0) n.vy = Math.abs(n.vy); else if (cy > H) n.vy = -Math.abs(n.vy);
        if (Math.abs(n.r) > 28) n.vr = -Math.sign(n.r) * Math.abs(n.vr);
        place(n);
      }
    }
    raf = requestAnimationFrame(frame);
  }

  function open() {
    cancelAnimationFrame(raf);
    game.dataset.state = 'open';
    document.documentElement.classList.remove('playing');
    clock.textContent = pad(cfg.seconds);
    title.textContent = OPEN_TITLE;
    start.hidden = false;
    tally.hidden = true;
    layout();
    wake();
  }

  function play() {
    count = 0; left = cfg.seconds; hop = 0; lock = 0;
    sfx.unlock();
    result.hidden = true;
    for (const n of notes) {
      n.w *= set.play; n.h *= set.play;
      n.el.style.width = n.w + 'px';
      n.el.style.height = n.h + 'px';
      n.el.style.fontSize = n.w * 0.153 + 'px';
    }
    start.blur();
    scrollTo({ top: game.offsetTop, behavior: 'instant' });
    document.documentElement.classList.add('playing');
    game.dataset.state = 'play';
    title.textContent = 'Cepat, grab it!';
    start.hidden = true;
    tally.hidden = false;
    tally.textContent = '0 keping dapat';
    notes.forEach(launch);
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function finish() {
    open();
    // Nothing caught and no voucher yet: stay and try again. With a voucher from an earlier round, go back to it
    if (!count && !saved.voucher) {
      title.textContent = 'Alamak bos, terlepas semua! Cuba lagi.';
      start.focus({ preventScroll: true });
      return;
    }
    if (count) sfx.end();
    // Play as often as you like until the voucher is saved: the best round is the one kept
    const got = cap(count * cfg.ringgitPerNote), best = saved.voucher;
    if (got >= best) { saved.voucher = got; saved.caught = count; save(); }
    showResult(got < best ? `Kali ini ${count} keping. Baucar terbaik bos kekal.` : '');
  }

  function showResult(note) {
    $('#resultCount').textContent = note || `Power bos, ${saved.caught || saved.voucher} keping!`;
    showVoucher();
    $('#simpan').hidden = saved.claimed;
    $('#sudah').hidden = !saved.claimed;
    $('.result-jump').hidden = saved.claimed;
    setStage('result');
    result.hidden = false;
    result.classList.remove('in');
    void result.offsetWidth;
    result.classList.add('in');
    scrollTo({ top: result.offsetTop, behavior: 'instant' });
    $('#resultTitle').focus({ preventScroll: true });
    countUp();
  }

  function countUp() {
    if (calm.matches) return;
    const el = $('.result-rm'), from = performance.now();
    (function tick(now) {
      const k = Math.min(1, Math.max(0, (now - from) / 700));
      el.textContent = rm(saved.voucher * (1 - (1 - k) ** 3));
      if (k < 1) requestAnimationFrame(tick);
    })(from);
  }

  // e.g. "8 Januari 2027"
  const untilText = () => new Date(saved.until || lastDay())
    .toLocaleDateString('ms-MY', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kuala_Lumpur' });

  function showVoucher() {
    $$('[data-until]').forEach(el => { el.textContent = untilText(); });
    $$('[data-voucher]').forEach(el => { el.textContent = rm(saved.voucher); });
    $('#sumStock').textContent = rm(cfg.exampleStock);
    $('#sumMinus').textContent = '−' + rm(saved.voucher);
    $('#sumPay').textContent = rm(cfg.exampleStock - saved.voucher);
  }

  start.addEventListener('click', play);

  // "Main lagi": back to the game screen and straight into a new round
  function replay() {
    if (saved.claimed) return;
    done.hidden = true;
    result.hidden = true;
    game.hidden = false;
    setStage('game');
    open();
    play();
  }
  $$('[data-replay]').forEach(b => b.addEventListener('click', replay));

  /* ---------- After the game: A (voucher saved) or B (not saved yet) ---------- */
  const done = $('#selesai'), doneGo = $('#doneGo'), doneLink = $('#doneLink');
  function renderDone() {
    const won = saved.voucher > 0;
    game.hidden = won;
    done.hidden = !won;
    $('.nav a[aria-label]').setAttribute('href', won ? '#selesai' : '#main');
    if (!won) return;
    const kept = saved.claimed;
    $('#doneCount').textContent = `Power bos, ${saved.caught || saved.voucher} keping ditangkap.`;
    $('#doneTitle').textContent = kept ? 'Voucher anda selamat dalam tiket masuk' : 'Baucar bos belum disimpan.';
    $('#doneText').textContent = kept
      ? `Guna di MyGrocer Puchong, sah hingga ${untilText()}.`
      : `Belum puas hati? Main lagi, baucar terbaik bos kekal. Maksimum ${rm(cfg.maxVoucher)}.`;
    $('#doneReplay').hidden = kept;
    doneGo.textContent = kept ? 'tiket masuk' : `Simpan baucar ${rm(saved.voucher)}`;
    doneGo.setAttribute('href', kept ? '#pas' : '#baucar');
    doneLink.textContent = kept ? 'Kira bayaran stok' : 'Terus ke laman';
    doneLink.setAttribute('href', kept ? '#bayar' : '#pas');
    showVoucher();
  }
  // B: "Simpan baucar" opens the voucher sign-up on its own screen, as after the game
  doneGo.addEventListener('click', e => {
    if (saved.claimed) return;
    e.preventDefault();
    showResult();
  });
  function toPage() {
    result.hidden = true;
    renderDone();
  }
  let lastW = innerWidth;
  addEventListener('resize', () => {
    if (game.dataset.state === 'open' && innerWidth !== lastW) { lastW = innerWidth; layout(); }
  });

  /* ---------- Pass ---------- */
  const pass = $('#pas'), passTitle = $('#passTitle'), passText = $('#passText');
  const HEAD = {
    1: 'Bos! Jom masuk mesin tangkap duit.',
    2: 'Tiket siap! Jumpa di Puchong.'
  };

  function showPass() {
    const step = saved.step;
    pass.dataset.step = step;
    passTitle.textContent = HEAD[step];
    passText.hidden = step === 2;
    $$('#ticket .part').forEach(p => {
      const i = +p.dataset.part;
      p.classList.toggle('done', i < step);
      p.classList.toggle('active', i === step);
    });
    $('#ticket').hidden = step === 2;
    $('#full').hidden = step !== 2;
    $('#fullMeta').textContent = saved.code ? `Puchong, pas ${saved.code}` : 'Puchong';
    $('#fullVoucher').hidden = !saved.claimed;
    const member = step > 1;
    $('.join-form').hidden = member;
    $('#joined').hidden = !member;
    $('#joinTitle').textContent = member ? 'Terima kasih, bos!' : 'Bos! Jadi ahli dulu,\nPercuma!';
    showVoucher();
  }

  function goPass() {
    setStage('page');
    showPass();
    renderDone();
    pass.scrollIntoView();
    passTitle.focus({ preventScroll: true });
  }

  const site = location.origin + location.pathname;
  $('#invite').href = 'https://wa.me/?text=' + encodeURIComponent(
    `Bos, jom ke Pesta Borong MyGrocer di Puchong, 2–3 Januari. Main dulu, dapat baucar: ${site}`);

  /* ---------- Sign-up ---------- */
  const RULES = {
    nama: v => v.length > 1 || 'Isi nama bos.',
    whatsapp: v => /^(\+?60|0)1\d{8,9}$/.test(v.replace(/[\s-]/g, '')) || 'Isi nombor telefon bimbit, contoh 012 345 6789.',
    emel: v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) || 'Isi e-mel penuh, contoh nama@gmail.com.'
  };

  function check(input) {
    const ok = RULES[input.name](input.value.trim());
    let err = $('.err', input.parentNode);
    if (ok === true) {
      err?.remove();
      input.removeAttribute('aria-invalid');
      input.removeAttribute('aria-describedby');
      return true;
    }
    if (!err) {
      err = document.createElement('span');
      err.className = 'err';
      err.id = input.id + '-err';
      input.after(err);
    }
    err.textContent = ok;
    input.setAttribute('aria-invalid', 'true');
    input.setAttribute('aria-describedby', err.id);
    return false;
  }

  $$('[data-signup]').forEach(form => {
    const inputs = $$('.field input[required]', form), fail = $('.form-error', form), btn = $('[type=submit]', form);
    inputs.forEach(i => i.addEventListener('input', () => { if (i.hasAttribute('aria-invalid')) check(i); }));
    form.addEventListener('submit', async e => {
      e.preventDefault();
      fail.hidden = true;
      const bad = inputs.filter(i => !check(i));
      if (bad.length) return bad[0].focus();
      btn.disabled = true;
      try {
        let code = '', until = 0;
        if (cfg.formEndpoint) {
          const data = Object.fromEntries(new FormData(form));
          if (data.niaga === 'Lain-lain' && data.niaga_lain?.trim()) data.niaga = `Lain-lain: ${data.niaga_lain.trim()}`;
          delete data.niaga_lain;
          const res = await fetch(cfg.formEndpoint, {
            method: 'POST',
            // text/plain keeps this a simple request: Google Apps Script cannot answer a CORS preflight
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({ ...data, baucar: saved.voucher, borang: form.dataset.signup })
          });
          if (!res.ok) throw new Error(res.status);
          const reply = await res.json().catch(() => ({}));
          if (reply.ok === false) throw new Error(reply.error);
          code = reply.code || '';
          // One voucher per WhatsApp number: a number that signed up before keeps its first voucher
          if (typeof reply.baucar === 'number' && reply.baucar !== saved.voucher) {
            saved.voucher = cap(reply.baucar);
            saved.caught = Math.round(saved.voucher / cfg.ringgitPerNote);
          }
          until = Date.parse(reply.sah) || 0;
        }
        saved.step = 2;
        saved.code = code || saved.code;
        if (saved.voucher) {
          saved.claimed = true;
          saved.until = until || lastDay();
        }
        save();
        form.reset();
        result.hidden = true;
        goPass();
      } catch {
        fail.textContent = 'Tak berjaya hantar. Cuba sekali lagi, bos.';
        fail.hidden = false;
      } finally {
        btn.disabled = false;
      }
    });
  });

  // "Lain-lain" opens an optional line to write in the kind of business
  const lain = $('#lainBox');
  $$('[name=niaga]').forEach(r => r.addEventListener('change', () => { lain.hidden = r.value !== 'Lain-lain'; }));

  /* ---------- Ways to pay: the monthly sum opens only for instalments ---------- */
  const ways = $$('#ways button');
  const pay = b => {
    ways.forEach(x => { x.setAttribute('aria-pressed', x === b); x.parentElement.classList.toggle('on', x === b); });
    $('#calc').hidden = !('calc' in b.dataset);
  };
  ways.forEach(b => b.addEventListener('click', () => pay(b)));
  $('#kira').addEventListener('click', () => pay($('#ways [data-calc]')));

  /* ---------- Instalment sum ---------- */
  let stock = 3000;
  $$('[data-stock]').forEach(b => b.addEventListener('click', () => {
    stock = Math.min(10000, Math.max(500, stock + +b.dataset.stock));
    $('#stock').textContent = rm(stock);
    $$('[data-months]').forEach(el => { el.textContent = rm(stock / el.dataset.months); });
    $('[data-stock="-500"]').disabled = stock <= 500;
    $('[data-stock="500"]').disabled = stock >= 10000;
  }));

  /* ---------- Menu ---------- */
  const toggle = $('#navToggle'), links = $('#navLinks');
  const menu = on => { links.classList.toggle('open', on); toggle.setAttribute('aria-expanded', on); toggle.textContent = on ? 'Tutup' : 'Menu'; };
  toggle.addEventListener('click', () => menu(!links.classList.contains('open')));
  links.addEventListener('click', e => { if (e.target.closest('a')) menu(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && links.classList.contains('open')) { menu(false); toggle.focus(); } });

  open();
  showPass();
  ready = true;
  renderDone();
  document.fonts?.ready.then(() => { if (game.dataset.state === 'open') layout(); });
})();
