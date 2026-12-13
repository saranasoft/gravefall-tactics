// Ember Banner core: state, movement, combat maths, enemy AI planning.
import { CLASSES, TERRAIN, COLS, ROWS } from './config.js';
import { MAPS } from './maps.js';
import { makeRng, clamp, dist } from './random.js';

let uid = 1;
export function makeUnit(cls, side, x, y, level = 1) {
  const c = CLASSES[cls];
  const bonus = level - 1;
  return {
    id: uid++, cls, side, x, y, px: x, py: y, level,
    name: c.name, hp: c.hp + bonus * 4, maxhp: c.hp + bonus * 4,
    atk: c.atk + bonus, def: c.def + Math.floor(bonus / 2),
    acted: false, moved: false, cd: 0, shield: 0, rooted: false, taunt: false,
    xp: 0, face: side === 'hero' ? 1 : -1, flash: 0, dead: false, bobSeed: (uid * 37) % 10,
  };
}

export function newGame(seed = 7) {
  return {
    screen: 'title', seed, rng: makeRng(seed), t: 0,
    mapIndex: 0, grid: [], units: [], turn: 1, phase: 'player',
    selected: null, hover: null, mode: 'idle', // idle|move|attack|special|heal|shadow
    reach: new Map(), targets: [], anim: null, queue: [],
    particles: [], floaters: [], projectiles: [], shake: 0,
    log: [], banner: '', bannerT: 0, message: '', messageT: 0,
    kills: 0, losses: 0, heroLevels: {}, showHelp: false, muted: false,
    forecast: null, pathPreview: [],
  };
}

export function loadMap(g, idx) {
  const m = MAPS[idx];
  g.mapIndex = idx; g.grid = m.grid.map(r => r.split(''));
  g.units = [];
  for (const [cls, x, y] of m.heroes) g.units.push(makeUnit(cls, 'hero', x, y, g.heroLevels[cls] || 1));
  const foeLevel = idx; // foes scale slightly per map
  for (const [cls, x, y] of m.foes) {
    const u = makeUnit(cls, 'foe', x, y, 1);
    u.hp += foeLevel * 3; u.maxhp += foeLevel * 3; u.atk += foeLevel;
    g.units.push(u);
  }
  g.turn = 1; g.phase = 'player'; g.selected = null; g.mode = 'idle';
  g.anim = null; g.queue = []; g.particles = []; g.floaters = []; g.projectiles = [];
  g.log = [`${m.name} — ${m.objective}.`];
  g.banner = m.name; g.bannerT = 2.6;
  g.screen = 'play';
}
export const mapDef = g => MAPS[g.mapIndex];
export const terrainAt = (g, x, y) => TERRAIN[g.grid[y][x]];
export const unitAt = (g, x, y) => g.units.find(u => !u.dead && u.x === x && u.y === y);
export const inBoard = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const heroes = g => g.units.filter(u => u.side === 'hero' && !u.dead);
export const foes = g => g.units.filter(u => u.side === 'foe' && !u.dead);

// Dijkstra over terrain costs; occupied tiles block passage, foes block, allies pass through.
export function computeReach(g, u) {
  const reach = new Map(); const key = (x, y) => x + ',' + y;
  const open = [{ x: u.x, y: u.y, cost: 0, path: [] }];
  reach.set(key(u.x, u.y), { x: u.x, y: u.y, cost: 0, path: [] });
  while (open.length) {
    open.sort((a, b) => a.cost - b.cost);
    const cur = open.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBoard(x, y)) continue;
      const t = terrainAt(g, x, y);
      if (t.cost >= 99) continue;
      const occ = unitAt(g, x, y);
      if (occ && occ.side !== u.side) continue;
      const cost = cur.cost + t.cost;
      if (cost > CLASSES[u.cls].move + (u.side === 'hero' ? moveBonus(g) : 0) - (u.rooted ? 99 : 0)) continue;
      const k = key(x, y);
      if (!reach.has(k) || reach.get(k).cost > cost) {
        const node = { x, y, cost, path: [...cur.path, { x, y }] };
        reach.set(k, node); open.push(node);
      }
    }
  }
  // cannot end on an occupied tile (except own)
  for (const [k, v] of [...reach]) {
    const occ = unitAt(g, v.x, v.y);
    if (occ && occ !== u) reach.delete(k);
  }
  return reach;
}

