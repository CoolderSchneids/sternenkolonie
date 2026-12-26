/* Sternenkolonie – Spielregeln ohne DOM (läuft im Browser und in Node für Tests). */
(function (root) {
  'use strict';

  const BUILDINGS = [
    { name: 'Bergbau-Drohne',      icon: '🛸', cost: 10,    prod: 0.2 },
    { name: 'Erzbohrer',           icon: '⛏️', cost: 150,   prod: 1.5 },
    { name: 'Hydroponik-Kuppel',   icon: '🌱', cost: 2500,  prod: 10 },
    { name: 'Solarfeld',           icon: '🔆', cost: 5e4,   prod: 65 },
    { name: 'Fusionsreaktor',      icon: '⚛️', cost: 1.2e6, prod: 430 },
    { name: 'Orbitalwerft',        icon: '🚀', cost: 3.5e7, prod: 3000 },
    { name: 'Asteroidenfänger',    icon: '☄️', cost: 1.2e9, prod: 22000 },
    { name: 'Terraformer',         icon: '🌍', cost: 6e10,  prod: 170000 },
    { name: 'Dyson-Segel',         icon: '☀️', cost: 4e12,  prod: 1.4e6 },
    { name: 'Wurmloch-Tor',        icon: '🌀', cost: 3e14,  prod: 1.3e7 },
    { name: 'Galaxienschmiede',    icon: '🌌', cost: 3e16,  prod: 1.4e8 }
  ];
  const GROWTH = 1.15;
  const LAB = { name: 'Forschungslabor', icon: '🔬', cost: 500, prod: 0.1, growth: 1.3 };

  // Forschung: kostet Forschungspunkte, wird beim Neustart zurückgesetzt.
  const RESEARCH = [
    { id: 'drill',  branch: 'Produktion', name: 'Bessere Bohrköpfe',    desc: 'Produktion ×1,25', cost: 50 },
    { id: 'power',  branch: 'Produktion', name: 'Supraleiter',          desc: 'Produktion ×1,5',  cost: 1000,   req: 'drill' },
    { id: 'ai',     branch: 'Produktion', name: 'Kolonie-KI',           desc: 'Produktion ×2',    cost: 20000,  req: 'power' },
    { id: 'quant',  branch: 'Produktion', name: 'Quantenlogistik',      desc: 'Produktion ×3',    cost: 500000, req: 'ai' },
    { id: 'opt',    branch: 'Produktion', name: 'Endlose Optimierung',  desc: 'Produktion +10 % je Stufe', cost: 5000, growth: 2, req: 'power', repeat: true },
    { id: 'glove',  branch: 'Tippen',     name: 'Servo-Handschuhe',     desc: 'Tippen ×3',        cost: 30 },
    { id: 'link',   branch: 'Tippen',     name: 'Neural-Link',          desc: 'Jeder Tipp bringt zusätzlich 5 % einer Sekundenproduktion', cost: 1500, req: 'glove' },
    { id: 'bot',    branch: 'Tippen',     name: 'Tipp-Roboter',         desc: 'Tippt 2× pro Sekunde, solange die App offen ist', cost: 15000, req: 'link' },
    { id: 'auto',   branch: 'Automatisierung', name: 'Automatisierung', desc: 'Schaltet Verwalter frei, die Gebäude selbst kaufen', cost: 100 },
    { id: 'bulk',   branch: 'Automatisierung', name: 'Mengenrabatt',    desc: 'Gebäude kosten 10 % weniger', cost: 5000, req: 'auto' },
    { id: 'autor',  branch: 'Automatisierung', name: 'Auto-Forschung',  desc: 'Erforscht Verfügbares selbst', cost: 100000, req: 'bulk' },
    { id: 'sleep',  branch: 'Abwesenheit', name: 'Notfallprotokolle',   desc: 'Bei geschlossener App +5 % Tempo', cost: 300 },
    { id: 'bunker', branch: 'Abwesenheit', name: 'Tiefenspeicher',      desc: 'Abwesenheit zählt 4 Stunden länger', cost: 10000, req: 'sleep' },
    { id: 'dream',  branch: 'Abwesenheit', name: 'Autonome Kolonie',    desc: 'Bei geschlossener App +5 % Tempo', cost: 200000, req: 'bunker' },
    { id: 'radar',  branch: 'Signale',     name: 'Langstreckenradar',   desc: 'Signale bleiben 6 Sekunden länger', cost: 200 },
    { id: 'lens',   branch: 'Signale',     name: 'Kometenlinse',        desc: 'Boosts halten 50 % länger', cost: 3000, req: 'radar' },
    { id: 'cargo',  branch: 'Signale',     name: 'Schwere Fracht',      desc: 'Frachtkapseln bringen doppelt so viel', cost: 60000, req: 'lens' },
    { id: 'peer',   branch: 'Wissenschaft', name: 'Peer-Review',        desc: 'Forschung ×2', cost: 2000 },
    { id: 'deep',   branch: 'Wissenschaft', name: 'Tiefenforschung',    desc: 'Forschung ×2', cost: 80000, req: 'peer' }
  ];

  // Artefakte: kosten Sternenkerne und bleiben für immer.
  const ARTIFACTS = [
    { id: 'reactor', name: 'Sternenreaktor',     desc: 'Produktion +25 % je Stufe', cost: 5,  growth: 2 },
    { id: 'tap',     name: 'Resonanzhandschuh',  desc: 'Tippen +50 % je Stufe',     cost: 3,  growth: 1.6, max: 20 },
    { id: 'start',   name: 'Startkapital',       desc: 'Neue Kolonien starten mit 1.000 Erz, je Stufe ×10', cost: 4, growth: 3, max: 6 },
    { id: 'memory',  name: 'Gedächtniskern',     desc: 'Verwalter bleiben nach dem Neustart erhalten', cost: 15, growth: 1, max: 1 },
    { id: 'magnet',  name: 'Signalverstärker',   desc: 'Signale kommen 10 % öfter', cost: 10, growth: 3, max: 3 },
    { id: 'cryo',    name: 'Kälteschlaf',        desc: 'Abwesenheit: +5 % Tempo und +2 Stunden', cost: 25, growth: 1, max: 1 }
  ];

  const ACHIEVEMENTS = [];
  function addAch(group, values, label, test) {
    values.forEach((v) => ACHIEVEMENTS.push({ id: group + v, name: label(v), test: (s) => test(s) >= v }));
  }
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  addAch('tap', [1, 100, 1000, 10000, 100000], (v) => fmt(v) + '× getippt', (s) => s.stats.taps);
  addAch('ore', [1e3, 1e5, 1e7, 1e9, 1e11, 1e13, 1e15, 1e18, 1e21, 1e24, 1e27], (v) => fmt(v) + ' Erz insgesamt', (s) => s.lifeOre);
  addAch('bld', [10, 50, 100, 250, 500, 1000, 1500], (v) => v + ' Gebäude gleichzeitig', (s) => sum(s.owned));
  addAch('sig', [1, 10, 50, 200, 1000], (v) => v + (v === 1 ? ' Signal' : ' Signale') + ' gefangen', (s) => s.stats.events);
  addAch('pre', [1, 5, 10, 25, 50], (v) => v + '× neu gegründet', (s) => s.stats.prestiges);
  addAch('res', [1, 5, 10, 18], (v) => v + (v === 1 ? ' Technologie' : ' Technologien') + ' erforscht', (s) => Object.keys(s.research).length);
  BUILDINGS.forEach((b, i) => addAch('own' + i + '_', [50], () => '50× ' + b.name, (s) => s.owned[i]));

  function fmt(n) {
    if (!isFinite(n)) return '∞';
    if (n < 100) return (Math.floor(n * 10) / 10).toLocaleString('de-DE');
    if (n < 1e6) return Math.floor(n).toLocaleString('de-DE');
    const units = ['Mio', 'Mrd', 'Bio', 'Brd', 'Tril', 'Trd', 'Quad', 'Qrd', 'Quin', 'Qnd'];
    const i = Math.floor(Math.log10(n) / 3) - 2;
    if (i >= units.length) return n.toExponential(2).replace('.', ',').replace('+', '');
    const v = n / Math.pow(10, (i + 2) * 3);
    const digits = v < 10 ? 2 : v < 100 ? 1 : 0;
    const f = Math.pow(10, digits);
    return (Math.floor(v * f) / f).toLocaleString('de-DE', { maximumFractionDigits: digits }) + ' ' + units[i];
  }

  function newState(now) {
    return {
      v: 1,
      ore: 0, fp: 0, runOre: 0, lifeOre: 0,
      owned: BUILDINGS.map(() => 0), labs: 0,
      managers: BUILDINGS.map(() => false), managerOn: BUILDINGS.map(() => true),
      research: {}, cores: 0, coresTotal: 0, artifacts: {}, ach: {},
      stats: { taps: 0, events: 0, prestiges: 0 },
      boostProd: 0, boostTap: 0, nextEvent: 90,
      lastSeen: now || Date.now(), buy: 1
    };
  }

  // Gespeicherte/importierte Daten auf gültige Werte begrenzen.
  function sanitize(raw, now) {
    const s = newState(now);
    if (!raw || typeof raw !== 'object') return s;
    const num = (v, d) => (typeof v === 'number' && isFinite(v) && v >= 0 ? v : d);
    ['ore', 'fp', 'runOre', 'lifeOre', 'labs', 'cores', 'coresTotal', 'boostProd', 'boostTap', 'nextEvent', 'lastSeen']
      .forEach((k) => { s[k] = num(raw[k], s[k]); });
    s.labs = Math.floor(s.labs);
    BUILDINGS.forEach((_, i) => {
      s.owned[i] = Math.floor(num(raw.owned && raw.owned[i], 0));
      s.managers[i] = !!(raw.managers && raw.managers[i]);
      s.managerOn[i] = !(raw.managerOn && raw.managerOn[i] === false);
    });
    RESEARCH.forEach((r) => {
      const l = Math.floor(num(raw.research && raw.research[r.id], 0));
      if (l > 0) s.research[r.id] = r.repeat ? l : 1;
    });
    ARTIFACTS.forEach((a) => {
      const l = Math.floor(num(raw.artifacts && raw.artifacts[a.id], 0));
      if (l > 0) s.artifacts[a.id] = a.max ? Math.min(l, a.max) : l;
    });
    ACHIEVEMENTS.forEach((a) => { if (raw.ach && raw.ach[a.id]) s.ach[a.id] = true; });
    Object.keys(s.stats).forEach((k) => { s.stats[k] = num(raw.stats && raw.stats[k], 0); });
    s.buy = [1, 10, 'max'].includes(raw.buy) ? raw.buy : 1;
    return s;
  }

  const has = (s, id) => (s.research[id] || 0) > 0;
  const art = (s, id) => s.artifacts[id] || 0;

  // Jede Schwelle (10, 25, 50, 100, dann alle 50) verdoppelt das Gebäude.
  function milestones(n) {
    let m = 0;
    if (n >= 10) m++;
    if (n >= 25) m++;
    if (n >= 50) m++;
    if (n >= 100) m += Math.floor((n - 50) / 50);
    return m;
  }
  function nextMilestone(n) {
    if (n < 10) return 10;
    if (n < 25) return 25;
    if (n < 50) return 50;
    return (Math.floor(n / 50) + 1) * 50;
  }

  function globalMult(s) {
    let m = (1 + 0.02 * s.coresTotal) * (1 + 0.25 * art(s, 'reactor')) * (1 + 0.01 * Object.keys(s.ach).length);
    if (has(s, 'drill')) m *= 1.25;
    if (has(s, 'power')) m *= 1.5;
    if (has(s, 'ai')) m *= 2;
    if (has(s, 'quant')) m *= 3;
    m *= 1 + 0.1 * (s.research.opt || 0);
    return m;
  }

  function buildingRate(s, i) {
    return BUILDINGS[i].prod * s.owned[i] * Math.pow(2, milestones(s.owned[i])) * globalMult(s);
  }
  // Erz pro Sekunde ohne zeitlich begrenzte Boosts.
  function baseRate(s) {
    let r = 0;
    for (let i = 0; i < BUILDINGS.length; i++) if (s.owned[i]) r += buildingRate(s, i);
    return r;
  }
  const rate = (s) => baseRate(s) * (s.boostProd > 0 ? 3 : 1);
  function fpRate(s) {
    let r = LAB.prod * s.labs * Math.pow(2, milestones(s.labs)) * (1 + 0.005 * s.coresTotal);
    if (has(s, 'peer')) r *= 2;
    if (has(s, 'deep')) r *= 2;
    return r;
  }

  function tapValue(s) {
    let base = globalMult(s) * (1 + 0.5 * art(s, 'tap'));
    if (has(s, 'glove')) base *= 3;
    const share = 0.05 + (has(s, 'link') ? 0.05 : 0);
    return (base + baseRate(s) * share) * (s.boostTap > 0 ? 10 : 1) * (s.boostProd > 0 ? 3 : 1);
  }

  function gain(s, ore) { s.ore += ore; s.runOre += ore; s.lifeOre += ore; }

  function tap(s) { const v = tapValue(s); gain(s, v); s.stats.taps++; return v; }

  const growthFor = (i) => (i === 'lab' ? LAB.growth : GROWTH);
  const countOf = (s, i) => (i === 'lab' ? s.labs : s.owned[i]);
  function unitCost(s, i) {
    const base = i === 'lab' ? LAB.cost : BUILDINGS[i].cost;
    return base * Math.pow(growthFor(i), countOf(s, i)) * (has(s, 'bulk') ? 0.9 : 1);
  }
  function bulkCost(s, i, k) {
    const g = growthFor(i);
    return unitCost(s, i) * (Math.pow(g, k) - 1) / (g - 1);
  }
  function maxAffordable(s, i) {
    const g = growthFor(i);
    let k = Math.max(0, Math.floor(Math.log(s.ore * (g - 1) / unitCost(s, i) + 1) / Math.log(g)));
    while (k > 0 && bulkCost(s, i, k) > s.ore) k--;
    return k;
  }
  function buyAmount(s, i) { return s.buy === 'max' ? Math.max(1, maxAffordable(s, i)) : s.buy; }
  function buy(s, i, k) {
    const c = bulkCost(s, i, k);
    if (k < 1 || c > s.ore) return false;
    s.ore -= c;
    if (i === 'lab') s.labs += k; else s.owned[i] += k;
    return true;
  }

  const managerCost = (i) => BUILDINGS[i].cost * 200;
  function hireManager(s, i) {
    if (!has(s, 'auto') || s.managers[i] || s.ore < managerCost(i)) return false;
    s.ore -= managerCost(i);
    s.managers[i] = true;
    return true;
  }
  // Verwalter geben höchstens 10 % des Vorrats je Kauf aus, damit man noch sparen kann.
  function runManagers(s) {
    if (!has(s, 'auto')) return;
    for (let i = BUILDINGS.length - 1; i >= 0; i--) {
      if (!s.managers[i] || !s.managerOn[i]) continue;
      for (let n = 0; n < 10 && unitCost(s, i) <= s.ore * 0.1; n++) buy(s, i, 1);
    }
  }

  const researchCost = (s, r) => (r.repeat ? r.cost * Math.pow(r.growth, s.research[r.id] || 0) : r.cost);
  const researchOpen = (s, r) => (!r.req || has(s, r.req)) && (r.repeat || !has(s, r.id));
  function doResearch(s, id) {
    const r = RESEARCH.find((x) => x.id === id);
    if (!r || !researchOpen(s, r)) return false;
    const c = researchCost(s, r);
    if (s.fp < c) return false;
    s.fp -= c;
    s.research[id] = (s.research[id] || 0) + 1;
    return true;
  }

  const artifactCost = (s, a) => Math.ceil(a.cost * Math.pow(a.growth, art(s, a.id)));
  function buyArtifact(s, id) {
    const a = ARTIFACTS.find((x) => x.id === id);
    if (!a || (a.max && art(s, id) >= a.max)) return false;
    const c = artifactCost(s, a);
    if (s.cores < c) return false;
    s.cores -= c;
    s.artifacts[id] = art(s, id) + 1;
    return true;
  }

  const MIN_CORES = 5;
  const coresFor = (life) => Math.floor(Math.cbrt(life / 1e9));
  const pendingCores = (s) => Math.max(0, coresFor(s.lifeOre) - s.coresTotal);
  const oreForCores = (c) => Math.pow(c, 3) * 1e9;
  function prestige(s) {
    const c = pendingCores(s);
    if (c < MIN_CORES) return false;
    s.cores += c;
    s.coresTotal += c;
    s.stats.prestiges++;
    s.ore = art(s, 'start') ? 1000 * Math.pow(10, art(s, 'start') - 1) : 0;
    s.fp = 0; s.runOre = 0; s.labs = 0; s.research = {};
    s.owned = BUILDINGS.map(() => 0);
    if (art(s, 'memory')) s.research.auto = 1;
    else s.managers = BUILDINGS.map(() => false);
    s.boostProd = 0; s.boostTap = 0;
    return true;
  }

  const offlineShare = (s) => 0.25 + (has(s, 'sleep') ? 0.05 : 0) + (has(s, 'dream') ? 0.05 : 0) + 0.05 * art(s, 'cryo');
  const offlineCapHours = (s) => 12 + (has(s, 'bunker') ? 4 : 0) + 2 * art(s, 'cryo');
  // Zeit mit geschlossener App: reduziertes Tempo, keine Boosts, gedeckelt.
  function away(s, seconds) {
    const t = Math.min(Math.max(0, seconds), offlineCapHours(s) * 3600);
    const ore = baseRate(s) * offlineShare(s) * t;
    const fp = fpRate(s) * offlineShare(s) * t;
    gain(s, ore);
    s.fp += fp;
    s.boostProd = Math.max(0, s.boostProd - seconds);
    s.boostTap = Math.max(0, s.boostTap - seconds);
    return { ore, fp, counted: t };
  }

  // Ein Zeitschritt mit geöffneter App.
  function tick(s, dt) {
    gain(s, rate(s) * dt);
    s.fp += fpRate(s) * dt;
    if (has(s, 'bot')) gain(s, tapValue(s) * 2 * dt);
    s.boostProd = Math.max(0, s.boostProd - dt);
    s.boostTap = Math.max(0, s.boostTap - dt);
    runManagers(s);
    if (has(s, 'autor')) {
      RESEARCH.forEach((r) => { if (researchOpen(s, r)) doResearch(s, r.id); });
    }
  }

  function checkAchievements(s) {
    const fresh = [];
    ACHIEVEMENTS.forEach((a) => {
      if (!s.ach[a.id] && a.test(s)) { s.ach[a.id] = true; fresh.push(a); }
    });
    return fresh;
  }

  // Signale: seltene Boni, die nur bei geöffneter App erscheinen.
  const eventDelay = (s, rnd) => (240 + 240 * rnd) * (1 - 0.1 * art(s, 'magnet'));
  const eventStay = (s) => 12 + (has(s, 'radar') ? 6 : 0);
  function catchEvent(s, type) {
    const len = has(s, 'lens') ? 1.5 : 1;
    s.stats.events++;
    if (type === 'surge') {
      s.boostProd = 60 * len;
      return 'Sonnensturm: Produktion ×3 für ' + Math.round(60 * len) + ' Sekunden';
    }
    if (type === 'frenzy') {
      s.boostTap = 20 * len;
      return 'Überladung: Tippen ×10 für ' + Math.round(20 * len) + ' Sekunden';
    }
    const v = Math.max(50 * globalMult(s), baseRate(s) * 300) * (has(s, 'cargo') ? 2 : 1);
    gain(s, v);
    return 'Frachtkapsel geborgen: +' + fmt(v) + ' Erz';
  }

  const api = {
    BUILDINGS, LAB, RESEARCH, ARTIFACTS, ACHIEVEMENTS, MIN_CORES,
    fmt, newState, sanitize, has, art, milestones, nextMilestone, globalMult,
    buildingRate, baseRate, rate, fpRate, tapValue, tap, unitCost, bulkCost, maxAffordable,
    buyAmount, buy, managerCost, hireManager, researchCost, researchOpen, doResearch,
    artifactCost, buyArtifact, pendingCores, oreForCores, coresFor, prestige,
    offlineShare, offlineCapHours, away, tick, checkAchievements, eventDelay, eventStay, catchEvent
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Game = api;
})(this);
