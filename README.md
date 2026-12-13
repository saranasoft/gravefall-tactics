# GRAVEFALL — the fallen become terrain you fight over: 90 procedural battlefields, 12 classes, 9 relics, daily seed

[![make.fun bounty](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/saranasoft/gravefall-tactics/rank.svg)
![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/saranasoft/gravefall-tactics/reward.svg)

Entry for the [make.fun "Make the best turn-based tactics game" bounty](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600).

**The one strange rule:** every unit that falls becomes a **grave tile** —
30% cover for whoever holds it, and heroes standing on graves heal each
turn (gravebloom). Death doesn't just remove a unit; it rebuilds the map
under your feet. Kill a brute on the bridge and his grave becomes your
fortress. Lose your knight in the open and the enemy will hold his grave
against you.

## By the numbers

- **90 procedural battlefields**, each generated deterministically and
  flood-fill proven connected before it is accepted — plus a daily-seed mode
- **12 unit classes**: Knight, Archer, Pyromancer, Cleric, Rogue, Lancer,
  Druid, Alchemist, Warden, Arbalest, Storm Shaman, Golem — squad of 5
  rotates through all 12 as the campaign deepens
- **9 relic tools** drafted 1-of-3 after every victory (Sun Banner,
  Gravebloom Charm, Thorn Crown, Hourglass…)
- **12 class specials**: Ember Nova splash, Shadowstep teleport, Quake
  root, Chain Lightning, Piercing Bolt, Pinning Shot, Acid Flask…
- **7 terrain kinds**: plain, forest, hill, ruins, river, cliff, bridge —
  and graves, the 8th kind you create by fighting
- Damage **forecast before every attack**: damage, hit %, crit %, counter
- Enemy AI that values kills, soft targets, cover and counter-risk
- XP, levels that persist per class, undo-move, turn-order strip, battle log

## Play

Open `game/index.html` in a desktop browser, or `node serve.ts` and visit
http://localhost:8080. Mouse + keyboard: click a hero, click a blue tile to
move, click a red target to attack. Space ends the turn, Tab cycles heroes,
Esc cancels, H shows help, M mutes.

Sunlit pseudo-3D board with extruded tiles, distinct silhouettes per class,
range overlays that never hide the board, synthesized WebAudio sound, zero
network requests, zero dependencies.
