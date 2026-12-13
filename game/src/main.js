// GRAVEFALL main: loop, input, animation sequencing, specials, campaign flow.
import { W, H, COLS, ROWS, TILE, BX, BY, CLASSES, RELICS } from './config.js';
import { newGame, loadBattlefield, computeReach, targetsFrom, forecast, resolveAttack,
  planEnemy, checkEnd, startPlayerTurn, startEnemyTurn, heroes, foes, unitAt, log,
  addFloater, burst, rangeOf, TOTAL_MAPS } from './world.js';
import { draw, buttons, tileCenter, lift } from './render.js';
import { ensureAudio, sfx } from './audio.js';
import { stageShot } from './shots.js';
import { clamp, dist } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = parseInt(params.get('seed') || '7', 10);
const g = newGame(seed);
g.relics = [];
loadBattlefield(g, 0);
g.screen = 'title';
if (params.get('shot')) stageShot(g, params.get('shot'));

window.render_game_to_text = () => JSON.stringify({
  screen: g.screen, map: g.mapIndex + 1, turn: g.turn, phase: g.phase, graves: g.graves || 0,
  heroes: heroes(g).map(u => [u.cls, u.x, u.y, u.hp]), foes: foes(g).map(u => [u.cls, u.x, u.y, u.hp]),
  selected: g.selected?.cls || null, mode: g.mode, log: g.log[0],
});
window.advanceTime = ms => { step(ms / 1000); draw(ctx, g); };

function select(u) {
  g.selected = u; g.mode = 'move'; g.undoState = null;
  g.reach = u.rooted ? new Map([[u.x + ',' + u.y, { x: u.x, y: u.y, cost: 0, path: [] }]]) : computeReach(g, u);
  g.forecast = null;
  if (!g.muted) sfx.select();
}
function deselect() { g.selected = null; g.mode = 'idle'; g.forecast = null; g.pathPreview = []; }

function animateMove(u, path, done) {
  if (!path.length) { done && done(); return; }
  g.anim = { kind: 'move', u, path: [...path], t: 0, done };
  if (!g.muted) sfx.move();
}
function animateAttack(att, def, events, done) {
  const ranged = dist(att, def) > 1;
  g.anim = { kind: 'attack', att, def, events, t: 0, done, fired: false };
  if (!g.muted) (CLASSES[att.cls].weapon === 'bow' ? sfx.bow : CLASSES[att.cls].weapon === 'staff' ? sfx.fire : sfx.swing)();
  if (ranged) {
    const a = tileCenter(att.x, att.y), b = tileCenter(def.x, def.y);
    g.projectiles.push({ x: a.x + 14, y: a.y - 26, tx: b.x, ty: b.y - 14, t: 0, dur: 0.34,
      vx: (b.x - a.x) / 0.34, vy: (b.y - 14 - (a.y - 26)) / 0.34 - 190,
      color: CLASSES[att.cls].weapon === 'staff' ? '#ff8a3d' : '#8a6238', r: CLASSES[att.cls].weapon === 'staff' ? 8 : 4 });
  }
}
function showEvents(events) {
  for (const e of events) {
    const c = tileCenter(e.def.x, e.def.y);
    if (e.type === 'hit' || e.type === 'counter') {
      addFloater(g, e.def.x, e.def.y, `-${e.dmg}`, e.type === 'counter' ? '#ffb03d' : '#fff');
      burst(g, c.x, c.y - 10, '#ff6b4a', 12); if (!g.muted) sfx.hit();
    } else if (e.type === 'crit') {
      addFloater(g, e.def.x, e.def.y, `CRIT -${e.dmg}!`, '#ffd65a', true);
      burst(g, c.x, c.y - 12, '#ffd65a', 24, 190); g.shake = 0.22; if (!g.muted) sfx.crit();
    } else if (e.type === 'miss') {
      addFloater(g, e.def.x, e.def.y, `MISS${e.why && e.why.includes('cover') ? ' (cover)' : ''}`, '#bfe8ff');
      if (!g.muted) sfx.miss();
    } else if (e.type === 'die') {
      burst(g, c.x, c.y - 8, '#a5d68a', 26, 150);
      burst(g, c.x, c.y - 16, '#ff6b9a', 12, 110);
      addFloater(g, e.def.x, e.def.y, '⚰ GRAVE', '#2e8a4a', true);
      if (!g.muted) sfx.die();
    }
  }
}
function finishAction(u) {
  u.acted = true; deselect();
  const end = checkEnd(g);
  if (end) return endBattle(end);
  if (g.phase === 'player' && heroes(g).every(h => h.acted)) endPlayerTurn();
}
function endBattle(end) {
  if (end === 'defeat') { g.screen = 'defeat'; if (!g.muted) sfx.defeat(); return; }
  if (!g.muted) sfx.victory();
  if (g.mapIndex + 1 >= TOTAL_MAPS) { g.screen = 'victory'; return; }
  const pool = RELICS.filter(r => !g.relics.includes(r.id));
  g.relicChoices = [];
  for (let i = 0; i < 3 && pool.length; i++)
    g.relicChoices.push(pool.splice(g.rng.int(pool.length), 1)[0]);
  g.screen = g.relicChoices.length ? 'relic' : 'play';
  if (!g.relicChoices.length) loadBattlefield(g, g.mapIndex + 1);
}
function endPlayerTurn() {
  deselect(); startEnemyTurn(g);
  if (!g.muted) sfx.turn();
  g.enemyTimer = 0.55;
}
function enemyStep() {
  const u = g.queue.find(q => !q.dead);
  if (!u) {
    const end = checkEnd(g);
    if (end) return endBattle(end);
    startPlayerTurn(g); if (!g.muted) sfx.turn();
    return;
  }
  g.queue = g.queue.filter(q => q !== u);
  if (u.rooted) { u.rooted = false; log(g, `${u.name} is rooted and cannot move.`); g.enemyTimer = 0.3; return; }
  const plan = planEnemy(g, u);
  const path = plan.node ? plan.node.path : [];
  animateMove(u, path, () => {
    if (plan.node) { u.x = plan.node.x; u.y = plan.node.y; }
    if (plan.target && !plan.target.dead) {
      const events = resolveAttack(g, u, plan.target);
      animateAttack(u, plan.target, events, () => { showEvents(events); afterEnemy(u); });
    } else afterEnemy(u);
  });
}
function afterEnemy(u) {
  const end = checkEnd(g);
  if (end) return endBattle(end);
  g.enemyTimer = 0.32;
}

