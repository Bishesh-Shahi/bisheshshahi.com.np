import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findPhoneNumbers } from '../../scripts/check-no-phone.mjs';

// Fake number (555 range). The real number is never written into the repo.
const FAKE = '2145550187';

test('flags formatted US phone numbers', () => {
  for (const s of ['call (214) 555-0187 now', 'tel:214-555-0187', '214.555.0187', '+1 214 555 0187']) {
    assert.ok(findPhoneNumbers(s).length > 0, `expected a match in: ${s}`);
  }
});

test('flags a known private number even without separators', () => {
  assert.ok(findPhoneNumbers(`x${FAKE}y`, [FAKE]).length > 0);
});

test('ignores dates, versions, hashes and ordinary numbers', () => {
  for (const s of ['2026-12-05', 'v1.65.2', 'Jan 2025 – Present', '~5M records/day', 'id="7f3c2a1"', '300+ tables', 'width="1440"', '1733412345678']) {
    assert.deepEqual(findPhoneNumbers(s), [], `unexpected match in: ${s}`);
  }
});
