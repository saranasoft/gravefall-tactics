// ?shot= staging: real game state, posed deterministically for screenshots.
import { loadBattlefield, computeReach, targetsFrom, forecast, heroes, foes, burst } from './world.js';
import { tileCenter } from './render.js';

function grave(g, x, y) { g.grid[y][x] = 'G'; g.graves = (g.graves || 0) + 1; }
export function stageShot(g, name) {
  g.t = 3.2;
  if (name === 'title') {
    loadBattlefield(g, 0);
    grave(g, 4, 3); grave(g, 5, 4); grave(g, 6, 2);
    g.screen = 'title';
    return;
  }
  if (name === 'cover') {
    // The strange rule in action: three graves hold the bridge, forecast open.
    loadBattlefield(g, 0);
    g.turn = 4; g.relics = ['banner'];
    grave(g, 4, 3); grave(g, 5, 3); grave(g, 6, 4); grave(g, 5, 5);
    const [knight, archer, mage, cleric, rogue] = heroes(g);
    Object.assign(knight, { x: 5, y: 3, px: 5, py: 3, hp: 27, level: 3 }); // standing ON a grave
    Object.assign(archer, { x: 3, y: 2, px: 3, py: 2, hp: 19, level: 2 });
    Object.assign(mage, { x: 3, y: 5, px: 3, py: 5, hp: 21, level: 2 });
    Object.assign(cleric, { x: 2, y: 4, px: 2, py: 4, hp: 25 });
    Object.assign(rogue, { x: 6, y: 5, px: 6, py: 5, hp: 17, level: 3 });
    const foeList = foes(g);
    Object.assign(foeList[2], { x: 6, y: 3, px: 6, py: 3, hp: 22 }); // brute on bridge
    Object.assign(foeList[0], { x: 7, y: 2, px: 7, py: 2, hp: 14 });
    Object.assign(foeList[4], { x: 8, y: 4, px: 8, py: 4, hp: 20 });
    g.selected = knight; g.mode = 'attack';
    g.targets = targetsFrom(g, knight);
    g.forecastTarget = foeList[2];
    g.forecast = forecast(g, knight, foeList[2]);
    g.hover = { x: 6, y: 3 }; g.hoverUnit = foeList[2];
    g.log = ['Brute falls — its grave rises on the bridge!', 'Knight holds the grave: cover 30%, heals each turn.', '— Turn 4: heroes act.'];
    const c = tileCenter(6, 4); burst(g, c.x, c.y - 14, '#ff6b9a', 18, 120);
    g.bannerT = 0;
    return;
  }
  if (name === 'move') {
    loadBattlefield(g, 12); // procedural battlefield 13, rotated squad
    g.turn = 2; g.relics = ['banner', 'boots'];
    grave(g, 4, 4); grave(g, 5, 3);
    const hero = heroes(g)[0];
    g.selected = hero; g.mode = 'move';
    g.reach = computeReach(g, hero);
    const node = [...g.reach.values()].sort((a, b) => b.cost - a.cost)[0];
    g.pathPreview = node ? node.path : [];
    g.hover = node ? { x: node.x, y: node.y } : null;
    g.log = ['Battlefield 13 of 90 — generated, proven connected.', 'Blue tiles: move range. Graves are cover.'];
    g.bannerT = 0;
    return;
  }
  if (name === 'relic') {
    loadBattlefield(g, 4);
    g.turn = 6; g.graves = 5; g.kills = 7;
    grave(g, 4, 3); grave(g, 5, 4); grave(g, 6, 3);
    g.relicChoices = [
      { id: 'bloom', name: 'Gravebloom Charm', desc: 'Graves heal 6 instead of 3.' },
      { id: 'boots', name: 'Marching Boots', desc: '+1 MOVE to all heroes.' },
      { id: 'coin', name: 'Lucky Coin', desc: '+10% crit for all heroes.' },
    ];
    g.screen = 'relic'; g.bannerT = 0;
    return;
  }
  loadBattlefield(g, 0);
}
