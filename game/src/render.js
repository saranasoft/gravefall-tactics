// GRAVEFALL renderer: sunlit pseudo-3D board, extruded tiles, distinct silhouettes.
import { W, H, COLS, ROWS, TILE, BX, BY, CLASSES, TERRAIN, RELICS } from './config.js';
import { heroes, foes, forecast, TOTAL_MAPS } from './world.js';
import { clamp } from './random.js';

export const tileCenter = (x, y) => ({ x: BX + x * TILE + TILE / 2, y: BY + y * TILE + TILE / 2 - lift(x, y) });
const LIFT = { H: 16, '#': 26, F: 6, R: 10, G: 8, '~': -4, B: 2, '.': 0 };
let curGrid = null;
export const lift = (x, y) => (curGrid ? LIFT[curGrid[y][x]] || 0 : 0);
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function text(ctx, s, x, y, size = 16, color = '#2a1e12', align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px Georgia, serif`; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color; ctx.fillText(s, x, y);
}
function wrap(ctx, s, x, y, maxW, lh, size = 15, color = '#4a3826') {
  ctx.font = `500 ${size}px Georgia, serif`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const words = s.split(' '); let line = '', yy = y;
  for (const w of words) {
    if (ctx.measureText(line + w).width > maxW && line) { ctx.fillStyle = color; ctx.fillText(line, x, yy); yy += lh; line = ''; }
    line += w + ' ';
  }
  if (line) { ctx.fillStyle = color; ctx.fillText(line, x, yy); yy += lh; }
  return yy;
}
const hash = (x, y, s = 0) => { let h = (x * 374761393 + y * 668265263 + s * 974634) >>> 0; h = (h ^ (h >> 13)) * 1274126177 >>> 0; return ((h ^ (h >> 16)) >>> 0) / 4294967296; };

function drawBackdrop(ctx, g) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#8fd8f2'); grad.addColorStop(0.4, '#cdeffd'); grad.addColorStop(0.75, '#fdf3d0'); grad.addColorStop(1, '#f7dfae');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  // sun + rays
  const sx = 1160, sy = 70;
  ctx.fillStyle = 'rgba(255,214,90,0.35)'; ctx.beginPath(); ctx.arc(sx, sy, 74, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffd65a'; ctx.beginPath(); ctx.arc(sx, sy, 44, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(sx, sy, 34, 0, 7); ctx.fill();
  // clouds
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  for (let i = 0; i < 6; i++) {
    const cx = (hash(i, 3) * W + g.t * (4 + i)) % (W + 220) - 110, cy = 30 + hash(i, 4) * 70;
    for (const [dx, dy, r] of [[0, 0, 30], [34, 6, 22], [-34, 8, 20], [12, -12, 20]]) {
      ctx.beginPath(); ctx.arc(cx + dx, cy + dy, r, 0, 7); ctx.fill();
    }
  }
  // far green hills
  ctx.fillStyle = '#7fc46b';
  ctx.beginPath(); ctx.moveTo(0, 128);
  for (let x = 0; x <= W; x += 90) ctx.quadraticCurveTo(x + 45, 66 + hash(x, 5) * 34, x + 90, 128);
  ctx.lineTo(W, 128); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5da84e';
  ctx.beginPath(); ctx.moveTo(0, 140);
  for (let x = 0; x <= W; x += 120) ctx.quadraticCurveTo(x + 60, 96 + hash(x, 6) * 26, x + 120, 140);
  ctx.lineTo(W, 140); ctx.closePath(); ctx.fill();
}

const TILE_COLORS = {
  '.': ['#a8d86a', '#9ccc58'], 'F': ['#6fbf5e', '#63b152'], 'H': ['#e8cf8a', '#dcbf74'],
  'R': ['#d8cbb2', '#cbbc9e'], '~': ['#4fc3e8', '#3fb2dc'], '#': ['#b8b0c4', '#a89eb8'],
  'B': ['#c99a5e', '#ba8a50'], 'G': ['#b5e39a', '#a5d68a'],
};
const SIDE_COLORS = { '.': '#6f9a42', 'F': '#47803a', 'H': '#b39a54', 'R': '#9a8a6e', '~': '#2e7a9e', '#': '#6e6484', 'B': '#8a6238', 'G': '#74a85a' };
function drawTile(ctx, g, x, y) {
  const ch = g.grid[y][x], L = LIFT[ch] || 0;
  const px = BX + x * TILE, py = BY + y * TILE - L;
  // extruded side (pseudo-3D)
  if (L > -4) {
    ctx.fillStyle = SIDE_COLORS[ch];
    ctx.fillRect(px, py + TILE - 2, TILE, L + 4);
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(px, py + TILE - 2, TILE, 4);
  }
  ctx.fillStyle = TILE_COLORS[ch][(x + y) % 2];
  rr(ctx, px + 1, py + 1, TILE - 2, TILE - 2, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(70,90,40,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
  // speckles / grass tufts
  ctx.strokeStyle = 'rgba(60,110,40,0.5)'; ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const gx = px + 10 + hash(x, y, i) * 52, gy = py + 52 + hash(y, x, i) * 14;
    ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - 3, gy - 8); ctx.moveTo(gx + 4, gy); ctx.lineTo(gx + 6, gy - 9); ctx.stroke();
  }
  if (ch === '~') {
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const wy = py + 18 + i * 20 + Math.sin(g.t * 2.4 + x * 1.3 + i) * 2.5;
      ctx.beginPath(); ctx.moveTo(px + 9, wy);
      ctx.quadraticCurveTo(px + 25, wy - 6, px + 39, wy); ctx.quadraticCurveTo(px + 53, wy + 6, px + 63, wy); ctx.stroke();
    }
  } else if (ch === 'B') {
    ctx.fillStyle = 'rgba(90,60,30,0.6)';
    for (let i = 0; i < 5; i++) ctx.fillRect(px + 5, py + 7 + i * 14, TILE - 10, 3);
    ctx.fillStyle = '#7a5228'; ctx.fillRect(px + 3, py, 6, TILE); ctx.fillRect(px + TILE - 9, py, 6, TILE);
  } else if (ch === 'H') {
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.moveTo(px + 24, py + 26); ctx.lineTo(px + 36, py + 12); ctx.lineTo(px + 48, py + 26);
    ctx.lineTo(px + 41, py + 21); ctx.lineTo(px + 36, py + 25); ctx.lineTo(px + 31, py + 21); ctx.closePath(); ctx.fill();
  } else if (ch === 'R') {
    ctx.fillStyle = '#a89a80'; ctx.fillRect(px + 10, py + 32, 22, 28); ctx.fillRect(px + 42, py + 20, 16, 40);
    ctx.fillStyle = '#c4b696'; ctx.fillRect(px + 10, py + 32, 22, 5); ctx.fillRect(px + 42, py + 20, 16, 5);
  } else if (ch === '#') {
    ctx.fillStyle = '#8a80a0';
    ctx.beginPath(); ctx.moveTo(px + 8, py + 64); ctx.lineTo(px + 27, py + 14); ctx.lineTo(px + 44, py + 34);
    ctx.lineTo(px + 55, py + 10); ctx.lineTo(px + 66, py + 64); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.moveTo(px + 50, py + 19); ctx.lineTo(px + 55, py + 10); ctx.lineTo(px + 60, py + 19); ctx.closePath(); ctx.fill();
  } else if (ch === 'G') {
    drawGrave(ctx, px + TILE / 2, py + TILE / 2 + 8, g.t, hash(x, y));
  }
}
function drawGrave(ctx, cx, cy, t, seed) {
  // headstone + banner + gravebloom flowers: the mechanic, readable at a glance
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 16, 24, 7, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#e8e2d2';
  rr(ctx, cx - 13, cy - 26, 26, 38, 11); ctx.fill();
  ctx.strokeStyle = '#9a8f74'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#8a7f62';
  ctx.fillRect(cx - 2, cy - 19, 4, 15); ctx.fillRect(cx - 7, cy - 14, 14, 4);
  // little pennant
  const wave = Math.sin(t * 3 + seed * 9) * 3;
  ctx.strokeStyle = '#6e5228'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(cx + 15, cy + 12); ctx.lineTo(cx + 15, cy - 30); ctx.stroke();
  ctx.fillStyle = seed > 0.5 ? '#ff7a45' : '#4fc3e8';
  ctx.beginPath(); ctx.moveTo(cx + 15, cy - 30); ctx.lineTo(cx + 34, cy - 24 + wave); ctx.lineTo(cx + 15, cy - 17); ctx.closePath(); ctx.fill();
  // flowers
  const cols = ['#ff6b9a', '#ffd65a', '#fff', '#b48ce8'];
  for (let i = 0; i < 7; i++) {
    const fx = cx - 24 + hash(i, seed * 100 | 0) * 48, fy = cy + 8 + hash(seed * 100 | 0, i) * 14;
    ctx.fillStyle = cols[i % 4];
    for (let p = 0; p < 5; p++) {
      const a = p / 5 * Math.PI * 2;
      ctx.beginPath(); ctx.arc(fx + Math.cos(a) * 3, fy + Math.sin(a) * 3, 2.6, 0, 7); ctx.fill();
    }
    ctx.fillStyle = '#ff9a3d'; ctx.beginPath(); ctx.arc(fx, fy, 2, 0, 7); ctx.fill();
  }
}
function drawTree(ctx, px, py, s) {
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.beginPath(); ctx.ellipse(px, py + 20 * s, 20 * s, 6 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#7a5228'; ctx.fillRect(px - 3.5 * s, py + 6 * s, 7 * s, 15 * s);
  const greens = ['#2e8a4a', '#37a356', '#46bc68'];
  for (let i = 0; i < 3; i++) {
    const w = (34 - i * 8) * s, yy = py + 12 * s - i * 15 * s;
    ctx.fillStyle = greens[i];
    ctx.beginPath(); ctx.moveTo(px - w / 2, yy); ctx.lineTo(px, yy - 26 * s); ctx.lineTo(px + w / 2, yy); ctx.closePath(); ctx.fill();
  }
}

function drawUnit(ctx, g, u) {
  const c = CLASSES[u.cls];
  const bob = Math.sin(g.t * 2.6 + u.bobSeed) * 2;
  const cx = BX + u.px * TILE + TILE / 2, cy = BY + u.py * TILE + TILE / 2 - lift(Math.round(u.px), Math.round(u.py)) + bob;
  const done = u.side === 'hero' && u.acted && g.phase === 'player';
  ctx.save();
  if (done) ctx.globalAlpha = 0.55;
  // shadow + team ring
  ctx.fillStyle = 'rgba(40,60,20,0.3)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 27, 23, 7, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = u.side === 'hero' ? '#2e9ae8' : '#e83a3a'; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.ellipse(cx, cy + 26, 24, 8, 0, 0, 7); ctx.stroke();
  const f = u.face, big = (u.cls === 'golem' || u.cls === 'warlord' || u.cls === 'brute') ? 1.18 : 1;
  ctx.translate(cx, cy); ctx.scale(f * big, big);
  const flash = u.flash > 0;
  const body = flash ? '#ffffff' : c.color, dark = flash ? '#ffd9d9' : c.dark;
  // cloak / body
  ctx.fillStyle = dark;
  ctx.beginPath(); ctx.moveTo(-15, 26); ctx.quadraticCurveTo(-17, -2, -9, -12);
  ctx.lineTo(9, -12); ctx.quadraticCurveTo(17, -2, 15, 26); ctx.closePath(); ctx.fill();
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.moveTo(-11, 26); ctx.quadraticCurveTo(-13, 0, -7, -10);
  ctx.lineTo(7, -10); ctx.quadraticCurveTo(13, 0, 11, 26); ctx.closePath(); ctx.fill();
  // belt + sash
  ctx.fillStyle = 'rgba(60,40,20,0.85)'; ctx.fillRect(-10, 8, 20, 5);
  ctx.fillStyle = u.side === 'hero' ? '#2e9ae8' : '#e83a3a';
  ctx.beginPath(); ctx.moveTo(-8, -9); ctx.lineTo(8, 6); ctx.lineTo(8, 11); ctx.lineTo(-8, -4); ctx.closePath(); ctx.fill();
  // head
  ctx.fillStyle = flash ? '#fff' : '#f2c49b';
  ctx.beginPath(); ctx.arc(0, -19, 10.5, 0, 7); ctx.fill();
  // headgear per class silhouette
  ctx.fillStyle = dark;
  if (u.cls === 'knight' || u.cls === 'warden') { // helm + plume
    ctx.beginPath(); ctx.arc(0, -21, 11, Math.PI, 0); ctx.fill(); ctx.fillRect(-11, -22, 22, 4);
    ctx.fillStyle = u.cls === 'knight' ? '#e83a3a' : '#4fc3e8';
    ctx.beginPath(); ctx.moveTo(-2, -32); ctx.quadraticCurveTo(12, -40, 16, -28); ctx.quadraticCurveTo(6, -30, 2, -26); ctx.closePath(); ctx.fill();
  } else if (u.cls === 'mage' || u.cls === 'hexer' || u.cls === 'shaman') { // tall hat
    ctx.beginPath(); ctx.moveTo(-13, -24); ctx.lineTo(3, -48); ctx.lineTo(11, -24); ctx.closePath(); ctx.fill();
    ctx.fillRect(-14, -26, 28, 4);
    ctx.fillStyle = '#ffd65a'; ctx.beginPath(); ctx.arc(3, -48, 3.4, 0, 7); ctx.fill();
  } else if (u.cls === 'archer' || u.cls === 'rogue' || u.cls === 'druid' || u.cls === 'raider') { // hood
    ctx.beginPath(); ctx.arc(0, -19, 12.5, Math.PI * 0.95, Math.PI * 2.05); ctx.lineTo(10, -8); ctx.lineTo(-10, -8); ctx.closePath(); ctx.fill();
  } else if (u.cls === 'cleric') { // circlet + halo
    ctx.strokeStyle = '#ffd65a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, -33, 10, 3.6, 0, 0, 7); ctx.stroke();
  } else if (u.cls === 'warlord') { // horned crown
    ctx.beginPath(); ctx.moveTo(-11, -26); ctx.lineTo(-18, -40); ctx.lineTo(-6, -31); ctx.lineTo(0, -38);
    ctx.lineTo(6, -31); ctx.lineTo(18, -40); ctx.lineTo(11, -26); ctx.closePath(); ctx.fill();
  } else if (u.cls === 'golem') { // stone brow
    ctx.fillRect(-12, -30, 24, 8);
    ctx.fillStyle = '#5fd8f2'; ctx.fillRect(-7, -20, 5, 3); ctx.fillRect(3, -20, 5, 3);
  } else { // cap / bandana
    ctx.beginPath(); ctx.arc(0, -22, 11, Math.PI, 0); ctx.fill();
    ctx.fillStyle = body; ctx.fillRect(-11, -24, 22, 4);
  }
  // eyes
  if (u.cls !== 'golem') {
    ctx.fillStyle = '#2a1e12';
    ctx.beginPath(); ctx.arc(3.5, -19, 1.7, 0, 7); ctx.arc(8.5, -19, 1.7, 0, 7); ctx.fill();
  }
  // weapon in front hand
  ctx.strokeStyle = '#6e5228'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
  const wx = 15, wy = 2;
  if (c.weapon === 'sword' || c.weapon === 'dagger') {
    const len = c.weapon === 'sword' ? 26 : 17;
    ctx.strokeStyle = '#dfe8ee'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + len * 0.7, wy - len * 0.75); ctx.stroke();
    ctx.strokeStyle = '#6e5228'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(wx - 4, wy + 4); ctx.lineTo(wx + 3, wy - 3); ctx.stroke();
  } else if (c.weapon === 'axe') {
    ctx.beginPath(); ctx.moveTo(wx - 2, wy + 12); ctx.lineTo(wx + 10, wy - 16); ctx.stroke();
    ctx.fillStyle = '#c8d4dc';
    ctx.beginPath(); ctx.moveTo(wx + 10, wy - 18); ctx.quadraticCurveTo(wx + 26, wy - 12, wx + 20, wy + 2);
    ctx.quadraticCurveTo(wx + 13, wy - 4, wx + 8, wy - 6); ctx.closePath(); ctx.fill();
  } else if (c.weapon === 'bow') {
    ctx.strokeStyle = '#7a5228'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(wx + 4, wy - 6, 17, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.6;
    const bx2 = wx + 4 + Math.cos(1.25) * 17, by2 = wy - 6 + Math.sin(1.25) * 17;
    const tx2 = wx + 4 + Math.cos(-1.25) * 17, ty2 = wy - 6 + Math.sin(-1.25) * 17;
    ctx.beginPath(); ctx.moveTo(tx2, ty2); ctx.lineTo(bx2, by2); ctx.stroke();
  } else if (c.weapon === 'staff') {
    ctx.beginPath(); ctx.moveTo(wx, wy + 16); ctx.lineTo(wx + 6, wy - 26); ctx.stroke();
    const glow = 0.7 + 0.3 * Math.sin(g.t * 5 + u.bobSeed);
    ctx.fillStyle = `rgba(255,170,60,${0.35 * glow})`;
    ctx.beginPath(); ctx.arc(wx + 7, wy - 29, 11, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffb03d'; ctx.beginPath(); ctx.arc(wx + 7, wy - 29, 6, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(wx + 5, wy - 31, 2.4, 0, 7); ctx.fill();
  } else { // mace
    ctx.beginPath(); ctx.moveTo(wx, wy + 10); ctx.lineTo(wx + 8, wy - 12); ctx.stroke();
    ctx.fillStyle = '#ffd65a'; ctx.beginPath(); ctx.arc(wx + 10, wy - 16, 7, 0, 7); ctx.fill();
  }
  // shield for knight/warden on back arm
  if (u.cls === 'knight' || u.cls === 'warden' || u.cls === 'brute') {
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.moveTo(-20, -8); ctx.lineTo(-8, -12); ctx.lineTo(-8, 8);
    ctx.quadraticCurveTo(-14, 16, -20, 8); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffd65a'; ctx.lineWidth = 2; ctx.stroke();
  }
  ctx.restore();
  // HP bar + level pips
  const bw = 46, bx = cx - bw / 2, by = cy - 52 * big;
  ctx.fillStyle = 'rgba(30,20,10,0.75)'; rr(ctx, bx - 2, by - 2, bw + 4, 11, 5); ctx.fill();
  const frac = clamp(u.hp / u.maxhp, 0, 1);
  ctx.fillStyle = frac > 0.5 ? '#58d86b' : frac > 0.25 ? '#ffb03d' : '#ff5252';
  if (frac > 0) { rr(ctx, bx, by, bw * frac, 7, 3.5); ctx.fill(); }
  text(ctx, `${u.hp}`, cx, by + 3.5, 11, '#fff', 'center', 800);
  if (u.side === 'hero' && u.level > 1) text(ctx, `Lv${u.level}`, cx + 32, by + 3.5, 11, '#7a4d00', 'left', 800);
  if (u.shield > 0) text(ctx, '⛨', cx - 30, by + 3, 14, '#2e7ac9', 'center', 800);
  if (u.rooted) text(ctx, '⚓', cx + 30, cy + 18, 15, '#7a4d00', 'center', 800);
  if (u.levelUpFx > 0) {
    ctx.globalAlpha = clamp(u.levelUpFx, 0, 1);
    text(ctx, 'LEVEL UP!', cx, cy - 72 - (1.2 - u.levelUpFx) * 22, 17, '#e89a00', 'center', 900);
    ctx.globalAlpha = 1;
  }
}

export function draw(ctx, g) {
  curGrid = g.grid && g.grid.length ? g.grid : null;
  drawBackdrop(ctx, g);
  if (g.screen === 'title') return drawTitle(ctx, g);
  drawHeader(ctx, g);
  drawBoard(ctx, g);
  drawPanel(ctx, g);
  drawFx(ctx, g);
  if (g.bannerT > 0) {
    ctx.globalAlpha = clamp(g.bannerT, 0, 1);
    ctx.fillStyle = 'rgba(255,250,235,0.92)';
    rr(ctx, W / 2 - 320, 300, 640, 74, 16); ctx.fill();
    ctx.strokeStyle = '#c99a3d'; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, g.banner, W / 2, 338, 34, '#5e3d10', 'center', 900);
    ctx.globalAlpha = 1;
  }
  if (g.screen === 'victory' || g.screen === 'defeat' || g.screen === 'relic') drawEnd(ctx, g);
  if (g.showHelp) drawHelp(ctx, g);
}
function drawHeader(ctx, g) {
  const m = g.currentMap;
  ctx.fillStyle = 'rgba(255,250,235,0.9)'; rr(ctx, 24, 14, 760, 62, 14); ctx.fill();
  ctx.strokeStyle = '#c99a3d'; ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, `⚑ ${m ? m.name : ''}`, 44, 36, 23, '#5e3d10', 'left', 900);
  text(ctx, `Turn ${g.turn} · ${g.phase === 'player' ? 'Your move' : 'Enemy phase'} · Heroes ${heroes(g).length} vs Foes ${foes(g).length} · Graves ${g.graves || 0}`,
    44, 60, 15, '#7a5c2e', 'left', 600);
  // turn-order strip: remaining heroes then foes
  let tx = 806;
  text(ctx, 'ORDER', tx, 26, 12, '#5e3d10', 'left', 800);
  const order = [...heroes(g).filter(u => !u.acted), ...foes(g)];
  for (const u of order.slice(0, 9)) {
    tx += 40;
    ctx.fillStyle = u.side === 'hero' ? '#dff2ff' : '#ffe0e0';
    ctx.beginPath(); ctx.arc(tx, 52, 17, 0, 7); ctx.fill();
    ctx.strokeStyle = u.side === 'hero' ? '#2e9ae8' : '#e83a3a'; ctx.lineWidth = 2.5; ctx.stroke();
    text(ctx, CLASSES[u.cls].icon, tx, 53, 17, CLASSES[u.cls].dark, 'center', 800);
  }
}
function drawBoard(ctx, g) {
  // board slab
  ctx.fillStyle = 'rgba(90,64,32,0.55)';
  rr(ctx, BX - 12, BY - 6, COLS * TILE + 24, ROWS * TILE + 34, 18); ctx.fill();
  ctx.fillStyle = '#8a6238';
  rr(ctx, BX - 12, BY + ROWS * TILE + 8, COLS * TILE + 24, 20, 9); ctx.fill();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(ctx, g, x, y);
  // movement overlay (never hides the board: translucent + dotted edge)
  if (g.mode === 'move' || g.mode === 'shadow') {
    for (const node of g.reach.values()) {
      const px = BX + node.x * TILE, py = BY + node.y * TILE - lift(node.x, node.y);
      ctx.fillStyle = g.mode === 'shadow' ? 'rgba(180,120,255,0.4)' : 'rgba(70,170,255,0.42)';
      rr(ctx, px + 4, py + 4, TILE - 8, TILE - 8, 9); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]); ctx.stroke(); ctx.setLineDash([]);
    }
    // path preview dots
    ctx.fillStyle = '#fff';
    for (const p of g.pathPreview) {
      const c = tileCenter(p.x, p.y);
      ctx.beginPath(); ctx.arc(c.x, c.y, 5, 0, 7); ctx.fill();
    }
  }
  if (g.mode === 'attack' || g.mode === 'special' || g.mode === 'heal') {
    for (const t of g.targets) {
      const px = BX + t.x * TILE, py = BY + t.y * TILE - lift(t.x, t.y);
      const pulse = 0.32 + 0.14 * Math.sin(g.t * 6);
      ctx.fillStyle = g.mode === 'heal' ? `rgba(80,230,140,${pulse})` : `rgba(255,70,50,${pulse})`;
      rr(ctx, px + 3, py + 3, TILE - 6, TILE - 6, 10); ctx.fill();
      ctx.strokeStyle = g.mode === 'heal' ? '#2ea85e' : '#e83a3a'; ctx.lineWidth = 3; ctx.stroke();
      // corner brackets
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3.5;
      for (const [cx2, cy2, dx, dy] of [[px + 6, py + 6, 1, 1], [px + TILE - 6, py + 6, -1, 1], [px + 6, py + TILE - 6, 1, -1], [px + TILE - 6, py + TILE - 6, -1, -1]]) {
        ctx.beginPath(); ctx.moveTo(cx2 + dx * 13, cy2); ctx.lineTo(cx2, cy2); ctx.lineTo(cx2, cy2 + dy * 13); ctx.stroke();
      }
    }
  }
  // hover + selected rings
  if (g.hover && g.screen === 'play') {
    const px = BX + g.hover.x * TILE, py = BY + g.hover.y * TILE - lift(g.hover.x, g.hover.y);
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 3;
    rr(ctx, px + 2, py + 2, TILE - 4, TILE - 4, 9); ctx.stroke();
  }
  if (g.selected && !g.selected.dead) {
    const c = tileCenter(g.selected.px, g.selected.py);
    ctx.strokeStyle = '#ffd65a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(c.x, c.y + 26, 30 + Math.sin(g.t * 5) * 2.5, 10, 0, 0, 7); ctx.stroke();
  }
  // trees behind/in front by row, units sorted by depth
  const drawables = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++)
    if (g.grid[y][x] === 'F') drawables.push({ y: y + 0.4, fn: () => drawTree(ctx, BX + x * TILE + 36, BY + y * TILE + 30 - lift(x, y), 1) });
  for (const u of g.units) if (!u.dead) drawables.push({ y: u.py + 0.5, fn: () => drawUnit(ctx, g, u) });
  drawables.sort((a, b) => a.y - b.y).forEach(d => d.fn());
}
function drawFx(ctx, g) {
  for (const p of g.projectiles) {
    ctx.strokeStyle = p.color; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(p.x - p.vx * 0.05, p.y - p.vy * 0.05); ctx.lineTo(p.x, p.y); ctx.stroke();
    ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r || 4, 0, 7); ctx.fill();
  }
  for (const p of g.particles) {
    ctx.globalAlpha = clamp(1 - p.t / p.life, 0, 1);
    ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of g.floaters) {
    const c = tileCenter(f.x, f.y);
    ctx.globalAlpha = clamp(1.4 - f.t, 0, 1);
    ctx.font = `900 ${f.big ? 34 : 24}px Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(40,24,8,0.85)';
    const yy = c.y - 56 - f.t * 46;
    ctx.strokeText(f.text, c.x, yy); ctx.fillStyle = f.color; ctx.fillText(f.text, c.x, yy);
  }
  ctx.globalAlpha = 1;
  if (g.shake > 0) { /* shake applied by main via translate */ }
}

