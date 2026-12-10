import { RULES, RULE_ORDER, LIMITS, DEFAULTS, plan, maxGroup } from './asym.js';
import * as sfx from './audio.js';

// ---------- Themes (same as Targeting Solution) ----------
const BODY_THEMES = [
  { id: 'olive', name: 'OLIVE DRAB', color: '#5a5f32' },
  { id: 'navy', name: 'NAVY', color: '#22314f' },
  { id: 'tan', name: 'DESERT TAN', color: '#b89d6b' },
  { id: 'gray', name: 'GUNMETAL', color: '#6a6e70' },
  { id: 'black', name: 'BLACK', color: '#1e1f20' },
];
const LCD_THEMES = [
  { id: 'wht-red', name: 'WHT/RED', fg: '#fff1ea', bg: '#b0221c' },
  { id: 'blk-org', name: 'BLK/ORG', fg: '#1a0d04', bg: '#ff8a1e' },
  { id: 'wht-org', name: 'WHT/ORG', fg: '#fff7ea', bg: '#d9661a' },
  { id: 'amb-blk', name: 'AMB/BLK', fg: '#ffb000', bg: '#140c04' },
  { id: 'grn-blk', name: 'GRN/BLK', fg: '#62ff7e', bg: '#08120a' },
  { id: 'blk-grn', name: 'BLK/GRN', fg: '#1d2913', bg: '#9db278' },
  { id: 'cyn-blu', name: 'CYN/BLU', fg: '#a8ecff', bg: '#0b2a6a' },
];
const UNIT_THEMES = [
  { id: 'cyn-mag', name: 'CYN/MAG', you: '#1fe4ff', opf: '#ff2fd2' },
  { id: 'grn-ylw', name: 'GRN/YLW', you: '#3dff4f', opf: '#ffe21a' },
  { id: 'blu-org', name: 'BLU/ORG', you: '#2f86ff', opf: '#ff8a1e' },
  { id: 'wht-pnk', name: 'WHT/PNK', you: '#f4f4f4', opf: '#ff3f6c' },
];

// ---------- Controls ----------
const SIDE = { you: 'YOU', opfor: 'OPF' };
const sideCls = (s) => (s === 'you' ? 'you' : 'opf');
const CONTROLS = [
  {
    key: 'you',
    label: 'YOU',
    cap: 'YOU',
    repeat: true,
    fmt: (v) => `<span class="cell-chip you"></span>${v}`,
    step: (v, d) => clamp(v + d, LIMITS.you),
  },
  {
    key: 'opfor',
    label: 'OPFOR',
    cap: 'OPFOR',
    repeat: true,
    fmt: (v) => `<span class="cell-chip opf"></span>${v}`,
    step: (v, d) => clamp(v + d, LIMITS.opfor),
  },
  {
    key: 'init',
    label: 'INIT',
    cap: 'INITIATIVE',
    fmt: (v) => SIDE[v],
    step: (v) => (v === 'you' ? 'opfor' : 'you'),
  },
  {
    key: 'rule',
    label: 'RULE',
    cap: 'RULES',
    fmt: (v) => RULES[v].label,
    step: (v, d) => RULE_ORDER[(RULE_ORDER.indexOf(v) + d + RULE_ORDER.length) % RULE_ORDER.length],
  },
];
function clamp(v, { min, max }) {
  return Math.max(min, Math.min(max, v));
}

// ---------- State ----------
let state = { ...DEFAULTS };
let current = null; // the plotted plan
let cursor = 0; // index of the pair that is up now (== moves.length when done)
let runId = 0;
let animating = false;
let skipAnim = false;
let plotNodes = null;

