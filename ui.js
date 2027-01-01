(function () {
  'use strict';
  const G = window.Game;
  const KEY = 'sternenkolonie-save';
  const $ = (id) => document.getElementById(id);
  const fmt = G.fmt;

  /* ---------- Speichern ---------- */
  let storageOk = true;
  function load() {
    let raw = null;
    try {
      const text = localStorage.getItem(KEY);
      if (text) {
        try { raw = JSON.parse(text); }
        catch (e) { localStorage.setItem(KEY + '-defekt', text); }
      }
    } catch (e) { storageOk = false; }
    return { fresh: !raw, state: G.sanitize(raw, Date.now()) };
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); storageOk = true; }
    catch (e) { storageOk = false; }
  }

  const loaded = load();
  let state = loaded.state;
  let tab = 'build';

  /* ---------- Meldungen ---------- */
  let toastTimer;
  function toast(text) {
    const t = $('toast');
    t.textContent = text;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2800);
  }
  let modalAction = null;
  function modal(title, text, okLabel, action) {
    $('mtitle').textContent = title;
    $('mtext').textContent = text;
    $('mok').textContent = okLabel;
    $('mcancel').hidden = !action;
    modalAction = action || null;
    $('modal').hidden = false;
  }
  $('mok').onclick = () => { $('modal').hidden = true; if (modalAction) modalAction(); };
  $('mcancel').onclick = () => { $('modal').hidden = true; };

  /* ---------- Zeit ---------- */
  function duration(sec) {
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
    return h ? h + ' Std. ' + m + ' Min.' : m + ' Min.';
  }
  function comeBack() {
    const now = Date.now();
    const gap = Math.max(0, (now - state.lastSeen) / 1000);
    const res = G.away(state, gap);
    state.lastSeen = now;
    if (gap > 60 && (res.ore >= 1 || res.fp >= 1)) {
      modal('Willkommen zurück',
        'Du warst ' + duration(gap) + ' weg. Deine Kolonie hat mit ' + Math.round(G.offlineShare(state) * 100) +
        ' % Tempo weitergearbeitet' + (gap > res.counted ? ' (höchstens ' + G.offlineCapHours(state) + ' Stunden zählen)' : '') +
        '.\n\n+' + fmt(res.ore) + ' Erz\n+' + fmt(res.fp) + ' Forschung', 'Einsammeln');
    }
    save();
  }
  let last = Date.now();
  function loop() {
    if (document.hidden) return;
    const now = Date.now();
    const dt = (now - last) / 1000;
    last = now;
    if (dt > 30) { comeBack(); return; }   // Gerät hat geschlafen
    if (dt <= 0) return;
    G.tick(state, dt);
    state.lastSeen = now;
    signalTick(dt);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { save(); }
    else { comeBack(); last = Date.now(); render(); }
  });
  window.addEventListener('pagehide', save);

  /* ---------- Signale ---------- */
  const SIGNALS = { surge: '☀️', cargo: '📦', frenzy: '⚡' };
  let signalLeft = 0, signalType = null;
  function signalTick(dt) {
    const btn = $('signal');
    if (signalType) {
      signalLeft -= dt;
      if (signalLeft <= 0) { signalType = null; btn.hidden = true; }
      return;
    }
    state.nextEvent -= dt;
    if (state.nextEvent > 0 || !$('modal').hidden) return;
    const types = Object.keys(SIGNALS);
    signalType = types[Math.floor(Math.random() * types.length)];
    signalLeft = G.eventStay(state);
    state.nextEvent = G.eventDelay(state, Math.random());
    btn.textContent = SIGNALS[signalType];
    btn.setAttribute('aria-label', 'Signal einfangen');
    btn.style.left = (8 + Math.random() * 68) + '%';
    btn.style.top = (10 + Math.random() * 45) + '%';
    btn.hidden = false;
  }
  $('signal').onclick = () => {
    if (!signalType) return;
    toast(G.catchEvent(state, signalType));
    signalType = null;
    $('signal').hidden = true;
  };

  /* ---------- Planet ---------- */
  const canvas = $('planet'), ctx = canvas.getContext('2d');
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W = 0, H = 0, bump = 0;
  const stars = Array.from({ length: 60 }, (_, i) => ({ x: (i * 0.618) % 1, y: (i * 0.367 + i * i * 0.013) % 1, r: i % 7 === 0 ? 1.6 : 0.8 }));
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function circle(x, y, r, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
  const geo = () => ({ cx: W / 2, cy: H / 2, r: Math.min(H * 0.34, W * 0.24) });

  function draw(time) {
    const t = calm ? 0 : time / 1000;
    ctx.clearRect(0, 0, W, H);
    stars.forEach((s, i) => {
      ctx.globalAlpha = 0.35 + 0.3 * Math.sin(t + i);
      circle(s.x * W, s.y * H, s.r, '#dfe4ff');
    });
    ctx.globalAlpha = 1;
    const { cx, cy, r } = geo();
    const R = r * (1 + bump * 0.06);
    bump *= 0.85;
    const terra = Math.min(1, state.owned[7] / 50);     // Terraformer färben den Planeten grün

    const glow = ctx.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 1.45);
    glow.addColorStop(0, 'rgba(95,212,230,.28)'); glow.addColorStop(1, 'rgba(95,212,230,0)');
    circle(cx, cy, R * 1.45, glow);

    const body = ctx.createRadialGradient(cx - R * 0.45, cy - R * 0.5, R * 0.1, cx, cy, R * 1.15);
    const mix = (a, b) => 'rgb(' + a.map((v, i) => Math.round(v + (b[i] - v) * terra)).join(',') + ')';
    body.addColorStop(0, mix([232, 150, 105], [130, 214, 160]));
    body.addColorStop(0.6, mix([163, 84, 88], [46, 126, 150]));
    body.addColorStop(1, mix([66, 36, 74], [24, 48, 92]));
    circle(cx, cy, R, body);

    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
    // Krater wandern über die Oberfläche
    for (let i = 0; i < 9; i++) {
      const a = (i * 2.4 + t * 0.12) % (Math.PI * 2);
      if (Math.cos(a) < 0) continue;
      const y = ((i * 0.43) % 1.6) - 0.8, w = Math.sqrt(1 - y * y);
      ctx.fillStyle = 'rgba(40,16,48,.28)';
      ctx.beginPath();
      ctx.ellipse(cx + Math.sin(a) * w * R, cy + y * R, R * (0.05 + (i % 3) * 0.04) * Math.cos(a), R * (0.04 + (i % 3) * 0.03), 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Koloniefenster: je mehr Gebäude, desto mehr Lichter
    const lights = Math.min(140, state.owned.reduce((x, y) => x + y, 0) + state.labs);
    for (let i = 0; i < lights; i++) {
      const hash = (n) => { const v = Math.sin(n) * 43758.5453; return v - Math.floor(v); };   // gestreut, aber stabil
      const a = (hash(i * 12.9898 + 1) * Math.PI * 2 + t * 0.12) % (Math.PI * 2);
      if (Math.cos(a) < 0.1) continue;
      const y = hash(i * 78.233 + 2) * 1.7 - 0.85, w = Math.sqrt(1 - y * y);
      circle(cx + Math.sin(a) * w * R, cy + y * R, 1.5, i % 9 === 0 ? '#5fd4e6' : '#ffd98a');
    }
    ctx.restore();

    // Drohnen und größere Anlagen im Orbit
    const orbit = (count, max, dist, speed, size, color) => {
      const n = Math.min(count, max);
      for (let i = 0; i < n; i++) {
        const a = t * speed + (i / n) * Math.PI * 2;
        const x = cx + Math.cos(a) * R * dist, y = cy + Math.sin(a) * R * dist * 0.32;
        if (Math.sin(a) < 0 && Math.abs(x - cx) < R) continue;   // hinter dem Planeten
        circle(x, y, size, color);
      }
    };
    orbit(state.owned[0], 14, 1.45, 0.6, 2.2, '#eef0ff');
    orbit(state.owned[5], 6, 1.75, -0.35, 3.5, '#5fd4e6');
    orbit(state.owned[8], 24, 2.0, 0.15, 2, '#ffb454');
  }
  function animate(time) {
    if (!document.hidden) draw(time);
    requestAnimationFrame(animate);
  }

  function tapAt(x, y) {
    const v = G.tap(state);
    bump = 1;
    const f = document.createElement('span');
    f.className = 'float';
    f.textContent = '+' + fmt(v);
    f.style.left = x + 'px'; f.style.top = y + 'px';
    $('floats').appendChild(f);
    setTimeout(() => f.remove(), 900);
    if ($('floats').children.length > 20) $('floats').firstChild.remove();
    header();
  }
  canvas.addEventListener('pointerdown', (e) => {
    const b = canvas.getBoundingClientRect();
    tapAt(e.clientX - b.left, e.clientY - b.top);
  });
  canvas.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); tapAt(W / 2, H / 2); }
  });

  /* ---------- Kopfzeile ---------- */
  function header() {
    $('ore').textContent = fmt(Math.floor(state.ore));
    $('rate').textContent = fmt(G.rate(state)) + ' pro Sek.';
    $('fp').textContent = fmt(state.fp);
    $('cores').textContent = fmt(state.coresTotal);
    let html = '';
    if (state.boostProd > 0) html += '<span>Produktion ×3 · ' + Math.ceil(state.boostProd) + ' s</span>';
    if (state.boostTap > 0) html += '<span>Tippen ×10 · ' + Math.ceil(state.boostTap) + ' s</span>';
    $('boosts').innerHTML = html;
    const hint = (name, on) => document.querySelector('[data-tab="' + name + '"]').classList.toggle('hint', on && tab !== name);
    hint('research', G.RESEARCH.some((r) => G.researchOpen(state, r) && state.fp >= G.researchCost(state, r)));
    hint('cores', G.pendingCores(state) >= G.MIN_CORES);
  }

  /* ---------- Reiter ---------- */
  // Der Inhalt wird nur neu aufgebaut, wenn sich die Struktur ändert – sonst gehen Tipps verloren.
  let lastSignature = '';
  const panel = $('panel');

  const views = {
    build: {
      sig: () => [state.buy, G.has(state, 'auto'), visibleBuildings(), state.managers.join(), state.managerOn.join()].join('|'),
      html: () => {
        const seg = '<div class="seg">' + [1, 10, 'max'].map((m) =>
          '<button data-act="mode" data-id="' + m + '" class="' + (state.buy === m ? 'on' : '') + '">' + (m === 'max' ? 'Max' : '×' + m) + '</button>').join('') + '</div>';
        const row = (i, b) => '<div class="item"><button class="row" data-act="buy" data-id="' + i + '"><span class="ico">' + b.icon +
          '</span><span class="nm">' + b.name + '</span><span class="price"></span><span class="sub"></span><span class="count"></span><i class="bar"></i></button>' +
          (i !== 'lab' && G.has(state, 'auto') ? '<button class="manager' + (state.managers[i] && state.managerOn[i] ? ' on' : '') + '" data-act="manager" data-id="' + i + '"></button>' : '') + '</div>';
        let html = seg + row('lab', G.LAB);
        for (let i = 0; i < visibleBuildings(); i++) html += row(i, G.BUILDINGS[i]);
        return html;
      },
      update: () => {
        panel.querySelectorAll('[data-act="buy"]').forEach((el) => {
          const i = el.dataset.id === 'lab' ? 'lab' : +el.dataset.id;
          const n = i === 'lab' ? state.labs : state.owned[i];
          const k = G.buyAmount(state, i), cost = G.bulkCost(state, i, k);
          el.disabled = cost > state.ore;
          el.querySelector('.price').textContent = fmt(Math.ceil(cost));
          el.querySelector('.count').textContent = n + (k > 1 ? ' (+' + k + ')' : ' Stück');
          const next = G.nextMilestone(n);
          el.querySelector('.sub').textContent = (i === 'lab'
            ? fmt(G.fpRate(state)) + ' Forschung/s'
            : n ? fmt(G.buildingRate(state, i)) + ' Erz/s' : 'bringt Erz') + ', ×2 bei ' + next;
          const prev = n >= 100 ? next - 50 : n >= 50 ? 50 : n >= 25 ? 25 : n >= 10 ? 10 : 0;
          el.querySelector('.bar').style.width = (100 * (n - prev) / (next - prev)) + '%';
        });
        panel.querySelectorAll('[data-act="manager"]').forEach((el) => {
          const i = +el.dataset.id;
          if (state.managers[i]) {
            el.disabled = false;
            el.textContent = 'Verwalter: ' + (state.managerOn[i] ? 'an' : 'aus');
          } else {
            el.disabled = state.ore < G.managerCost(i);
            el.textContent = 'Verwalter einstellen: ' + fmt(G.managerCost(i)) + ' Erz';
          }
        });
      }
    },

    research: {
      sig: () => JSON.stringify(state.research),
      html: () => {
        let html = '<p>Forschungslabore (unter „Bauen“) liefern Forschungspunkte.</p>';
        [...new Set(G.RESEARCH.map((r) => r.branch))].forEach((branch) => {
          html += '<h2>' + branch + '</h2>';
          G.RESEARCH.filter((r) => r.branch === branch).forEach((r) => {
            const done = !r.repeat && G.has(state, r.id);
            const locked = r.req && !G.has(state, r.req);
            const req = locked ? ' Erst: ' + G.RESEARCH.find((x) => x.id === r.req).name + '.' : '';
            const level = r.repeat ? ' (Stufe ' + (state.research[r.id] || 0) + ')' : '';
            html += '<div class="item"><button class="row tech' + (done ? ' done' : '') + '" data-act="research" data-id="' + r.id + '"' + (done || locked ? ' disabled' : '') + '>' +
              '<span class="nm">' + r.name + level + '</span><span class="price">' + (done ? '✓' : fmt(G.researchCost(state, r))) + '</span><span class="sub">' + r.desc + '.' + req + '</span></button></div>';
          });
        });
        return html;
      },
      update: () => {
        panel.querySelectorAll('[data-act="research"]').forEach((el) => {
          const r = G.RESEARCH.find((x) => x.id === el.dataset.id);
          el.disabled = !G.researchOpen(state, r) || state.fp < G.researchCost(state, r);
        });
      }
    },

    cores: {
      sig: () => JSON.stringify(state.artifacts) + state.stats.prestiges,
      html: () => {
        let html = '<div class="card">Bei einem Neustart erhältst du<strong id="pending"></strong><div class="meter"><i id="coremeter"></i></div><p id="corenext"></p>' +
          '<button class="primary" data-act="prestige">Neue Kolonie gründen</button></div>' +
          '<p style="margin-top:10px">Jeder je verdiente Kern gibt dauerhaft +2 % Produktion. Beim Neustart verlierst du Erz, Gebäude und Forschung. Kerne, Artefakte und Erfolge bleiben.</p>' +
          '<h2 id="spend"></h2>';
        G.ARTIFACTS.forEach((a) => {
          const l = G.art(state, a.id), full = a.max && l >= a.max;
          html += '<div class="item"><button class="row tech art' + (full ? ' done' : '') + '" data-act="artifact" data-id="' + a.id + '">' +
            '<span class="nm">' + a.name + (a.max === 1 ? '' : ' (Stufe ' + l + ')') + '</span><span class="price">' + (full ? '✓' : fmt(G.artifactCost(state, a))) + '</span><span class="sub">' + a.desc + '.</span></button></div>';
        });
        return html;
      },
      update: () => {
        const p = G.pendingCores(state), have = state.coresTotal + p;
        const lo = G.oreForCores(have), hi = G.oreForCores(have + 1);
        $('pending').textContent = '+' + fmt(p) + ' Kerne';
        $('coremeter').style.width = Math.max(0, Math.min(100, 100 * (state.lifeOre - lo) / (hi - lo))) + '%';
        $('corenext').textContent = p < G.MIN_CORES
          ? 'Ab ' + G.MIN_CORES + ' Kernen möglich. Dafür fehlen noch ' + fmt(G.oreForCores(state.coresTotal + G.MIN_CORES) - state.lifeOre) + ' Erz.'
          : 'Nächster Kern in ' + fmt(hi - state.lifeOre) + ' Erz.';
        panel.querySelector('[data-act="prestige"]').disabled = p < G.MIN_CORES;
        $('spend').textContent = 'Artefakte: ' + fmt(state.cores) + ' Kerne frei';
        panel.querySelectorAll('[data-act="artifact"]').forEach((el) => {
          const a = G.ARTIFACTS.find((x) => x.id === el.dataset.id);
          el.disabled = (a.max && G.art(state, a.id) >= a.max) || state.cores < G.artifactCost(state, a);
        });
      }
    },

    ach: {
      sig: () => String(Object.keys(state.ach).length),
      html: () => '<p>' + Object.keys(state.ach).length + ' von ' + G.ACHIEVEMENTS.length + ' erreicht. Jeder Erfolg gibt +1 % Produktion.</p><div class="achs">' +
        G.ACHIEVEMENTS.map((a) => '<div class="ach' + (state.ach[a.id] ? ' got' : '') + '">' + a.name + '</div>').join('') + '</div>',
      update: () => {}
    },

    more: {
      sig: () => '',
      html: () => '<h2>Aufs Handy installieren</h2>' +
        '<p>Android (Chrome): Menü ⋮ öffnen, dann „App installieren“ oder „Zum Startbildschirm hinzufügen“.</p>' +
        '<p>iPhone (Safari): Teilen-Symbol antippen, dann „Zum Home-Bildschirm“.</p>' +
        '<h2>Abwesenheit</h2><p id="awayinfo"></p>' +
        '<h2>Spielstand sichern</h2><p>Der Spielstand liegt nur auf diesem Gerät. Sichere ab und zu den Code, z. B. in deinen Notizen.</p>' +
        '<textarea id="code" aria-label="Spielstand-Code" placeholder="Code hier einfügen, um ihn zu laden"></textarea>' +
        '<button class="wide" data-act="export">Code erzeugen und kopieren</button>' +
        '<button class="wide" data-act="import">Code laden</button>' +
        '<h2>Statistik</h2><p id="statline"></p>' +
        '<button class="wide danger" data-act="reset">Alles löschen</button>',
      update: () => {
        $('awayinfo').textContent = 'Bei geschlossener App: ' + Math.round(G.offlineShare(state) * 100) + ' % Tempo, höchstens ' + G.offlineCapHours(state) + ' Stunden am Stück.';
        $('statline').textContent = fmt(state.lifeOre) + ' Erz insgesamt, ' + fmt(state.stats.taps) + ' Tipps, ' + state.stats.events + ' Signale, ' + state.stats.prestiges + ' Neustarts.' +
          (storageOk ? '' : ' Achtung: Dieser Browser speichert nicht.');
      }
    }
  };

  function visibleBuildings() {
    let top = 0;
    state.owned.forEach((n, i) => { if (n > 0) top = i + 1; });
    return Math.min(G.BUILDINGS.length, top + 1);
  }

  function render() {
    const view = views[tab];
    const sig = tab + '#' + view.sig();
    if (sig !== lastSignature) {
      const scroll = panel.scrollTop, same = lastSignature.split('#')[0] === tab;
      panel.innerHTML = view.html();
      panel.scrollTop = same ? scroll : 0;
      lastSignature = sig;
    }
    view.update();
    header();
  }

  const actions = {
    mode: (id) => { state.buy = id === 'max' ? 'max' : +id; },
    buy: (id) => { const i = id === 'lab' ? 'lab' : +id; G.buy(state, i, G.buyAmount(state, i)); },
    manager: (id) => { if (state.managers[+id]) state.managerOn[+id] = !state.managerOn[+id]; else G.hireManager(state, +id); },
    research: (id) => { G.doResearch(state, id); save(); },
    artifact: (id) => { G.buyArtifact(state, id); save(); },
    prestige: () => {
      const p = G.pendingCores(state);
      modal('Neue Kolonie gründen?', 'Du erhältst ' + fmt(p) + ' Sternenkerne. Erz, Gebäude und Forschung beginnen von vorn.', 'Neu gründen',
        () => { if (G.prestige(state)) { save(); toast('Neue Kolonie gegründet'); render(); } });
    },
    export: () => {
      const box = $('code');
      box.value = btoa(JSON.stringify(state));
      box.select();
      const fallback = () => toast('Code markiert – bitte manuell kopieren');
      if (navigator.clipboard) navigator.clipboard.writeText(box.value).then(() => toast('Code kopiert'), fallback);
      else fallback();
    },
    import: () => {
      let data;
      try {
        data = JSON.parse(atob($('code').value.trim()));
        if (!data || data.v !== 1) throw new Error('falsches Format');
      } catch (e) { toast('Das ist kein gültiger Code. Bitte vollständig einfügen.'); return; }
      modal('Spielstand laden?', 'Der aktuelle Spielstand wird ersetzt.', 'Laden', () => {
        state = G.sanitize(data, Date.now());
        state.lastSeen = Date.now();
        save(); lastSignature = ''; render(); toast('Spielstand geladen');
      });
    },
    reset: () => modal('Alles löschen?', 'Spielstand, Kerne und Erfolge gehen unwiderruflich verloren.', 'Löschen', () => {
      state = G.newState(Date.now());
      signalType = null; $('signal').hidden = true;
      save(); lastSignature = ''; render();
    })
  };

  panel.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    actions[el.dataset.act](el.dataset.id);
    render();
  });
  $('tabs').addEventListener('click', (e) => {
    const el = e.target.closest('[data-tab]');
    if (!el) return;
    tab = el.dataset.tab;
    document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b === el));
    render();
  });
  document.querySelector('[data-tab="build"]').classList.add('on');

  /* ---------- Kein Zoomen und Verschieben ---------- */
  // iPhones beachten die Vorgaben im Viewport und CSS nicht immer, deshalb zusätzlich hier.
  const block = (e) => { if (e.cancelable) e.preventDefault(); };
  ['gesturestart', 'gesturechange', 'dblclick'].forEach((type) => document.addEventListener(type, block, { passive: false }));
  document.addEventListener('touchmove', (e) => {
    if (e.touches.length > 1 || !e.target.closest('#panel, #modal')) block(e);
  }, { passive: false });

  /* ---------- Start ---------- */
  window.addEventListener('resize', resize);
  if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas);
  resize();
  if (loaded.fresh) toast('Tippe auf den Planeten, um Erz abzubauen');
  else comeBack();
  render();
  setInterval(loop, 100);
  setInterval(() => {
    if (document.hidden) return;
    const fresh = G.checkAchievements(state);
    if (fresh.length) toast('Erfolg: ' + fresh[0].name + (fresh.length > 1 ? ' und ' + (fresh.length - 1) + ' weitere' : ''));
    render();
  }, 250);
  setInterval(() => { if (!document.hidden) save(); }, 5000);
  requestAnimationFrame(animate);

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
})();