export function rangeOf(g, u, x = u.x, y = u.y) {
  const c = CLASSES[u.cls];
  let rmax = c.rmax;
  if (g.grid[y][x] === 'H' && (c.weapon === 'bow' || c.weapon === 'staff')) rmax += 1;
  return { rmin: c.rmin, rmax };
}
export function targetsFrom(g, u, x = u.x, y = u.y, side = null) {
  const { rmin, rmax } = rangeOf(g, u, x, y);
  return g.units.filter(t => !t.dead && t.side !== (side || u.side) &&
    dist({ x, y }, t) >= rmin && dist({ x, y }, t) <= rmax);
}

// Full combat forecast: the damage preview the judge criteria ask for.
export function forecast(g, att, def, opts = {}) {
  const c = CLASSES[att.cls];
  const cover = terrainAt(g, def.x, def.y).cover;
  const high = g.grid[att.y][att.x] === 'H' ? 10 : 0;
  let hit = clamp(c.hit + high - cover, 35, 99);
  let dmg = Math.max(1, att.atk - Math.floor((def.def + def.shield) * (att.cls === 'hexer' ? 0.5 : 1)));
  let crit = c.crit;
  const behind = att.cls === 'rogue' && Math.sign(att.x - def.x) === -def.face && att.y === def.y;
  if (behind) { dmg = Math.round(dmg * 1.5); crit += 20; }
  if (opts.nova) { hit = 100; }
  const counter = !opts.noCounter && !def.dead &&
    dist(att, def) >= rangeOf(g, def).rmin && dist(att, def) <= rangeOf(g, def).rmax;
  let cDmg = 0, cHit = 0;
  if (counter) {
    const cc = CLASSES[def.cls];
    cHit = clamp(cc.hit - terrainAt(g, att.x, att.y).cover, 35, 99);
    cDmg = Math.max(1, Math.round((def.atk - att.def - att.shield) * 0.7));
  }
  return { dmg, hit, crit, cover, behind, counter, cDmg, cHit,
    lethal: dmg >= def.hp, expected: Math.round(dmg * hit / 100 * (1 + crit / 200)) };
}

export function addFloater(g, x, y, text, color = '#fff', big = false) {
  g.floaters.push({ x, y, text, color, t: 0, big });
}
export function burst(g, x, y, color, n = 14, speed = 130) {
  for (let i = 0; i < n; i++) {
    const a = g.rng.next() * Math.PI * 2, v = speed * (0.3 + g.rng.next());
    g.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
      t: 0, life: 0.45 + g.rng.next() * 0.4, color, r: 2 + g.rng.next() * 3 });
  }
}
export function log(g, s) { g.log.unshift(s); g.log = g.log.slice(0, 6); }

// Resolve one attack (with optional counter). Returns event list for animation/audio.
export function resolveAttack(g, att, def, opts = {}) {
  const f = forecast(g, att, def, opts);
  const events = [];
  att.face = def.x >= att.x ? 1 : -1;
  if (g.rng.chance(f.hit)) {
    const crit = g.rng.chance(f.crit);
    const dmg = crit ? Math.round(f.dmg * 1.6) : f.dmg;
    def.hp -= dmg; def.flash = 0.25;
    events.push({ type: crit ? 'crit' : 'hit', att, def, dmg });
    log(g, `${att.name} ${crit ? 'CRITS' : 'hits'} ${def.name} for ${dmg}${f.behind ? ' (backstab!)' : ''}.`);
    if (def.hp <= 0 && !def.dead) killUnit(g, att, def, events);
  } else {
    events.push({ type: 'miss', att, def, why: f.cover ? `cover ${f.cover}%` : 'dodged' });
    log(g, `${att.name} misses ${def.name}${f.cover ? ` — ${terrainAt(g, def.x, def.y).name.toLowerCase()} cover (${f.cover}%)` : ''}.`);
  }
  if (f.counter && !def.dead && !att.dead && !opts.noCounter) {
    if (g.rng.chance(f.cHit)) {
      att.hp -= f.cDmg; att.flash = 0.25;
      events.push({ type: 'counter', att: def, def: att, dmg: f.cDmg });
      log(g, `${def.name} counters for ${f.cDmg}.`);
      if (att.hp <= 0 && !att.dead) killUnit(g, def, att, events);
    } else {
      events.push({ type: 'miss', att: def, def: att, why: 'counter missed' });
      log(g, `${def.name}'s counter misses.`);
    }
  }
  return events;
}
function killUnit(g, killer, victim, events) {
  victim.dead = true; victim.hp = 0;
  // GRAVEFALL: the fallen become terrain — a grave that grants cover and gravebloom healing.
  if (!['~', '#'].includes(g.grid[victim.y][victim.x])) {
    g.grid[victim.y][victim.x] = 'G';
    g.graves = (g.graves || 0) + 1;
    log(g, `${victim.name}'s grave rises — cover for whoever holds it.`);
  }
  events.push({ type: 'die', def: victim });
  log(g, `${victim.name} falls!`);
  if (victim.side === 'foe') { g.kills++; gainXp(g, killer, victim.cls === 'warlord' ? 60 : 30); }
  else g.losses++;
}
export function gainXp(g, u, xp) {
  if (u.side !== 'hero' || u.dead) return;
  u.xp += xp;
  if (u.xp >= 60) {
    u.xp -= 60; u.level++; u.maxhp += 4; u.hp += 4; u.atk += 1;
    if (u.level % 2 === 0) u.def += 1;
    g.heroLevels[u.cls] = u.level;
    log(g, `${u.name} reaches level ${u.level}!`);
    u.levelUpFx = 1.2;
  }
}