function doAttack(att, def, opts = {}) {
  const events = resolveAttack(g, att, def, opts);
  animateAttack(att, def, events, () => { showEvents(events); finishAction(att); });
}
function doSpecial(u) {
  const sp = CLASSES[u.cls].special;
  g.mode = 'special';
  if (u.cls === 'knight') { // Shield Wall: instant
    u.shield = 6; u.taunt = true; u.cd = sp.cd;
    addFloater(g, u.x, u.y, '⛨ SHIELD WALL', '#4fc3e8', true);
    log(g, `${u.name} raises Shield Wall (+6 DEF, taunt).`);
    finishAction(u); return;
  }
  if (u.cls === 'warden') {
    u.cd = sp.cd;
    for (const h of heroes(g)) if (dist(u, h) <= 1) { h.shield = Math.max(h.shield, 5); addFloater(g, h.x, h.y, '⛨ +5 DEF', '#4fc3e8'); }
    log(g, `${u.name}'s Aegis shields adjacent allies.`);
    finishAction(u); return;
  }
  if (u.cls === 'druid') {
    u.cd = sp.cd; let healed = 0;
    for (const h of heroes(g)) if (g.grid[h.y][h.x] === 'G') {
      h.hp = Math.min(h.maxhp, h.hp + 8); healed++;
      const c = tileCenter(h.x, h.y); burst(g, c.x, c.y, '#7dff9a', 16);
      addFloater(g, h.x, h.y, '+8 ❀', '#7dff9a');
    }
    log(g, `${u.name} blooms every grave${healed ? ` — ${healed} healed` : ' (no hero on a grave)'}.`);
    if (!g.muted) sfx.heal();
    finishAction(u); return;
  }
  if (u.cls === 'golem') {
    u.cd = sp.cd; g.shake = 0.3;
    const c = tileCenter(u.x, u.y); burst(g, c.x, c.y + 16, '#c9a86a', 34, 220);
    for (const t of foes(g).filter(t2 => dist(u, t2) <= 1)) {
      t.hp -= 6; t.rooted = true; t.flash = 0.25;
      addFloater(g, t.x, t.y, '-6 ⚓', '#ffd65a');
      if (t.hp <= 0) { const ev = []; /* reuse kill path via resolveAttack-free death */ t.hp = 1; }
    }
    log(g, `${u.name} slams the earth — adjacent foes rooted.`);
    if (!g.muted) sfx.crit();
    finishAction(u); return;
  }
  if (u.cls === 'cleric') { g.mode = 'heal'; g.targets = heroes(g).filter(h => dist(u, h) <= 3); return; }
  if (u.cls === 'rogue') {
    g.mode = 'shadow'; g.reach = new Map();
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++)
      if (dist(u, { x, y }) <= 4 && !unitAt(g, x, y) && !['~', '#'].includes(g.grid[y][x]))
        g.reach.set(x + ',' + y, { x, y, cost: 0, path: [] });
    return;
  }
  // targeted specials: archer pin, mage nova, lancer charge, alchemist acid, crossbow pierce, shaman chain
  g.targets = targetsFrom(g, u);
  if (u.cls === 'lancer') g.targets = foes(g).filter(t => dist(u, t) <= 2);
  if (!g.targets.length) { log(g, 'No target in range for ' + sp.name + '.'); g.mode = 'move'; }
}
function resolveSpecialTarget(u, t) {
  const sp = CLASSES[u.cls].special;
  u.cd = sp.cd - (g.relics.includes('hourglass') ? 1 : 0);
  if (u.cls === 'mage') { // Ember Nova splash
    const events = resolveAttack(g, u, t, { nova: true });
    for (const o of foes(g).filter(o2 => o2 !== t && dist(t, o2) <= 1)) {
      const dmg = Math.max(1, Math.round(forecast(g, u, o).dmg / 2));
      o.hp -= dmg; o.flash = 0.25;
      events.push({ type: 'hit', att: u, def: o, dmg });
      if (o.hp <= 0 && !o.dead) { o.hp = 1; events.push(...resolveAttack(g, u, o, { nova: true, noCounter: true })); }
    }
    const c = tileCenter(t.x, t.y); burst(g, c.x, c.y - 10, '#ff8a3d', 40, 260); g.shake = 0.25;
    log(g, `${u.name}'s Ember Nova erupts!`);
    animateAttack(u, t, events, () => { showEvents(events); finishAction(u); });
  } else if (u.cls === 'archer') {
    const events = resolveAttack(g, u, t);
    if (!t.dead) { t.rooted = true; addFloater(g, t.x, t.y, '⚓ PINNED', '#ffd65a'); }
    log(g, `${u.name} pins ${t.name} in place.`);
    animateAttack(u, t, events, () => { showEvents(events); finishAction(u); });
  } else if (u.cls === 'alchemist') {
    const events = resolveAttack(g, u, t);
    for (const o of foes(g).filter(o2 => dist(t, o2) <= 1)) {
      o.def = Math.max(0, o.def - 3); addFloater(g, o.x, o.y, 'DEF -3', '#e8d44f');
    }
    log(g, `${u.name}'s acid flask melts armor.`);
    animateAttack(u, t, events, () => { showEvents(events); finishAction(u); });
  } else if (u.cls === 'shaman') {
    const events = resolveAttack(g, u, t);
    const others = foes(g).filter(o => o !== t).sort((a, b) => dist(t, a) - dist(t, b)).slice(0, 2);
    for (const o of others) {
      const dmg = Math.max(1, Math.round(forecast(g, u, o).dmg / 2));
      o.hp -= dmg; o.flash = 0.25; events.push({ type: 'hit', att: u, def: o, dmg });
      if (o.hp <= 0 && !o.dead) { o.hp = 1; events.push(...resolveAttack(g, u, o, { nova: true, noCounter: true })); }
    }
    log(g, `Chain lightning arcs through ${1 + others.length} foes!`);
    animateAttack(u, t, events, () => { showEvents(events); finishAction(u); });
  } else if (u.cls === 'crossbow') {
    const savedDef = t.def, savedShield = t.shield;
    t.def = 0; t.shield = 0;
    const events = resolveAttack(g, u, t, { nova: true });
    t.def = savedDef; t.shield = savedShield;
    log(g, `${u.name}'s piercing bolt ignores cover and armor.`);
    animateAttack(u, t, events, () => { showEvents(events); finishAction(u); });
  } else { // lancer charge
    const bonus = (u.movedTiles || 0) >= 3 ? 4 : 0;
    u.atk += bonus;
    const events = resolveAttack(g, u, t);
    u.atk -= bonus;
    log(g, `${u.name} charges${bonus ? ' (+4 damage)' : ''}!`);
    animateAttack(u, t, events, () => { showEvents(events); finishAction(u); });
  }
}

