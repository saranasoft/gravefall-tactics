// Ember Banner — tuning: classes, terrain, palette.
export const W = 1280, H = 800;
export const COLS = 10, ROWS = 8, TILE = 72;
export const BX = 36, BY = 118; // board origin

export const CLASSES = {
  knight: { name: 'Knight', icon: '♞', hp: 36, atk: 11, def: 5, move: 4, rmin: 1, rmax: 1, hit: 90, crit: 5,
    color: '#e8b34b', dark: '#8a5a1d', weapon: 'sword',
    special: { name: 'Shield Wall', desc: 'Gain +6 DEF until next turn and taunt nearby foes.', cd: 3 },
    blurb: 'Armored front line. Holds the choke point.' },
  archer: { name: 'Archer', icon: '➶', hp: 23, atk: 10, def: 2, move: 4, rmin: 2, rmax: 3, hit: 88, crit: 15,
    color: '#7ec850', dark: '#3d6b22', weapon: 'bow',
    special: { name: 'Pinning Shot', desc: 'A shot that roots the target in place next turn.', cd: 3 },
    blurb: 'Long bow. Deadly from a hill, fragile up close.' },
  mage: { name: 'Pyromancer', icon: '✦', hp: 21, atk: 13, def: 1, move: 3, rmin: 1, rmax: 2, hit: 85, crit: 10,
    color: '#ff7a45', dark: '#93350f', weapon: 'staff',
    special: { name: 'Ember Nova', desc: 'Fireball: full damage to target, half to neighbours.', cd: 3 },
    blurb: 'Glass cannon. Burns clustered enemies.' },
  cleric: { name: 'Cleric', icon: '✚', hp: 25, atk: 7, def: 3, move: 4, rmin: 1, rmax: 2, hit: 85, crit: 5,
    color: '#f2e6c9', dark: '#9a8a5f', weapon: 'mace',
    special: { name: 'Mend', desc: 'Heal an ally for 14 HP (range 3).', cd: 2 },
    blurb: 'Keeps the banner standing.' },
  rogue: { name: 'Rogue', icon: '†', hp: 25, atk: 10, def: 3, move: 6, rmin: 1, rmax: 1, hit: 92, crit: 25,
    color: '#b48ce8', dark: '#5b3a8a', weapon: 'dagger',
    special: { name: 'Shadowstep', desc: 'Teleport up to 4 tiles, then you may still attack.', cd: 3 },
    blurb: 'Fast knife. +50% damage from behind.' },
  brute: { name: 'Brute', icon: '♜', hp: 40, atk: 12, def: 4, move: 3, rmin: 1, rmax: 1, hit: 82, crit: 5,
    color: '#c94f4f', dark: '#6e2222', weapon: 'axe', blurb: 'Slow wall of meat and iron.' },
  raider: { name: 'Raider', icon: '⚔', hp: 26, atk: 10, def: 2, move: 5, rmin: 1, rmax: 1, hit: 88, crit: 12,
    color: '#d97b4f', dark: '#7a3d1e', weapon: 'sword', blurb: 'Quick blade, hunts your back line.' },
  hexer: { name: 'Hexer', icon: '☾', hp: 20, atk: 12, def: 1, move: 3, rmin: 1, rmax: 2, hit: 84, crit: 10,
    color: '#e84f9a', dark: '#7a1e4d', weapon: 'staff', blurb: 'Cursed bolts that ignore half your armor.' },
  slinger: { name: 'Slinger', icon: '◎', hp: 22, atk: 9, def: 2, move: 4, rmin: 2, rmax: 3, hit: 86, crit: 10,
    color: '#c9a24f', dark: '#6e551e', weapon: 'bow', blurb: 'Stones from the treeline.' },
  warlord: { name: 'Ash Warlord', icon: '♛', hp: 58, atk: 14, def: 6, move: 4, rmin: 1, rmax: 1, hit: 90, crit: 15,
    color: '#ff5252', dark: '#5e1010', weapon: 'axe', blurb: 'The banner-burner himself.' },
};

export const TERRAIN = {
  '.': { name: 'Plain', cost: 1, cover: 0, desc: 'Open ground.' },
  'F': { name: 'Forest', cost: 2, cover: 25, desc: 'Cover: attackers suffer -25% hit. Move cost 2.' },
  'H': { name: 'Hill', cost: 2, cover: 10, desc: 'High ground: +10% hit, +1 range for bows/staves. Move cost 2.' },
  'R': { name: 'Ruins', cost: 1, cover: 20, desc: 'Broken walls: attackers suffer -20% hit.' },
  '~': { name: 'River', cost: 99, cover: 0, desc: 'Impassable water.' },
  '#': { name: 'Cliff', cost: 99, cover: 0, desc: 'Impassable rock.' },
  'B': { name: 'Bridge', cost: 1, cover: 0, desc: 'A narrow crossing. Hold it.' },
};