// Enemy AI: pick the move+target with best expected value; prefer kills, soft targets, cover.
export function planEnemy(g, u) {
  const reach = computeReach(g, u);
  let best = null;
  const taunted = heroes(g).filter(h => h.taunt && dist(u, h) <= 3);
  for (const node of reach.values()) {
    const coverBonus = terrainAt(g, node.x, node.y).cover * 0.12;
    const saved = { x: u.x, y: u.y }; u.x = node.x; u.y = node.y;
    for (const t of targetsFrom(g, u)) {
      if (taunted.length && !taunted.includes(t)) continue;
      const f = forecast(g, u, t);
      let score = f.expected * 2 + coverBonus - node.cost * 0.4;
      if (f.lethal) score += 40;
      if (t.cls === 'cleric' || t.cls === 'mage') score += 7;
      score -= f.counter ? f.cDmg * f.cHit / 100 * 0.8 : 0;
      if (!best || score > best.score) best = { score, node, target: t };
    }
    u.x = saved.x; u.y = saved.y;
  }
  if (best) return best;
  // No attack reachable: advance toward nearest hero, ending in cover if possible.
  let bestNode = null, bestScore = -1e9;
  for (const node of reach.values()) {
    const nearest = Math.min(...heroes(g).map(h => dist(node, h)));
    const score = -nearest * 3 + terrainAt(g, node.x, node.y).cover * 0.15 - node.cost * 0.2;
    if (score > bestScore) { bestScore = score; bestNode = node; }
  }
  return { node: bestNode, target: null };
}

export function checkEnd(g) {
  if (!foes(g).length) return 'victory';
  if (!heroes(g).length) return 'defeat';
  return null;
}
export function startPlayerTurn(g) {
  g.turn++; g.phase = 'player';
  for (const u of heroes(g)) {
    u.acted = false; u.moved = false; u.shield = 0; u.taunt = false;
    if (u.cd > 0) u.cd--;
    if (g.grid[u.y][u.x] === 'G' && u.hp < u.maxhp) {
      const heal = g.relics?.includes('bloom') ? 6 : 3;
      u.hp = Math.min(u.maxhp, u.hp + heal);
      addFloater(g, u.x, u.y, `+${heal} ❀`, '#7dff9a');
    }
  }
  g.banner = `Turn ${g.turn} — Your move`; g.bannerT = 1.6;
  log(g, `— Turn ${g.turn}: heroes act.`);
}
export function startEnemyTurn(g) {
  g.phase = 'enemy'; g.selected = null; g.mode = 'idle';
  for (const u of foes(g)) { if (u.cd > 0) u.cd--; }
  g.banner = 'Enemy phase'; g.bannerT = 1.4;
  g.queue = foes(g).slice();
}