const $ = (id) => document.getElementById(id);
const els = {
  lcdSetup: $('lcdSetup'),
  lcdPlot: $('lcdPlot'),
  lcdRow: $('lcdRow'),
  lcdStatus: $('lcdStatus'),
  plotStatus: $('plotStatus'),
  plotGrid: $('plotGrid'),
  controls: $('controls'),
  led: $('led'),
  cfg: $('cfg'),
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const portrait = window.matchMedia('(orientation: portrait)');

// ---------- Prefs ----------
const PREF_KEY = 'asym-prefs';
function loadPrefs() {
  try {
    return JSON.parse(localStorage.getItem(PREF_KEY)) || {};
  } catch {
    return {};
  }
}
function savePrefs() {
  try {
    const b = document.body.dataset;
    localStorage.setItem(
      PREF_KEY,
      JSON.stringify({ body: b.body, lcd: b.lcd, units: b.units, sound: sfx.isSoundEnabled(), state })
    );
  } catch {
    /* storage unavailable */
  }
}

// ---------- Build UI ----------
const valueCells = {};
function buildControls() {
  for (const c of CONTROLS) {
    const cell = document.createElement('div');
    cell.className = 'lcd-cell';
    cell.innerHTML = `<div class="cell-cap">${c.cap}</div><div class="cell-val"></div>`;
    els.lcdRow.appendChild(cell);
    valueCells[c.key] = cell;

    const col = document.createElement('div');
    col.className = 'ctl';
    col.innerHTML = `
      <div class="ctl-label">${c.label}</div>
      <div class="ctl-well">
        <button class="arrow up" type="button" aria-label="${c.label} up"><svg viewBox="0 0 14 8" shape-rendering="crispEdges"><path d="M6 0h2v1h1v1h1v1h1v1h1v1h1v1h1v2H0V6h1V5h1V4h1V3h1V2h1V1h1z"/></svg></button>
        <button class="arrow down" type="button" aria-label="${c.label} down"><svg viewBox="0 0 14 8" shape-rendering="crispEdges"><path d="M0 0h14v2h-1v1h-1v1h-1v1h-1v1H9v1H8v1H6V7H5V6H4V5H3V4H2V3H1V2H0z"/></svg></button>
      </div>`;
    els.controls.appendChild(col);
    bindArrow(col.querySelector('.up'), c, +1);
    bindArrow(col.querySelector('.down'), c, -1);
  }
}

function bindArrow(btn, ctl, dir) {
  let delayT = null;
  let repT = null;
  const stop = () => {
    clearTimeout(delayT);
    clearInterval(repT);
    btn.classList.remove('pressed');
  };
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    sfx.unlockAudio();
    btn.classList.add('pressed');
    step(ctl, dir);
    if (ctl.repeat) {
      delayT = setTimeout(() => {
        repT = setInterval(() => step(ctl, dir), 110);
      }, 420);
    }
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => btn.addEventListener(ev, stop));
}

function step(ctl, dir) {
  const v = ctl.step(state[ctl.key], dir);
  const changed = v !== state[ctl.key];
  state[ctl.key] = v;
  sfx.sfxKey(changed ? (dir > 0 ? 1.12 : 0.9) : 0.6);
  cancelRun();
  showSetup();
  renderSetup();
  if (changed) {
    blink(valueCells[ctl.key]);
    savePrefs();
  }
}

function blink(el) {
  el.classList.remove('blink');
  void el.offsetWidth;
  el.classList.add('blink');
}

// ---------- Setup view ----------
function renderSetup() {
  for (const c of CONTROLS) valueCells[c.key].querySelector('.cell-val').innerHTML = c.fmt(state[c.key]);
  const p = plan(state.you, state.opfor, state.init, state.rule);
  if (!p.moves.length) {
    els.lcdStatus.innerHTML = `<span class="warn">NO UNITS TO MOVE</span>`;
    return;
  }
  els.lcdStatus.innerHTML =
    `<span>${p.moves.length} ${p.moves.length === 1 ? 'PAIR' : 'PAIRS'}</span>` +
    `<span>${SIDE[p.first]} MOVES 1ST</span>` +
    `<span class="dim">MAX ${maxGroup(p)}/PAIR</span>` +
    `<span class="ready">READY</span>`;
}

function showSetup() {
  els.lcdSetup.hidden = false;
  els.lcdPlot.hidden = true;
}

// ---------- Plot view ----------
function laneLabel(side, ord) {
  return `<span class="sq ${sideCls(side)}"></span><span>${SIDE[side]}</span><span class="ord">${ord}</span>`;
}

