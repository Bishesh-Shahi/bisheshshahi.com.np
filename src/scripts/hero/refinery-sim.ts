/**
 * The refinery's moving blocks: a pure, seeded simulation with no rendering, so it can be tested without WebGL.
 * Coordinates are Three.js world units (Y up), matching public/hero/refinery.json.
 *
 * Every gate's effect is tied to distance along the belt, not to time, so speeding up never lets a block skip a step.
 */
export type Look = 'raw' | 'rawDark' | 'bronze' | 'silver' | 'gold' | 'glass' | 'frost';

export interface SimBlock {
  id: number;
  x: number; y: number; z: number;
  scale: [number, number, number];
  rot: [number, number, number];
  look: Look;
  alpha: number;
  dup: boolean;
  masked: boolean;
  phase: 'falling' | 'belt' | 'fading' | 'done';
}

export interface SimConfig {
  seed: number;
  block: number;
  beltTopY: number;
  lanes: number[];
  hopper: [number, number, number];
  dedupeX: number;
  pressX: number;
  phiX: number;
  endX: number;
  baseSpeed?: number;
  maxSpeed?: number;
  spawnEvery?: number;
  dupRate?: number;
  maskRate?: number;
}

export interface Sim {
  readonly blocks: readonly SimBlock[];
  readonly counts: { raw: number; deduped: number; gold: number };
  readonly speed: number;
  step(dtMs: number, holding: boolean): void;
  prewarm(ms: number): void;
  rowFor(id: number): string;
}

interface Internal extends SimBlock {
  raw: [number, number, number];   // the irregular size it arrived with
  yaw: number;                     // resting yaw on the belt before the press
  fall: { t: number; dur: number; x0: number; z0: number; x1: number; z1: number; spin: [number, number, number] } | null;
  passedDedupe: boolean;
  counted: boolean;                // false for blocks already on the belt when counting started
}

/** Deterministic PRNG (mulberry32) so every visit sees the same flow. */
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

const PAYERS = ['Northwind', 'Bluebird', 'Summit', 'Harbor', 'Lakeside', 'Prairie'];
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (t: number) => t * t * (3 - 2 * t);
const G = 9.8;