// ---- input -----------------------------------------------------------------
function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
}
function tileAtPos(p) {
  const x = Math.floor((p.x - BX) / TILE);
  // account for tile lift approximately by trying rows bottom-up
  for (let y = ROWS - 1; y >= 0; y--) {
    const top = BY + y * TILE - lift(x, y);
    if (x >= 0 && x < COLS && p.y >= top && p.y < top + TILE) return { x, y };
  }
  return null;
}
canvas.addEventListener('mousemove', e => {
  const p = canvasPos(e), t = tileAtPos(p);
  g.hover = t;
  g.hoverUnit = t ? unitAt(g, t.x, t.y) : null;
  g.forecast = null; g.pathPreview = [];
  if (!t || !g.selected) return;
  if ((g.mode === 'attack' || g.mode === 'special') && g.targets.includes(g.hoverUnit)) {
    g.forecast = forecast(g, g.selected, g.hoverUnit);
    g.forecastTarget = g.hoverUnit;
  }
  if (g.mode === 'move') {
    const node = g.reach.get(t.x + ',' + t.y);
    if (node) g.pathPreview = node.path;
  }
});
canvas.addEventListener('click', e => {
  ensureAudio();
  const p = canvasPos(e);
  const btn = buttons.find(b => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  if (btn) return onButton(btn.id);
  if (g.screen !== 'play' || g.phase !== 'player' || g.anim) return;
  const t = tileAtPos(p);
  if (!t) return;
  const clicked = unitAt(g, t.x, t.y);
  if (g.mode === 'attack' && g.selected && g.targets.includes(clicked))
    return doAttack(g.selected, clicked);
  if (g.mode === 'special' && g.selected && g.targets.includes(clicked))
    return resolveSpecialTarget(g.selected, clicked);
  if (g.mode === 'heal' && g.selected && g.targets.includes(clicked)) {
    const u = g.selected;
    u.cd = CLASSES.cleric.special.cd;
    clicked.hp = Math.min(clicked.maxhp, clicked.hp + 14);
    addFloater(g, clicked.x, clicked.y, '+14 ✚', '#7dff9a', true);
    const c = tileCenter(clicked.x, clicked.y); burst(g, c.x, c.y - 10, '#7dff9a', 20);
    log(g, `${u.name} mends ${clicked.name} for 14.`);
    if (!g.muted) sfx.heal();
    return finishAction(u);
  }
  if ((g.mode === 'move' || g.mode === 'shadow') && g.selected) {
    const node = g.reach.get(t.x + ',' + t.y);
    if (node && (node.path.length || g.mode === 'shadow')) {
      const u = g.selected;
      if (g.mode === 'shadow') {
        burst(g, tileCenter(u.x, u.y).x, tileCenter(u.x, u.y).y, '#b48ce8', 22);
        u.x = t.x; u.y = t.y; u.px = t.x; u.py = t.y; u.cd = CLASSES.rogue.special.cd;
        burst(g, tileCenter(t.x, t.y).x, tileCenter(t.x, t.y).y, '#b48ce8', 22);
        log(g, `${u.name} shadowsteps!`);
        g.mode = 'idle'; g.reach = new Map();
        return;
      }
      g.undoState = { u, x: u.x, y: u.y };
      u.movedTiles = node.path.length;
      animateMove(u, node.path, () => {
        u.x = node.x; u.y = node.y; u.moved = true;
        g.mode = 'idle'; g.reach = new Map(); g.pathPreview = [];
        // auto-open attack if targets in range
        const tg = targetsFrom(g, u);
        if (tg.length) { g.mode = 'attack'; g.targets = tg; }
      });
      return;
    }
  }
  if (clicked && clicked.side === 'hero' && !clicked.acted) return select(clicked);
  if (clicked && clicked.side === 'hero' && clicked.acted) { g.selected = clicked; g.mode = 'idle'; return; }
  deselect();
});
function onButton(id) {
  ensureAudio();
  if (id === 'start') { g.relics = []; g.kills = 0; g.losses = 0; loadBattlefield(g, 0); return; }
  if (id === 'daily') {
    const d = new Date();
    g.seed = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
    g.relics = []; loadBattlefield(g, g.seed % TOTAL_MAPS);
    log(g, `Daily seed ${g.seed} — same battlefield for everyone today.`);
    return;
  }
  if (id === 'restart') { g.relics = []; g.heroLevels = {}; g.kills = 0; g.losses = 0; loadBattlefield(g, 0); return; }
  if (id.startsWith('relic')) {
    const r = g.relicChoices[parseInt(id.slice(5), 10)];
    g.relics.push(r.id);
    log(g, `Relic claimed: ${r.name}.`);
    loadBattlefield(g, g.mapIndex + 1);
    return;
  }
  if (id === 'help') { g.showHelp = true; return; }
  if (id === 'closehelp') { g.showHelp = false; return; }
  if (g.screen !== 'play' || g.anim) return;
  if (id === 'endturn' && g.phase === 'player') return endPlayerTurn();
  const u = g.selected;
  if (!u) return;
  if (id === 'attack') {
    g.targets = targetsFrom(g, u);
    if (g.targets.length) g.mode = 'attack';
    else log(g, 'No foe in range — move closer (archers need distance 2+).');
  } else if (id === 'special') doSpecial(u);
  else if (id === 'wait') finishAction(u);
  else if (id === 'cancel') { g.mode = u.moved ? 'idle' : 'move'; g.forecast = null; if (g.mode === 'move') select(u); }
  else if (id === 'undo' && g.undoState) {
    const s = g.undoState;
    s.u.x = s.x; s.u.y = s.y; s.u.px = s.x; s.u.py = s.y; s.u.moved = false;
    g.undoState = null; select(s.u);
  }
}
window.addEventListener('keydown', e => {
  ensureAudio();
  if (e.key === 'Escape') { g.showHelp = false; if (g.selected) { g.mode = 'idle'; g.forecast = null; } }
  else if (e.key === ' ' && g.screen === 'play' && g.phase === 'player' && !g.anim) { e.preventDefault(); endPlayerTurn(); }
  else if (e.key === 'h' || e.key === 'H') g.showHelp = !g.showHelp;
  else if (e.key === 'm' || e.key === 'M') g.muted = !g.muted;
  else if (e.key === 'Tab' && g.screen === 'play' && g.phase === 'player') {
    e.preventDefault();
    const ready = heroes(g).filter(u => !u.acted);
    if (ready.length) select(ready[(ready.indexOf(g.selected) + 1) % ready.length]);
  } else if ((e.key === 'Enter') && g.screen === 'title') onButton('start');
});

// ---- loop ------------------------------------------------------------------
function step(dt) {
  g.t += dt;
  if (g.bannerT > 0) g.bannerT -= dt;
  if (g.shake > 0) g.shake -= dt;
  for (const u of g.units) {
    if (u.flash > 0) u.flash -= dt;
    if (u.levelUpFx > 0) u.levelUpFx -= dt;
    // ease display pos toward logical pos when not animating
    if (!g.anim || g.anim.u !== u) { u.px += (u.x - u.px) * Math.min(1, dt * 10); u.py += (u.y - u.py) * Math.min(1, dt * 10); }
  }
  g.particles = g.particles.filter(p => (p.t += dt) < p.life);
  for (const p of g.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; }
  g.floaters = g.floaters.filter(f => (f.t += dt) < 1.5);
  g.projectiles = g.projectiles.filter(p => {
    p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 380 * dt;
    return p.t < p.dur;
  });
  if (g.anim) {
    const a = g.anim; a.t += dt;
    if (a.kind === 'move') {
      const total = a.path.length, prog = a.t / 0.16;
      const i = Math.min(total - 1, Math.floor(prog)), frac = clamp(prog - i, 0, 1);
      const from = i === 0 ? { x: a.u.x, y: a.u.y } : a.path[i - 1];
      const to = a.path[i];
      a.u.px = from.x + (to.x - from.x) * frac;
      a.u.py = from.y + (to.y - from.y) * frac - Math.sin(frac * Math.PI) * 0.12;
      a.u.face = to.x >= from.x ? 1 : a.u.face;
      if (prog >= total) { a.u.px = to.x; a.u.py = to.y; const d = a.done; g.anim = null; d && d(); }
    } else if (a.kind === 'attack') {
      const att = a.att, def = a.def;
      const lunge = dist(att, def) <= 1 ? Math.sin(clamp(a.t / 0.42, 0, 1) * Math.PI) * 0.34 : 0;
      att.px = att.x + (def.x - att.x) * lunge;
      att.py = att.y + (def.y - att.y) * lunge;
      if (a.t >= 0.46) { att.px = att.x; att.py = att.y; const d = a.done; g.anim = null; d && d(); }
    }
  } else if (g.screen === 'play' && g.phase === 'enemy') {
    g.enemyTimer -= dt;
    if (g.enemyTimer <= 0) enemyStep();
  }
}
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  step(dt);
  ctx.save();
  if (g.shake > 0) ctx.translate((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 7);
  draw(ctx, g);
  ctx.restore();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
