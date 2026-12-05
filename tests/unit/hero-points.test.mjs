import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parsePortrait, buildStages, GATE_Z } from '../../src/scripts/hero/points.ts';

const buf = readFileSync(new URL('../../public/hero/portrait.bin', import.meta.url));
const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);

test('portrait.bin parses with sane ranges', () => {
  const p = parsePortrait(ab);
  assert.ok(p.count > 5000 && p.count < 15000, `count ${p.count}`);
  for (let i = 0; i < p.count; i++) {
    assert.ok(Math.abs(p.positions[i * 3 + 1]) <= 0.51);
    assert.ok(p.luma[i] >= 0 && p.luma[i] <= 1);
  }
});

test('stages: duplicates add ~20% and land on real portrait points', () => {
  const p = parsePortrait(ab);
  const s = buildStages(p);
  assert.equal(s.gold, p.count);
  assert.equal(s.total, p.count + Math.round(p.count * 0.2));
  assert.equal(s.dup.slice(0, s.gold).reduce((a, b) => a + b, 0), 0);
  assert.equal(s.dup.slice(s.gold).reduce((a, b) => a + b, 0), s.total - s.gold);
  // silver grid sits in the silver gate plane, bronze starts behind the bronze gate
  for (let k = 0; k < s.total; k++) {
    assert.equal(s.grid[k * 3 + 2], Math.fround(GATE_Z.silver));
    assert.ok(s.start[k * 3 + 2] < GATE_Z.bronze);
  }
});

test('stages are deterministic', () => {
  const p = parsePortrait(ab);
  assert.deepEqual(buildStages(p).start.slice(0, 30), buildStages(p).start.slice(0, 30));
});

test('caption counts match the point data', () => {
  const counts = JSON.parse(readFileSync(new URL('../../src/data/hero-counts.json', import.meta.url), 'utf8'));
  const s = buildStages(parsePortrait(ab));
  assert.deepEqual(counts, { bronze: s.total, silver: s.gold, gold: s.gold });
});