// Buttons are registered during draw; input.js hit-tests this list.
export const buttons = [];
function button(ctx, id, x, y, w, h, label, opts = {}) {
  buttons.push({ id, x, y, w, h });
  ctx.fillStyle = opts.disabled ? '#cbbfa5' : opts.primary ? '#ff8a3d' : '#fff8e8';
  rr(ctx, x, y, w, h, 11); ctx.fill();
  ctx.strokeStyle = opts.disabled ? '#a89a7e' : '#b3802e'; ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, opts.size || 17,
    opts.disabled ? '#8a7c62' : opts.primary ? '#fff' : '#5e3d10', 'center', 800);
}
function drawPanel(ctx, g) {
  buttons.length = 0;
  const px = 792, pw = 464;
  ctx.fillStyle = 'rgba(255,250,235,0.94)'; rr(ctx, px, 92, pw, 616, 18); ctx.fill();
  ctx.strokeStyle = '#c99a3d'; ctx.lineWidth = 3; ctx.stroke();
  let y = 122;
  const sel = g.selected, hov = g.hoverUnit;
  const focus = hov || sel;
  if (focus) {
    const c = CLASSES[focus.cls];
    ctx.fillStyle = focus.side === 'hero' ? '#dff2ff' : '#ffe0e0';
    rr(ctx, px + 18, y - 14, pw - 36, 118, 13); ctx.fill();
    text(ctx, `${c.icon} ${focus.name}${focus.side === 'hero' ? `  Lv${focus.level}` : ''}`, px + 36, y + 8, 25, '#3d2a10', 'left', 900);
    text(ctx, focus.side === 'hero' ? 'HERO' : 'FOE', px + pw - 36, y + 8, 14,
      focus.side === 'hero' ? '#1e7ac9' : '#c92e2e', 'right', 900);
    text(ctx, `HP ${focus.hp}/${focus.maxhp}   ATK ${focus.atk}   DEF ${focus.def}${focus.shield ? `+${focus.shield}` : ''}   MOVE ${c.move}   RNG ${c.rmin}-${c.rmax}`,
      px + 36, y + 38, 16.5, '#5e4a2a', 'left', 700);
    const terr = TERRAIN[g.grid[focus.y][focus.x]];
    text(ctx, `On ${terr.name}${terr.cover ? ` (cover ${terr.cover}%)` : ''}${focus.rooted ? ' · ROOTED' : ''}${focus.acted && focus.side === 'hero' ? ' · acted' : ''}`,
      px + 36, y + 62, 15, '#7a5c2e', 'left', 600);
    wrap(ctx, c.blurb, px + 36, y + 84, pw - 72, 19, 14.5, '#8a6e42');
    y += 126;
  } else {
    text(ctx, 'Select a hero', px + 36, y + 6, 24, '#3d2a10', 'left', 900);
    y = wrap(ctx, 'Blue rings are your heroes. Click one to see its move range, then click a highlighted tile. The fallen become graves — cover that heals your side.',
      px + 36, y + 36, pw - 72, 21, 15.5) + 8;
  }
  // damage forecast box
  if (g.forecast && sel) {
    const f = g.forecast, t = g.forecastTarget;
    ctx.fillStyle = '#3d2a10'; rr(ctx, px + 18, y, pw - 36, 108, 13); ctx.fill();
    text(ctx, `⚔ ${sel.name} → ${t.name}`, px + 36, y + 24, 19, '#ffd65a', 'left', 900);
    text(ctx, `Damage ${f.dmg}${f.lethal ? '  ☠ LETHAL' : ''}    Hit ${f.hit}%    Crit ${f.crit}%`,
      px + 36, y + 52, 17, '#fff8e8', 'left', 700);
    text(ctx, f.counter ? `Counter: ${f.cDmg} dmg at ${f.cHit}%` : 'No counterattack',
      px + 36, y + 78, 15.5, f.counter ? '#ffb03d' : '#a8d86a', 'left', 600);
    if (f.behind) text(ctx, 'BACKSTAB +50%', px + pw - 36, y + 24, 15, '#ff8aff', 'right', 900);
    y += 120;
  }
  // action buttons
  if (sel && g.phase === 'player' && !sel.acted && g.screen === 'play') {
    const c = CLASSES[sel.cls];
    if (g.mode === 'idle' || g.mode === 'move') {
      button(ctx, 'attack', px + 18, y, 208, 48, '⚔ Attack', { primary: g.mode === 'attack' });
      const sp = c.special;
      button(ctx, 'special', px + 238, y, 208, 48,
        sel.cd > 0 ? `✦ ${sp.name} (${sel.cd})` : `✦ ${sp.name}`, { disabled: sel.cd > 0 });
      y += 58;
      button(ctx, 'wait', px + 18, y, 208, 44, '⏳ Wait');
      button(ctx, 'undo', px + 238, y, 208, 44, '↩ Undo move', { disabled: !g.undoState });
      y += 56;
      if (c.special) y = wrap(ctx, `${c.special.name}: ${c.special.desc}`, px + 36, y + 8, pw - 72, 20, 14.5, '#7a5c2e') + 4;
    } else {
      button(ctx, 'cancel', px + 18, y, 428, 48, '✕ Cancel (Esc)', { primary: true });
      y += 60;
      text(ctx, g.mode === 'attack' ? 'Choose a target in red.' :
        g.mode === 'heal' ? 'Choose an ally to mend.' :
        g.mode === 'shadow' ? 'Choose a tile to shadowstep to.' : 'Choose a target.',
        px + 36, y + 6, 16, '#7a5c2e', 'left', 700);
      y += 34;
    }
  }
  // relics owned
  if (g.relics && g.relics.length) {
    text(ctx, 'RELICS', px + 36, y + 10, 13, '#a87c2e', 'left', 900); y += 30;
    for (const id of g.relics) {
      const r = RELICS.find(r2 => r2.id === id);
      text(ctx, `◆ ${r.name}`, px + 36, y + 6, 15, '#5e4a2a', 'left', 700);
      text(ctx, r.desc, px + 36, y + 26, 13.5, '#8a6e42', 'left', 500);
      y += 44;
    }
  }
  // battle log
  const logY = 596;
  ctx.strokeStyle = '#e0cf9e'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(px + 18, logY - 14); ctx.lineTo(px + pw - 18, logY - 14); ctx.stroke();
  g.log.slice(0, 4).forEach((s, i) => wrap(ctx, s, px + 36, logY + i * 24, pw - 72, 20, 14.5, i ? '#9a8462' : '#4a3826'));
  if (g.phase === 'player' && g.screen === 'play')
    button(ctx, 'endturn', px + 18, 716, 300, 54, '▶ End Turn (Space)', { primary: true, size: 19 });
  button(ctx, 'help', px + 330, 716, 116, 54, '? Help');
  // terrain legend under board
  text(ctx, '🌲 Forest 25% · ⛰ Hill +range · 🏛 Ruins 20% · ⚰ Grave 30% +heal',
    BX, 730, 15.5, '#4a5a2e', 'left', 700);
  text(ctx, `Battlefield ${g.mapIndex + 1} / ${TOTAL_MAPS} · 12 classes · 9 relics · daily seed ${g.seed} · click hero → move → attack`,
    BX, 756, 15, '#6e7a4a', 'left', 600);
}
function drawTitle(ctx, g) {
  // staged mini-board behind title: graves + heroes on bright field
  if (g.grid && g.grid.length) { drawHeader(ctx, g); drawBoard(ctx, g); drawFx(ctx, g); }
  ctx.fillStyle = 'rgba(255,248,225,0.78)'; ctx.fillRect(0, 0, W, H);
  text(ctx, '⚑', W / 2, 128, 54, '#c9522e', 'center', 900);
  ctx.font = '900 104px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 10; ctx.strokeStyle = '#7a3d10'; ctx.strokeText('GRAVEFALL', W / 2, 226);
  ctx.fillStyle = '#ff8a3d'; ctx.fillText('GRAVEFALL', W / 2, 226);
  text(ctx, 'Every fallen soldier becomes terrain you fight over.', W / 2, 302, 30, '#5e3d10', 'center', 800);
  text(ctx, 'Graves grant cover and heal your heroes — death reshapes the battlefield.', W / 2, 342, 20, '#7a5c2e', 'center', 600);
  const stats = [['90', 'procedural\nbattlefields'], ['12', 'unit\nclasses'], ['9', 'relic\ntools'], ['1', 'strange\nrule']];
  stats.forEach(([n, label], i) => {
    const x = W / 2 - 330 + i * 220;
    ctx.fillStyle = '#fffdf4'; rr(ctx, x - 92, 392, 184, 128, 18); ctx.fill();
    ctx.strokeStyle = '#c99a3d'; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, n, x, 438, 52, '#c9522e', 'center', 900);
    label.split('\n').forEach((s, j) => text(ctx, s, x, 482 + j * 24, 17, '#7a5c2e', 'center', 700));
  });
  buttons.length = 0;
  button(ctx, 'start', W / 2 - 170, 566, 340, 68, '▶  Begin the Campaign', { primary: true, size: 23 });
  button(ctx, 'daily', W / 2 - 170, 650, 340, 52, '☀ Daily Seed Battlefield', { size: 18 });
  text(ctx, 'Mouse + keyboard · Space = end turn · Esc = cancel · H = help', W / 2, 744, 16, '#8a6e42', 'center', 600);
}
function drawEnd(ctx, g) {
  ctx.fillStyle = 'rgba(60,40,16,0.45)'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fff8e8'; rr(ctx, W / 2 - 360, 196, 720, 408, 22); ctx.fill();
  ctx.strokeStyle = '#c99a3d'; ctx.lineWidth = 4; ctx.stroke();
  buttons.length = 0;
  if (g.screen === 'relic') {
    text(ctx, '⚑ Victory — choose a relic', W / 2, 252, 36, '#5e3d10', 'center', 900);
    text(ctx, `Battlefield ${g.mapIndex + 1} cleared in ${g.turn} turns · ${g.graves || 0} graves raised`, W / 2, 296, 18, '#7a5c2e', 'center', 600);
    (g.relicChoices || []).forEach((r, i) => {
      const x = W / 2 - 330 + i * 228;
      ctx.fillStyle = '#fffdf4'; rr(ctx, x, 336, 212, 168, 16); ctx.fill();
      ctx.strokeStyle = '#c99a3d'; ctx.lineWidth = 3; ctx.stroke();
      text(ctx, '◆', x + 106, 380, 40, '#e89a00', 'center', 900);
      wrap(ctx, r.name, x + 18, 428, 176, 22, 19, '#5e3d10');
      wrap(ctx, r.desc, x + 18, 462, 176, 20, 15, '#7a5c2e');
      buttons.push({ id: 'relic' + i, x, y: 336, w: 212, h: 168 });
    });
    return;
  }
  const win = g.screen === 'victory';
  text(ctx, win ? '⚑ THE BANNER STANDS' : '☠ THE BANNER FALLS', W / 2, 282, 44, win ? '#2e8a4a' : '#c92e2e', 'center', 900);
  wrap(ctx, win ? `All ${TOTAL_MAPS} battlefields cleared. The graves bloom from here to the sea, and every one of them is held by friends.`
    : `Your heroes fell on battlefield ${g.mapIndex + 1}. But graves are terrain — and terrain can be retaken.`,
    W / 2 - 300, 348, 600, 27, 19, '#5e4a2a');
  text(ctx, `Turns ${g.turn} · Kills ${g.kills} · Heroes lost ${g.losses} · Graves raised ${g.graves || 0}`,
    W / 2, 448, 18, '#7a5c2e', 'center', 700);
  button(ctx, 'restart', W / 2 - 150, 496, 300, 60, '↻ Play Again', { primary: true, size: 21 });
}
function drawHelp(ctx, g) {
  ctx.fillStyle = 'rgba(60,40,16,0.5)'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fff8e8'; rr(ctx, W / 2 - 400, 110, 800, 580, 22); ctx.fill();
  ctx.strokeStyle = '#c99a3d'; ctx.lineWidth = 4; ctx.stroke();
  text(ctx, 'How to play GRAVEFALL', W / 2, 162, 34, '#5e3d10', 'center', 900);
  const lines = [
    '⚑ THE RULE: every unit that falls becomes a GRAVE tile — 30% cover,',
    '   and heroes standing on graves heal each turn (gravebloom).',
    '🖱 Click a hero → blue tiles are its move range (terrain costs apply).',
    '⚔ Then Attack: red targets show a damage forecast — damage, hit %,',
    '   crit %, and the counterattack you will eat. Positioning is everything.',
    '✦ Each class has a special: Ember Nova, Mend, Shadowstep, Quake…',
    '🌲 Forest/ruins/graves give cover. ⛰ Hills extend bow & staff range.',
    '🏹 Archers cannot shoot adjacent foes. Rogues backstab for +50%.',
    '◆ Win a battlefield, draft 1 of 9 relics, march to the next of 90.',
    '⌨ Space ends your turn. Esc cancels. Tab cycles heroes. M mutes.',
  ];
  lines.forEach((s, i) => text(ctx, s, W / 2 - 356, 222 + i * 40, 19, '#4a3826', 'left', 600));
  buttons.length = 0;
  button(ctx, 'closehelp', W / 2 - 110, 612, 220, 52, 'Close', { primary: true });
}