export function createSim(cfg: SimConfig): Sim {
  const B = cfg.block;
  const base = cfg.baseSpeed ?? 0.55;
  const max = cfg.maxSpeed ?? 4;
  const every = cfg.spawnEvery ?? 260;
  const dupRate = cfg.dupRate ?? 0.18;
  const maskRate = cfg.maskRate ?? 0.25;
  const rand = rng(cfg.seed);
  const [hx, hy, hz] = cfg.hopper;

  const blocks: Internal[] = [];
  const counts = { raw: 0, deduped: 0, gold: 0 };
  const byId = new Map<number, Internal>();
  let speed = 1;
  let nextId = 0;
  let spawnClock = 0;
  let laneOrder: number[] = [];

  const nextLane = () => {
    if (!laneOrder.length) {
      laneOrder = cfg.lanes.map((_, i) => i);
      for (let i = laneOrder.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [laneOrder[i], laneOrder[j]] = [laneOrder[j], laneOrder[i]];
      }
    }
    return cfg.lanes[laneOrder.pop()!];
  };

  const spawn = () => {
    const raw: [number, number, number] = [B * (0.6 + rand() * 0.75), B * (0.6 + rand() * 0.75), B * (0.6 + rand() * 0.75)];
    const dup = rand() < dupRate;
    const masked = !dup && rand() < maskRate;
    const lane = nextLane();
    const y0 = hy;
    const y1 = cfg.beltTopY + raw[1] / 2;
    const b: Internal = {
      id: nextId++,
      x: hx + (rand() - 0.5) * 0.4, y: y0, z: hz + (rand() - 0.5) * 0.4,
      scale: [...raw], rot: [rand() * 6.28, rand() * 6.28, rand() * 6.28],
      look: rand() < 0.6 ? 'raw' : 'rawDark', alpha: 1, dup, masked, phase: 'falling',
      raw, yaw: (rand() - 0.5) * 0.9, passedDedupe: false, counted: true,
      fall: null,
    };
    b.fall = {
      t: 0, dur: Math.sqrt((2 * (y0 - y1)) / G) * 1000,
      x0: b.x, z0: b.z, x1: hx + 0.5 + rand() * 0.6, z1: lane + (rand() - 0.5) * 0.08,
      spin: [(rand() - 0.5) * 8, (rand() - 0.5) * 8, (rand() - 0.5) * 8],
    };
    blocks.push(b);
    byId.set(b.id, b);
    counts.raw++;
  };

  const advance = (b: Internal, dt: number, travel: number) => {
    if (b.phase === 'falling' && b.fall) {
      const f = b.fall;
      f.t = Math.min(f.dur, f.t + dt);
      const k = f.t / f.dur;
      const y1 = cfg.beltTopY + b.raw[1] / 2;
      b.y = hy - (hy - y1) * k * k;              // constant gravity: distance ∝ t²
      b.x = f.x0 + (f.x1 - f.x0) * k;
      b.z = f.z0 + (f.z1 - f.z0) * k;
      b.rot = [b.rot[0] + f.spin[0] * dt / 1000, b.rot[1] + f.spin[1] * dt / 1000, b.rot[2] + f.spin[2] * dt / 1000];
      if (k >= 1) { b.phase = 'belt'; b.fall = null; b.rot = [0, b.yaw, 0]; }
      return;
    }
    b.x += travel;

    // Dedupe beam: duplicates turn to glass and shrink away within a block's length; survivors are counted
    if (b.dup) {
      const t = clamp01((b.x - (cfg.dedupeX - B / 2)) / (B * 0.9));
      if (t > 0) {
        b.phase = 'fading';
        b.look = 'glass';
        b.alpha = 1 - t;
        const s = 1 - smooth(t);
        b.scale = [b.raw[0] * s, b.raw[1] * s, b.raw[2] * s];
        b.y = cfg.beltTopY + b.scale[1] / 2;
        if (t >= 1) b.phase = 'done';
      }
      return;
    }
    if (!b.passedDedupe && b.x >= cfg.dedupeX) {
      b.passedDedupe = true;
      b.look = 'bronze';
      if (b.counted) counts.deduped++;
    }

    // Schema press: over the block's length before the press, ease to a perfect cube, square to the belt
    const p = clamp01((b.x - (cfg.pressX - B)) / B);
    if (p >= 1) {
      b.scale = [B, B, B];
      b.rot = [0, 0, 0];
      if (b.look === 'bronze') b.look = 'silver';
    } else if (p > 0) {
      const e = smooth(p);
      b.scale = [b.raw[0] + (B - b.raw[0]) * e, b.raw[1] + (B - b.raw[1]) * e, b.raw[2] + (B - b.raw[2]) * e];
      b.rot = [0, b.yaw * (1 - e), 0];
    }
    b.y = cfg.beltTopY + b.scale[1] / 2;

    // PHI gate: gold, or frosted when a field is masked
    if (b.x >= cfg.phiX && (b.look === 'silver')) b.look = b.masked ? 'frost' : 'gold';

    if (b.x >= cfg.endX) { b.phase = 'done'; if (b.counted) counts.gold++; }
  };

  const step = (dtMs: number, holding: boolean) => {
    const dt = Math.min(100, Math.max(0, dtMs));
    const target = holding ? max : 1;
    speed += (target - speed) * (1 - Math.exp(-dt / 250));
    speed = Math.min(max, Math.max(1, speed));

    const simDt = dt * speed;                   // everything (falls, spawns, belt) runs faster while held
    spawnClock += simDt;
    while (spawnClock >= every) { spawnClock -= every; spawn(); }
    const travel = (base * simDt) / 1000;
    for (const b of blocks) advance(b, simDt, travel);
    for (let i = blocks.length - 1; i >= 0; i--) {
      if (blocks[i].phase === 'done') { byId.delete(blocks[i].id); blocks.splice(i, 1); }
    }
  };

  return {
    get blocks() { return blocks; },
    get counts() { return counts; },
    get speed() { return speed; },
    step,
    prewarm(ms: number) {
      for (let t = 0; t < ms; t += 50) step(50, false);
      speed = 1;
      counts.raw = 0; counts.deduped = 0; counts.gold = 0;
      for (const b of blocks) b.counted = false;  // counters start at 0 and stay consistent
    },
    rowFor(id: number) {
      const b = byId.get(id);
      if (!b) return '';
      const claim = `C-${10000 + ((id * 7919) % 89999)}`;
      const payer = PAYERS[id % PAYERS.length];
      const status = b.dup ? 'duplicate → dropped'
        : b.masked && b.look === 'frost' ? 'member name masked (PHI)'
        : b.masked ? 'has PHI → will be masked'
        : b.look === 'gold' ? 'clean → gold'
        : b.look === 'silver' ? 'schema ✓'
        : 'raw, unchecked';
      return `claim ${claim} · payer ${payer} · ${status}`;
    },
  };
}
