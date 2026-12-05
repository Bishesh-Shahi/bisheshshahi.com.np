// Counts for the hero caption, kept in sync with portrait.bin by `npm run hero:counts`
// (also checked by tests/unit/hero-points.test.mjs).
import counts from '../../data/hero-counts.json';

export const heroCounts: { bronze: number; silver: number; gold: number } = counts;

export const formatCount = (n: number) => n.toLocaleString('en-US');
