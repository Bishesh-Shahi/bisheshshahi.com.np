import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';

const dir = new URL('../../public/hero/', import.meta.url);
const file = (name) => new URL(name, dir);
const size = (name) => statSync(file(name)).size;

const THEMES = ['light', 'dark'];
const images = THEMES.flatMap((t) => [
  `refinery-${t}-back.webp`,
  `refinery-${t}-fore.webp`,
  `refinery-${t}-matcaps.png`,
  ...[480, 960].flatMap((w) => [`refinery-${t}-still-${w}.avif`, `refinery-${t}-still-${w}.webp`]),
]);

test('refinery.json describes the camera, belt and stations in order', () => {
  const j = JSON.parse(readFileSync(file('refinery.json'), 'utf8'));
  assert.equal(j.looks.length, 7);
  assert.deepEqual(j.looks, ['raw', 'rawDark', 'bronze', 'silver', 'gold', 'glass', 'frost']);
  assert.equal(j.belt.lanes.length, 3);
  assert.equal(j.camera.position.length, 3);
  assert.equal(j.camera.quaternion.length, 4);
  assert.ok(j.camera.orthoScale > 0 && j.camera.aspect > 0);
  const { hopper, dedupeX, pressX, phiX } = j.stations;
  assert.ok(hopper[0] < dedupeX && dedupeX < pressX && pressX < phiX && phiX < j.belt.endX, 'stations out of order');
  assert.ok(j.block > 0 && j.matcapCell > 0);
});

test('every refinery image exists', () => {
  for (const name of images) assert.ok(existsSync(file(name)), `missing ${name}`);
});

test('refinery images stay within budget', () => {
  for (const t of THEMES) {
    assert.ok(size(`refinery-${t}-back.webp`) <= 90_000, `${t} back too big`);
    assert.ok(size(`refinery-${t}-fore.webp`) <= 90_000, `${t} fore too big`);
    assert.ok(size(`refinery-${t}-matcaps.png`) <= 40_000, `${t} matcaps too big`);
    const live = size(`refinery-${t}-back.webp`) + size(`refinery-${t}-fore.webp`) + size(`refinery-${t}-matcaps.png`) + size('refinery.json');
    assert.ok(live <= 200_000, `${t} live assets ${live} B`);
  }
});
