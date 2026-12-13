// Seeded RNG so staged screenshots and replays are deterministic.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return {
    next() { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; },
    int(n) { return Math.floor(this.next() * n); },
    chance(p) { return this.next() * 100 < p; },
    pick(a) { return a[this.int(a.length)]; },
  };
}
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