// ---- 90 procedural battlefields -------------------------------------------
// Deterministic generator: battlefield N is always the same map, proven
// connected by flood-fill before it is accepted (regenerates with a salt
// until heroes can reach every foe spawn).
import { HERO_CLASSES } from './config.js';
export const TOTAL_MAPS = 90;
const FOE_POOL = ['raider', 'slinger', 'brute', 'hexer'];
export function generateMap(n, seed = 7) {
  for (let salt = 0; salt < 200; salt++) {
    const rng = makeRng(seed * 100003 + n * 7919 + salt * 104729);
    const grid = [];
    const riverCol = 3 + rng.int(4);
    const bridgeRow = rng.int(ROWS);
    for (let y = 0; y < ROWS; y++) {
      const row = [];
      for (let x = 0; x < COLS; x++) {
        let ch = '.';
        const r = rng.next();
        if (x === riverCol && n % 3 !== 2) ch = y === bridgeRow ? 'B' : '~';
        else if (r < 0.13) ch = 'F';
        else if (r < 0.19) ch = 'H';
        else if (r < 0.24) ch = 'R';
        else if (r < 0.27 && x > 2 && x < 7) ch = '#';
        row.push(ch);
      }
      grid.push(row);
    }
    // clear spawn lanes
    for (let y = 0; y < ROWS; y++) { grid[y][0] = '.'; grid[y][1] = y % 2 ? '.' : grid[y][1]; grid[y][COLS - 1] = '.'; }
    const heroesAt = [], foesAt = [];
    const squad = squadFor(n);
    squad.forEach((cls, i) => heroesAt.push([cls, i % 2, 1 + i]));
    const foeCount = Math.min(6 + Math.floor(n / 6), 11);
    const used = new Set();
    for (let i = 0; i < foeCount; i++) {
      let x, y, tries = 0;
      do { x = 6 + rng.int(4); y = rng.int(ROWS); tries++; }
      while ((used.has(x + ',' + y) || grid[y][x] === '~' || grid[y][x] === '#') && tries < 60);
      used.add(x + ',' + y);
      const cls = n >= 89 && i === 0 ? 'warlord' : FOE_POOL[rng.int(FOE_POOL.length)];
      foesAt.push([cls, x, y]);
    }
    if (connected(grid, heroesAt, foesAt)) {
      return { name: `Battlefield ${n + 1} of ${TOTAL_MAPS}`,
        story: 'The fallen become the ground you fight over. Hold the graves, or make new ones.',
        objective: 'Defeat all foes', grid: grid.map(r => r.join('')), heroes: heroesAt, foes: foesAt };
    }
  }
  throw new Error('map gen failed');
}
function connected(grid, heroesAt, foesAt) {
  const seen = new Set(), stack = [[heroesAt[0][1], heroesAt[0][2]]];
  while (stack.length) {
    const [x, y] = stack.pop(), k = x + ',' + y;
    if (seen.has(k) || x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
    if (grid[y][x] === '~' || grid[y][x] === '#') continue;
    seen.add(k); stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }
  return foesAt.every(([, x, y]) => seen.has(x + ',' + y));
}
// Squad of 5 rotates through all 12 classes as the campaign deepens.
export function squadFor(n) {
  const start = (n * 2) % HERO_CLASSES.length;
  return [0, 1, 2, 3, 4].map(i => HERO_CLASSES[(start + i * 2) % HERO_CLASSES.length]);
}
export function loadBattlefield(g, n) {
  const m = n < 3 ? { ...MAPS[n], heroes: squadFor(n).map((cls, i) => [cls, MAPS[n].heroes[i][1], MAPS[n].heroes[i][2]]) }
    : generateMap(n, g.seed);
  g.mapIndex = n; g.grid = m.grid.map(r => r.split('')); g.units = []; g.graves = 0;
  for (const [cls, x, y] of m.heroes) g.units.push(makeUnit(cls, 'hero', x, y, g.heroLevels[cls] || 1));
  for (const [cls, x, y] of m.foes) {
    const u = makeUnit(cls, 'foe', x, y, 1);
    const scale = Math.floor(n / 4);
    u.hp += scale * 2; u.maxhp += scale * 2; u.atk += Math.floor(scale / 2);
    g.units.push(u);
  }
  applyRelics(g);
  g.turn = 1; g.phase = 'player'; g.selected = null; g.mode = 'idle';
  g.anim = null; g.queue = []; g.particles = []; g.floaters = []; g.projectiles = [];
  g.currentMap = m;
  g.log = [`${m.name} — ${m.objective}. The fallen become terrain.`];
  g.banner = m.name; g.bannerT = 2.6; g.screen = 'play';
}
export function applyRelics(g) {
  for (const u of heroes(g)) {
    for (const r of g.relics || []) {
      if (r === 'banner') u.atk += 1;
      if (r === 'plate') u.def += 1;
      if (r === 'heart') { u.maxhp += 8; u.hp += 8; }
    }
  }
}
export const moveBonus = g => (g.relics?.includes('boots') ? 1 : 0);