// Seven more hero classes (12 total with the five above) unlocked as the campaign deepens.
Object.assign(CLASSES, {
  lancer: { name: 'Lancer', icon: '♘', hp: 30, atk: 12, def: 3, move: 5, rmin: 1, rmax: 2, hit: 88, crit: 10, color: '#4fc3e8', dark: '#1e5a7a', weapon: 'sword',
    special: { name: 'Charge', desc: 'Move then strike: +4 damage if you moved 3+ tiles.', cd: 3 }, blurb: 'Reach-2 spear. Strikes over the front line.' },
  druid: { name: 'Druid', icon: '❀', hp: 24, atk: 9, def: 2, move: 4, rmin: 1, rmax: 2, hit: 86, crit: 8, color: '#58c96b', dark: '#256b34', weapon: 'staff',
    special: { name: 'Gravebloom', desc: 'Every grave blooms: allies on graves heal 8.', cd: 3 }, blurb: 'Tends the fallen. Graves are gardens to her.' },
  alchemist: { name: 'Alchemist', icon: '⚗', hp: 22, atk: 11, def: 2, move: 4, rmin: 2, rmax: 3, hit: 84, crit: 12, color: '#e8d44f', dark: '#7a6b1e', weapon: 'bow',
    special: { name: 'Acid Flask', desc: 'Splash: target and neighbours lose 3 DEF.', cd: 3 }, blurb: 'Bottled weather. Melts armor at range.' },
  warden: { name: 'Warden', icon: '⛨', hp: 42, atk: 9, def: 7, move: 3, rmin: 1, rmax: 1, hit: 86, crit: 5, color: '#8ad0e8', dark: '#2e5a6e', weapon: 'mace',
    special: { name: 'Aegis', desc: 'Adjacent allies gain +5 DEF until next turn.', cd: 3 }, blurb: 'A walking wall with a kind heart.' },
  crossbow: { name: 'Arbalest', icon: '✛', hp: 24, atk: 13, def: 2, move: 3, rmin: 2, rmax: 4, hit: 82, crit: 18, color: '#e88a4f', dark: '#7a451e', weapon: 'bow',
    special: { name: 'Piercing Bolt', desc: 'Shot ignores cover and armor.', cd: 3 }, blurb: 'Slow, loud, final.' },
  shaman: { name: 'Storm Shaman', icon: 'ϟ', hp: 22, atk: 12, def: 2, move: 4, rmin: 1, rmax: 3, hit: 85, crit: 14, color: '#5f7ae8', dark: '#2e3a7a', weapon: 'staff',
    special: { name: 'Chain Lightning', desc: 'Bolt jumps to 2 more foes for half damage.', cd: 3 }, blurb: 'The sky fights on her side.' },
  golem: { name: 'Golem', icon: '♟', hp: 52, atk: 13, def: 8, move: 2, rmin: 1, rmax: 1, hit: 84, crit: 5, color: '#b8c4cc', dark: '#55606a', weapon: 'axe',
    special: { name: 'Quake', desc: 'Slam: all adjacent foes take 6 and are rooted.', cd: 4 }, blurb: 'Two tons of patient stone.' },
});
export const HERO_CLASSES = ['knight', 'archer', 'mage', 'cleric', 'rogue', 'lancer', 'druid',
  'alchemist', 'warden', 'crossbow', 'shaman', 'golem'];

// The one strange rule: the fallen become terrain.
TERRAIN['G'] = { name: 'Grave', cost: 1, cover: 30,
  desc: 'A fallen soldier. Cover -30% hit; allies standing here heal 3 each turn (gravebloom).' };

export const RELICS = [
  { id: 'banner', name: 'Sun Banner', desc: '+1 ATK to all heroes.' },
  { id: 'boots', name: 'Marching Boots', desc: '+1 MOVE to all heroes.' },
  { id: 'plate', name: 'Gilded Plate', desc: '+1 DEF to all heroes.' },
  { id: 'lens', name: 'Eagle Lens', desc: '+8% hit for all heroes.' },
  { id: 'heart', name: 'Ember Heart', desc: '+8 max HP to all heroes.' },
  { id: 'bloom', name: 'Gravebloom Charm', desc: 'Graves heal 6 instead of 3.' },
  { id: 'thorn', name: 'Thorn Crown', desc: 'Counters deal full damage.' },
  { id: 'hourglass', name: 'Hourglass', desc: 'Specials cool down 1 turn faster.' },
  { id: 'coin', name: 'Lucky Coin', desc: '+10% crit for all heroes.' },
];

export const PAL = {
  ink: '#14100c', parchment: '#f3e5c3', gold: '#e8b34b', ember: '#ff7a45',
  panel: 'rgba(24,18,12,0.88)', panelEdge: '#6b5322',
  move: 'rgba(110,190,255,0.35)', moveEdge: 'rgba(160,220,255,0.9)',
  atk: 'rgba(255,90,70,0.38)', atkEdge: 'rgba(255,140,110,0.95)',
  heal: 'rgba(120,255,170,0.35)',
};