function buildPlot(p) {
  const g = els.plotGrid;
  g.innerHTML = '';
  const lanes = [p.first, p.second];
  const heads = [];
  const cells = []; // cells[move][lane] = { el, squares: [] }
  const laneEls = lanes.map((s, i) => {
    const l = document.createElement('div');
    l.className = 'pg-lane';
    l.innerHTML = laneLabel(s, i ? '2ND' : '1ST');
    g.appendChild(l);
    return l;
  });
  for (const mv of p.moves) {
    const h = document.createElement('div');
    h.className = 'pg-head';
    h.textContent = String(mv.n);
    g.appendChild(h);
    heads.push(h);
    const row = lanes.map((side) => {
      const n = mv[side];
      const el = document.createElement('div');
      el.className = 'pg-cell' + (n ? '' : ' empty') + (mv.n > 1 ? ' sep' : '');
      const squares = [];
      for (let i = 0; i < n; i++) {
        const s = document.createElement('span');
        s.className = `sq ${sideCls(side)}`;
        el.appendChild(s);
        squares.push(s);
      }
      if (n >= 5) {
        const c = document.createElement('span');
        c.className = 'cnt';
        c.textContent = String(n);
        el.appendChild(c);
      }
      g.appendChild(el);
      return { el, squares };
    });
    cells.push(row);
  }
  const frame = document.createElement('div');
  frame.className = 'now-frame';
  frame.hidden = true;
  g.appendChild(frame);
  plotNodes = { p, heads, cells, laneEls, frame };
  layoutPlot();
}

// Landscape: lanes are rows, moves run left to right.
// Portrait: lanes are columns, moves run top to bottom.
function layoutPlot() {
  if (!plotNodes) return;
  const { p, heads, cells, laneEls, frame } = plotNodes;
  const g = els.plotGrid;
  const m = p.moves.length;
  const vert = portrait.matches;
  if (vert) {
    g.style.gridTemplateColumns = 'auto minmax(0, 1fr) minmax(0, 1fr)';
    g.style.gridTemplateRows = `auto repeat(${m}, minmax(0, 1fr))`;
  } else {
    g.style.gridTemplateColumns = `auto repeat(${m}, minmax(0, 1fr))`;
    g.style.gridTemplateRows = 'auto minmax(0, 1fr) minmax(0, 1fr)';
  }
  const place = (el, major, minor) => {
    // major = move axis (0 = header), minor = lane axis (0 = header)
    el.style.gridColumn = String((vert ? minor : major) + 1);
    el.style.gridRow = String((vert ? major : minor) + 1);
  };
  laneEls.forEach((l, i) => place(l, 0, i + 1));
  heads.forEach((h, i) => place(h, i + 1, 0));
  cells.forEach((row, i) => row.forEach((c, j) => {
    place(c.el, i + 1, j + 1);
    c.el.style.borderLeft = !vert && i ? '1px dashed color-mix(in srgb, var(--lcd-fg) 30%, transparent)' : '';
    c.el.style.borderTop = vert && i ? '1px dashed color-mix(in srgb, var(--lcd-fg) 30%, transparent)' : '';
  }));
  if (cursor < m) {
    frame.style.gridColumn = vert ? '1 / 4' : String(cursor + 2);
    frame.style.gridRow = vert ? String(cursor + 2) : '1 / 4';
  }
  sizeSquares();
}

// Largest square that fits the biggest group into one cell.
function sizeSquares() {
  if (!plotNodes || els.lcdPlot.hidden) return;
  const cell = plotNodes.cells[0][0].el;
  const cs = getComputedStyle(cell);
  const w = cell.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const h = cell.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  if (w <= 0 || h <= 0) return;
  const k = Math.max(1, maxGroup(plotNodes.p));
  let size = 4;
  for (let s = 46; s >= 4; s--) {
    const gap = Math.max(4, Math.round(s * 0.3)); // room for the 2px black outline
    const cols = Math.floor((w + gap) / (s + gap));
    const rows = Math.floor((h + gap) / (s + gap));
    if (cols * rows >= k) {
      size = s;
      break;
    }
  }
  els.plotGrid.style.setProperty('--sq', `${size}px`);
  els.plotGrid.style.setProperty('--gap', `${Math.max(4, Math.round(size * 0.3))}px`);
}

