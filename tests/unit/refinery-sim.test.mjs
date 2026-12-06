import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../../src/scripts/hero/refinery-sim.ts';

// Mirrors public/hero/refinery.json (Three.js coordinates)
const CFG = {
  seed: 7,
  block: 0.34,
  beltTopY: -0.04,
  lanes: [0.6, 0, -0.6],
  hopper: [-6.1, 2.95, 0],
  dedupeX: -3.15,
  pressX: 0.35,
  phiX: 3.75,
  endX: 5.9,
};
const B = CFG.block;

const run = (sim, ms, holding = false, dt = 16) => {
  for (let t = 0; t < ms; t += dt) sim.step(dt, holding);
};
const snapshot = (sim) => JSON.stringify({ blocks: sim.blocks, counts: sim.counts });

test('same seed, same steps → identical block states and counts', () => {
  const a = createSim(CFG);
  const b = createSim(CFG);
  run(a, 5000);
  run(b, 5000);
  assert.equal(snapshot(a), snapshot(b));
});

test('after prewarm(20000): counts are zero and blocks exist past the press and past the PHI gate', () => {
  const sim = createSim(CFG);
  sim.prewarm(20000);
  assert.deepEqual({ ...sim.counts }, { raw: 0, deduped: 0, gold: 0 });
  assert.ok(sim.blocks.some((b) => b.x > CFG.pressX + B), 'nothing past the press');
  assert.ok(sim.blocks.some((b) => b.x > CFG.phiX + B), 'nothing past the PHI gate');
});

test('over 60 s: gold ≤ deduped ≤ raw, and raw > 0', () => {
  const sim = createSim(CFG);
  sim.prewarm(20000);
  for (let i = 0; i < 60; i++) {
    run(sim, 1000);
    const { raw, deduped, gold } = sim.counts;
    assert.ok(gold <= deduped && deduped <= raw, `${raw} ${deduped} ${gold}`);
  }
  assert.ok(sim.counts.raw > 0 && sim.counts.gold > 0);
});

test('no duplicate block is ever seen past the dedupe beam', () => {
  const sim = createSim(CFG);
  for (let t = 0; t < 60000; t += 16) {
    sim.step(16, false);
    for (const b of sim.blocks) if (b.dup) assert.ok(b.x <= CFG.dedupeX + B, `dup at ${b.x}`);
  }
});

test('past the press every block is a cube and silver, gold or frost', () => {
  const sim = createSim(CFG);
  for (let t = 0; t < 60000; t += 16) {
    sim.step(16, false);
    for (const b of sim.blocks) {
      if (b.x <= CFG.pressX + B) continue;
      assert.ok(Math.abs(b.scale[0] - b.scale[1]) < 1e-6 && Math.abs(b.scale[1] - b.scale[2]) < 1e-6, `not a cube at ${b.x}`);
      assert.ok(['silver', 'gold', 'frost'].includes(b.look), `look ${b.look} at ${b.x}`);
    }
  }
});

test('past the PHI gate every block is gold or frost', () => {
  const sim = createSim(CFG);
  for (let t = 0; t < 60000; t += 16) {
    sim.step(16, false);
    for (const b of sim.blocks) if (b.x > CFG.phiX + B) assert.ok(['gold', 'frost'].includes(b.look), `look ${b.look}`);
  }
});

test('speed stays within [1, max]; holding 2 s reaches > 0.9·max, releasing 2 s returns below 1.1', () => {
  const sim = createSim(CFG);
  for (let t = 0; t < 2000; t += 16) {
    sim.step(16, true);
    assert.ok(sim.speed >= 1 && sim.speed <= 4);
  }
  assert.ok(sim.speed > 3.6, `held speed ${sim.speed}`);
  for (let t = 0; t < 2000; t += 16) {
    sim.step(16, false);
    assert.ok(sim.speed >= 1 && sim.speed <= 4);
  }
  assert.ok(sim.speed < 1.1, `released speed ${sim.speed}`);
});

test('a huge dt is clamped: step(10 min) advances like step(100 ms)', () => {
  const a = createSim(CFG);
  const b = createSim(CFG);
  a.step(10 * 60_000, false);
  b.step(100, false);
  assert.equal(snapshot(a), snapshot(b));
});

test('rowFor describes dropped duplicates and masked rows', () => {
  const sim = createSim(CFG);
  sim.prewarm(20000);
  let sawDup = false;
  let sawMask = false;
  for (let t = 0; t < 30000 && !(sawDup && sawMask); t += 16) {
    sim.step(16, false);
    for (const b of sim.blocks) {
      if (b.dup) { assert.match(sim.rowFor(b.id), /dropped/); sawDup = true; }
      if (b.masked) { assert.match(sim.rowFor(b.id), /masked/); sawMask = true; }
    }
  }
  assert.ok(sawDup && sawMask);
});
