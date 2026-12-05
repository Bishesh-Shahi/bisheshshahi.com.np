import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RAW_CLAIMS, normaliseDate, toSilver, toGold, stageNotes } from '../../src/scripts/craft/medallion.ts';
import { NOTE, detectPhi, mask, chunk, fakeEmbed, stageWhy } from '../../src/scripts/craft/redact.ts';
import { stepSpring, SPRINGS } from '../../src/scripts/spring.ts';

test('normaliseDate handles ISO, US and junk', () => {
  assert.equal(normaliseDate('2026-03-04'), '2026-03-04');
  assert.equal(normaliseDate('03/07/2026'), '2026-03-07');
  assert.equal(normaliseDate('next tuesday'), null);
});

test('silver: dedupes, fixes dates, flags missing amounts without dropping them', () => {
  const s = toSilver(RAW_CLAIMS);
  assert.deepEqual(s.dropped, ['C-1001']);
  assert.equal(s.rows.length, 5);
  assert.equal(s.datesFixed, 1);
  assert.equal(s.flagged, 1);
  assert.equal(s.rows.find((r) => r.claim_id === 'C-1002').service_date, '2026-03-07');
  assert.equal(s.rows.find((r) => r.claim_id === 'C-1003').flagged, true);
  assert.ok(s.rows.every((r) => r.paid === null || typeof r.paid === 'number'));
});

test('gold: per-payer totals exclude flagged rows but count them', () => {
  const g = toGold(toSilver(RAW_CLAIMS).rows);
  const nw = g.find((r) => r.payer === 'Northwind');
  assert.deepEqual(nw, { payer: 'Northwind', claims: 2, paid: 182.4, flagged: 1 });
  assert.equal(g.find((r) => r.payer === 'Bluebird').paid, 154.2);
  assert.equal(g[0].payer, 'Summit'); // sorted by paid desc
});

test('stage notes describe what actually happened', () => {
  const n = stageNotes();
  assert.match(n.bronze, /^6 raw rows/);
  assert.match(n.silver, /1 duplicate/);
  assert.match(n.gold, /3 payers/);
});

test('detectPhi finds name, DOB, MRN and visit date without overlaps', () => {
  const spans = detectPhi(NOTE);
  const types = spans.map((s) => s.type);
  assert.deepEqual([...new Set(types)].sort(), ['DATE', 'DOB', 'MRN', 'NAME']);
  assert.equal(types.filter((t) => t === 'NAME').length, 2);
  for (let i = 1; i < spans.length; i++) assert.ok(spans[i].start >= spans[i - 1].end);
  assert.equal(spans.find((s) => s.type === 'DOB').text, '1984-07-19');
});

test('masked chunks contain none of the detected PHI', () => {
  const spans = detectPhi(NOTE);
  const chunks = chunk(mask(NOTE, spans));
  assert.ok(chunks.length >= 2);
  for (const c of chunks) {
    assert.ok(c.length <= 140, `chunk too long: ${c.length}`);
    for (const s of spans) assert.ok(!c.includes(s.text), `leaked ${s.text}`);
  }
  assert.match(chunks.join(' '), /\[NAME\].*\[DOB\].*\[MRN\]/);
  assert.match(stageWhy().embed, new RegExp(`^${chunks.length} masked chunks`));
});

test('fakeEmbed is stable and bounded', () => {
  const a = fakeEmbed('hello'), b = fakeEmbed('hello');
  assert.deepEqual(a, b);
  assert.equal(a.length, 12);
  assert.ok(a.every((x) => x >= -1 && x <= 1));
  assert.notDeepEqual(a, fakeEmbed('world'));
});

test('spring settles on its target', () => {
  for (const { stiffness, damping } of Object.values(SPRINGS)) {
    let s = { x: 0, v: 0 };
    for (let i = 0; i < 240 * 2; i++) s = stepSpring(s, 1, stiffness, damping, 1 / 240);
    assert.ok(Math.abs(s.x - 1) < 0.001, `x=${s.x}`);
  }
});

test('chunk never drops or reorders text (decimals are not sentence ends)', () => {
  const masked = mask(NOTE, detectPhi(NOTE));
  const chunks = chunk(masked);
  assert.equal(chunks.join(' '), masked.replace(/\s+/g, ' ').trim());
  assert.ok(chunks.some((c) => c.includes('7.1% from 8.4%')));
  assert.deepEqual(chunk('One. Two is 2.5 long. Three', 12), ['One.', 'Two is 2.5 long.', 'Three']);
});
