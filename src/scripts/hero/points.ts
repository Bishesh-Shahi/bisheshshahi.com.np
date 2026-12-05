/** Portrait point data: "BSP1" | uint32 count | count × int16 [x, y, z, luma] (normalised by 32767). */
export interface PortraitPoints {
  count: number;
  /** x, y, z per point; height spans [-0.5, 0.5] */
  positions: Float32Array;
  /** 0 (dark) … 1 (bright) */
  luma: Float32Array;
}

export function parsePortrait(buf: ArrayBuffer): PortraitPoints {
  const magic = new TextDecoder().decode(new Uint8Array(buf, 0, 4));
  if (magic !== 'BSP1') throw new Error('portrait.bin: bad header');
  const count = new DataView(buf).getUint32(4, true);
  const q = new Int16Array(buf, 8, count * 4);
  const positions = new Float32Array(count * 3);
  const luma = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = q[i * 4] / 32767;
    positions[i * 3 + 1] = q[i * 4 + 1] / 32767;
    positions[i * 3 + 2] = q[i * 4 + 2] / 32767;
    luma[i] = Math.min(1, Math.max(0, q[i * 4 + 3] / 32767));
  }
  return { count, positions, luma };
}

/** Deterministic PRNG (mulberry32) so the "raw data" scatter is the same every visit. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Stages {
  /** total instances = portrait points + duplicates */
  total: number;
  /** portrait points (gold count) */
  gold: number;
  start: Float32Array; // bronze: scattered raw data, far back
  grid: Float32Array;  // silver: deduped, aligned grid
  target: Float32Array; // gold: portrait
  luma: Float32Array;
  seed: Float32Array;
  dup: Float32Array; // 1 = duplicate that merges away in the silver stage
}

export const GATE_Z = { bronze: -3.6, silver: -2.3, gold: -1.1 } as const;

/** Builds the three stage layouts from the portrait points. */
export function buildStages(p: PortraitPoints, dupRatio = 0.2, seed = 7): Stages {
  const r = rng(seed);
  const gold = p.count;
  const dups = Math.round(gold * dupRatio);
  const total = gold + dups;
  const start = new Float32Array(total * 3);
  const grid = new Float32Array(total * 3);
  const target = new Float32Array(total * 3);
  const luma = new Float32Array(total);
  const seedA = new Float32Array(total);
  const dup = new Float32Array(total);

  // Silver grid: square-ish grid in the silver gate plane, sorted so nearby grid cells map to nearby portrait points
  const cols = Math.ceil(Math.sqrt(gold * 0.8));
  const rows = Math.ceil(gold / cols);
  const spacing = 0.86 / cols;
  const order = Array.from({ length: gold }, (_, i) => i).sort((a, b) => {
    const ya = p.positions[a * 3 + 1], yb = p.positions[b * 3 + 1];
    const ra = Math.round(-ya * rows), rb = Math.round(-yb * rows);
    return ra - rb || p.positions[a * 3] - p.positions[b * 3];
  });

  const cellOf = new Int32Array(gold);
  order.forEach((src, cell) => (cellOf[src] = cell));

  for (let k = 0; k < total; k++) {
    const isDup = k >= gold;
    // a duplicate shadows a random real point and merges into it
    const src = isDup ? order[Math.floor(r() * gold)] : order[k];
    const cell = isDup ? cellOf[src] : k;
    const c = cell % cols, rr = Math.floor(cell / cols);

    // bronze: wide, messy cloud far behind the bronze gate
    const ang = r() * Math.PI * 2, rad = Math.sqrt(r()) * 1.1;
    start[k * 3] = Math.cos(ang) * rad;
    start[k * 3 + 1] = Math.sin(ang) * rad * 0.9;
    start[k * 3 + 2] = GATE_Z.bronze - 1.2 - r() * 3.5;

    grid[k * 3] = (c - (cols - 1) / 2) * spacing;
    grid[k * 3 + 1] = ((rows - 1) / 2 - rr) * spacing;
    grid[k * 3 + 2] = GATE_Z.silver;

    target[k * 3] = p.positions[src * 3];
    target[k * 3 + 1] = p.positions[src * 3 + 1];
    target[k * 3 + 2] = p.positions[src * 3 + 2];
    luma[k] = p.luma[src];
    seedA[k] = r();
    dup[k] = isDup ? 1 : 0;
  }
  return { total, gold, start, grid, target, luma, seed: seedA, dup };
}
