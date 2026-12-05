import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatMonth, formatRange, commitHash, inlineBold } from '../../src/lib/format.ts';

test('formatMonth / formatRange', () => {
  assert.equal(formatMonth('2025-01'), 'Jan 2025');
  assert.equal(formatMonth('present'), 'Present');
  assert.equal(formatRange('2023-09', '2024-12'), 'Sep 2023 – Dec 2024');
  assert.equal(formatRange('2025-12', '2025-12'), 'Dec 2025');
});

test('commitHash is stable, 7 hex chars, and differs per id', () => {
  assert.match(commitHash('innovaccer'), /^[0-9a-f]{7}$/);
  assert.equal(commitHash('innovaccer'), commitHash('innovaccer'));
  assert.notEqual(commitHash('innovaccer'), commitHash('travelers'));
});

test('inlineBold escapes HTML before bolding', () => {
  assert.equal(inlineBold('a **b** <c>'), 'a <strong>b</strong> &lt;c&gt;');
});