function renderCursor() {
  if (!plotNodes) return;
  const { p, heads, cells, frame } = plotNodes;
  const m = p.moves.length;
  heads.forEach((h, i) => {
    h.classList.toggle('on', i === cursor);
    h.classList.toggle('done', i < cursor);
  });
  cells.forEach((row, i) => row.forEach((c) => c.el.classList.toggle('done', i < cursor)));
  frame.hidden = cursor >= m || animating;
  layoutPlot();
  if (animating) return;
  if (cursor >= m) {
    els.plotStatus.innerHTML = `<span>${tag()}</span><span class="ready">ALL UNITS MOVED</span>`;
    els.led.className = 'led good';
    return;
  }
  const mv = p.moves[cursor];
  const order = [p.first, p.second]
    .filter((s) => mv[s])
    .map((s) => `${SIDE[s]} ${mv[s]}`)
    .join(' &rsaquo; ');
  els.plotStatus.innerHTML =
    `<span>MOVE ${mv.n}/${m}</span><span>${order}</span>` +
    `<span class="ready dim">LEFT ${SIDE.you} ${mv.left.you} ${SIDE.opfor} ${mv.left.opfor}</span>`;
  els.led.className = 'led busy';
  els.led.style.animationDuration = '600ms';
}

function tag() {
  return `${SIDE.you} ${state.you} v ${SIDE.opfor} ${state.opfor} &middot; ${RULES[state.rule].label}`;
}

async function plotKey() {
  sfx.unlockAudio();
  sfx.sfxBigKey();
  if (animating) {
    skipAnim = true; // second press fast-forwards
    return;
  }
  runPlot();
}

async function runPlot() {
  const p = plan(state.you, state.opfor, state.init, state.rule);
  if (!p.moves.length) {
    sfx.sfxError();
    showSetup();
    els.led.className = 'led bad';
    blink(valueCells.you);
    blink(valueCells.opfor);
    return;
  }
  const id = ++runId;
  animating = true;
  skipAnim = false;
  cursor = 0;
  els.lcdSetup.hidden = true;
  els.lcdPlot.hidden = false;
  els.plotStatus.innerHTML = `<span>${tag()}</span><span class="ready blinkslow">PLOTTING</span>`;
  buildPlot(p);
  renderCursor();
  els.led.style.animationDuration = '';
  els.led.className = 'led busy';
  sfx.sfxFire();
  await sleep(180);
  if (id !== runId) return;

  const total = state.you + state.opfor;
  const delay = Math.max(22, Math.min(90, 1600 / total));
  for (const row of plotNodes.cells) {
    for (const c of row) {
      if (!c.squares.length) continue;
      for (const s of c.squares) {
        s.classList.add('in');
        if (!skipAnim) {
          sfx.sfxTick();
          await sleep(delay);
          if (id !== runId) return;
        }
      }
      if (!skipAnim) {
        sfx.sfxLand(true);
        await sleep(70);
        if (id !== runId) return;
      }
    }
  }
  animating = false;
  sfx.sfxDone(1, 1);
  renderCursor();
}

function nextKey() {
  sfx.unlockAudio();
  sfx.sfxBigKey();
  if (animating) {
    skipAnim = true;
    return;
  }
  if (!plotNodes || els.lcdPlot.hidden) {
    runPlot();
    return;
  }
  const m = plotNodes.p.moves.length;
  if (cursor >= m) {
    cursor = 0; // start the next turn over with the same numbers
    sfx.sfxKey(0.8);
  } else {
    cursor++;
    if (cursor >= m) sfx.sfxDone(1, 1);
    else sfx.sfxLand(true);
  }
  renderCursor();
  if (cursor < m) blink(plotNodes.heads[cursor]);
}

function cancelRun() {
  runId++;
  animating = false;
  els.led.className = 'led';
  els.led.style.animationDuration = '';
}

function reset() {
  sfx.unlockAudio();
  sfx.sfxBigKey();
  cancelRun();
  state = { ...DEFAULTS };
  plotNodes = null;
  showSetup();
  renderSetup();
  Object.values(valueCells).forEach(blink);
  savePrefs();
}

