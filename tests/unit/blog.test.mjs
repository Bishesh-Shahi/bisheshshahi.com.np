import { test } from 'node:test';
import assert from 'node:assert/strict';
import { slugify, readingMinutes, groupByYear, relatedPosts, neighbours, tagCounts, formatPostDate, formatShortDate } from '../../src/lib/blog-utils.ts';

const post = (id, date, tags = [], series) => ({ id, data: { title: id, date: new Date(date), tags, series, draft: false } });
const A = post('a', '2025-03-01', ['Spark', 'Delta Lake']);
const B = post('b', '2026-01-10', ['Delta Lake'], 'Pipeline Notes');
const C = post('c', '2026-06-01', ['Kafka'], 'Pipeline Notes');
const D = post('d', '2024-02-02', ['Cooking']);
const ALL = [A, B, C, D];

test('slugs are stable and URL-safe', () => {
  assert.equal(slugify('Delta Live Tables'), 'delta-live-tables');
  assert.equal(slugify('  RAG / LLMs!  '), 'rag-llms');
  assert.equal(slugify('Café'), 'cafe');
});

test('reading time ignores code and never says 0', () => {
  assert.equal(readingMinutes(''), 1);
  const words = Array.from({ length: 660 }, () => 'word').join(' ');
  assert.equal(readingMinutes(words), 3);
  assert.equal(readingMinutes(`${words}\n\`\`\`sql\n${words}\n\`\`\``), 3);
});

test('archive groups by year, newest first', () => {
  const g = groupByYear(ALL);
  assert.deepEqual(g.map((x) => x.year), [2026, 2025, 2024]);
  assert.deepEqual(g[0].posts.map((p) => p.id), ['c', 'b']);
});

test('related posts share tags or a series; unrelated posts never appear', () => {
  assert.deepEqual(relatedPosts(A, ALL).map((p) => p.id), ['b']);
  assert.deepEqual(relatedPosts(B, ALL).map((p) => p.id), ['c', 'a']);
  assert.deepEqual(relatedPosts(D, ALL), []);
});

test('older and newer neighbours by date', () => {
  assert.deepEqual(neighbours(B, ALL), { newer: C, older: A });
  assert.equal(neighbours(C, ALL).newer, undefined);
  assert.equal(neighbours(D, ALL).older, undefined);
});

test('tag counts merge spelling variants', () => {
  const t = tagCounts([...ALL, post('e', '2026-02-02', ['delta lake'])]);
  assert.deepEqual(t[0], { tag: 'Delta Lake', slug: 'delta-lake', count: 3 });
});

test('dates are formatted in UTC', () => {
  assert.equal(formatPostDate(new Date('2026-12-02')), '2 Dec 2026');
  assert.equal(formatShortDate(new Date('2026-01-01T00:00:00Z')), 'Jan 1');
});

test('a post links to its own page unless it lives elsewhere', async () => {
  const { entryUrl } = await import('../../src/lib/blog-utils.ts');
  assert.equal(entryUrl({ id: 'my-post', data: {} }), '/blog/my-post');
  assert.equal(
    entryUrl({ id: 'medium-x', data: { externalUrl: 'https://medium.com/@bisheshshahi921/x-123' } }),
    'https://medium.com/@bisheshshahi921/x-123',
  );
});