// ---------- Options ----------
function buildSwatches(wrapId, themes, attr, inner) {
  const wrap = $(wrapId);
  for (const t of themes) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `swatch ${attr}-swatch`;
    b.dataset.id = t.id;
    b.innerHTML = inner(t);
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      sfx.unlockAudio();
      sfx.sfxKey();
      document.body.dataset[attr] = t.id;
      markSwatches();
      savePrefs();
    });
    wrap.appendChild(b);
  }
}

function buildOptions() {
  buildSwatches('bodySwatches', BODY_THEMES, 'body', (t) => `<span class="chip" style="background:${t.color}"></span><span class="sw-name">${t.name}</span>`);
  buildSwatches('lcdSwatches', LCD_THEMES, 'lcd', (t) => `<span class="mini" style="background:${t.bg};color:${t.fg}">88</span><span class="sw-name">${t.name}</span>`);
  buildSwatches('unitSwatches', UNIT_THEMES, 'units', (t) => `<span class="mini" style="background:#151613"><i style="background:${t.you}"></i><i style="background:${t.opf}"></i></span><span class="sw-name">${t.name}</span>`);
  $('btnSound').addEventListener('pointerdown', (e) => {
    e.preventDefault();
    sfx.unlockAudio();
    sfx.setSoundEnabled(!sfx.isSoundEnabled());
    sfx.sfxKey();
    markSwatches();
    savePrefs();
  });
  const openCfg = (e) => {
    e.preventDefault();
    sfx.unlockAudio();
    sfx.sfxKey(0.8);
    markSwatches();
    els.cfg.hidden = false;
  };
  const closeCfg = (e) => {
    e.preventDefault();
    sfx.sfxKey(0.8);
    els.cfg.hidden = true;
  };
  $('btnCfg').addEventListener('pointerdown', openCfg);
  $('btnCfgClose').addEventListener('pointerdown', closeCfg);
  els.cfg.addEventListener('pointerdown', (e) => {
    if (e.target === els.cfg) closeCfg(e);
  });
}

function markSwatches() {
  for (const attr of ['body', 'lcd', 'units']) {
    document.querySelectorAll(`.${attr}-swatch`).forEach((b) => b.classList.toggle('active', b.dataset.id === document.body.dataset[attr]));
  }
  const s = $('btnSound');
  s.textContent = sfx.isSoundEnabled() ? 'SOUND: ON' : 'SOUND: OFF';
  s.classList.toggle('active', sfx.isSoundEnabled());
}

// ---------- Big keys ----------
function bindBigKey(el, fn) {
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    el.classList.add('pressed');
    fn();
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => el.addEventListener(ev, () => el.classList.remove('pressed')));
}

// ---------- Init ----------
function init() {
  const prefs = loadPrefs();
  if (BODY_THEMES.some((t) => t.id === prefs.body)) document.body.dataset.body = prefs.body;
  if (LCD_THEMES.some((t) => t.id === prefs.lcd)) document.body.dataset.lcd = prefs.lcd;
  if (UNIT_THEMES.some((t) => t.id === prefs.units)) document.body.dataset.units = prefs.units;
  if (prefs.sound === false) sfx.setSoundEnabled(false);
  const s = prefs.state || {};
  if (Number.isInteger(s.you)) state.you = clamp(s.you, LIMITS.you);
  if (Number.isInteger(s.opfor)) state.opfor = clamp(s.opfor, LIMITS.opfor);
  if (s.init === 'you' || s.init === 'opfor') state.init = s.init;
  if (RULES[s.rule]) state.rule = s.rule;

  buildControls();
  buildOptions();
  renderSetup();
  bindBigKey($('btnPlot'), plotKey);
  bindBigKey($('btnReset'), reset);
  bindBigKey($('btnNext'), nextKey);

  sfx.installAudioUnlock();
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  const resize = () => requestAnimationFrame(layoutPlot);
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 300));
  portrait.addEventListener?.('change', resize);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) resize(); });
  if (document.fonts) document.fonts.ready.then(resize);
  if ('ResizeObserver' in window) new ResizeObserver(() => requestAnimationFrame(sizeSquares)).observe(els.plotGrid);

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

init();
