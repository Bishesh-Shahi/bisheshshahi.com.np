import { test } from 'node:test';
import assert from 'node:assert/strict';
import { selectRepos, prepareReadme, firstImage, resolveRepoUrl, timeAgo, focusableTables } from '../../src/lib/github.ts';

const r = (name, o = {}) => ({
  name, description: null, html_url: `https://github.com/u/${name}`, homepage: null, language: 'Python',
  stargazers_count: 1, pushed_at: '2026-01-01T00:00:00Z', topics: [], fork: false, archived: false, ...o,
});
const all = [
  r('old', { pushed_at: '2025-01-01T00:00:00Z' }),
  r('Newest', { pushed_at: '2026-11-01T00:00:00Z' }),
  r('forked', { fork: true, pushed_at: '2026-12-01T00:00:00Z' }),
  r('secret', { private: true }),
  r('gone', { archived: true }),
  r('mid', { pushed_at: '2026-06-01T00:00:00Z' }),
];

test('nothing pinned and showUnpinned off → nothing shown', () => {
  assert.deepEqual(selectRepos(all, { pinned: [], hide: [], showUnpinned: false, maxUnpinned: 6 }), []);
});

test('pinned keep config order, match case-insensitively, skip unknown names', () => {
  const out = selectRepos(all, { pinned: ['mid', 'newest', 'nope'], hide: [], showUnpinned: false, maxUnpinned: 6 });
  assert.deepEqual(out.map((x) => [x.name, x.pinned]), [['mid', true], ['Newest', true]]);
});

test('unpinned: newest first, no forks/archived/private/hidden, capped, no duplicates of pinned', () => {
  const out = selectRepos(all, { pinned: ['mid'], hide: ['OLD'], showUnpinned: true, maxUnpinned: 6 });
  assert.deepEqual(out.map((x) => x.name), ['mid', 'Newest']);
  const capped = selectRepos(all, { pinned: [], hide: [], showUnpinned: true, maxUnpinned: 1 });
  assert.deepEqual(capped.map((x) => x.name), ['Newest']);
});

test('a hidden repo stays hidden even if pinned', () => {
  assert.deepEqual(selectRepos(all, { pinned: ['mid'], hide: ['mid'], showUnpinned: false, maxUnpinned: 6 }), []);
});

test('README: relative images and links point at the repo; absolute and anchors untouched', () => {
  const md = '![arch](./docs/arch.png) [guide](docs/GUIDE.md) [site](https://x.dev) [top](#top)\n<img src="img/a.png" width="300">';
  const out = prepareReadme(md, 'u', 'repo', 'main');
  assert.match(out, /!\[arch\]\(https:\/\/raw\.githubusercontent\.com\/u\/repo\/main\/docs\/arch\.png\)/);
  assert.match(out, /\[guide\]\(https:\/\/github\.com\/u\/repo\/blob\/main\/docs\/GUIDE\.md\)/);
  assert.match(out, /\[site\]\(https:\/\/x\.dev\)/);
  assert.match(out, /\[top\]\(#top\)/);
  assert.match(out, /<img src="https:\/\/raw\.githubusercontent\.com\/u\/repo\/main\/img\/a\.png" width="300">/);
});

test('README: scripts, iframes, event handlers and javascript: URLs are removed', () => {
  const md = 'hi<script>alert(1)</script><iframe src="x"></iframe><img src="a.png" onerror="alert(1)"><a href="javascript:alert(1)">x</a><style>body{}</style>';
  const out = prepareReadme(md, 'u', 'r', 'main');
  assert.doesNotMatch(out, /script|iframe|onerror|javascript:|<style/i);
});

test('firstImage skips badges', () => {
  const md = prepareReadme('[![ci](https://img.shields.io/badge/x)](y) ![shot](screenshot.png)', 'u', 'r', 'main');
  assert.equal(firstImage(md), 'https://raw.githubusercontent.com/u/r/main/screenshot.png');
  assert.equal(firstImage('no images'), '');
});

test('resolveRepoUrl leaves mailto and protocol-relative URLs alone', () => {
  assert.equal(resolveRepoUrl('mailto:a@b.c', 'u', 'r', 'main', 'link'), 'mailto:a@b.c');
  assert.equal(resolveRepoUrl('//cdn.x/a.png', 'u', 'r', 'main', 'image'), '//cdn.x/a.png');
});

test('timeAgo', () => {
  const now = Date.parse('2026-12-05T00:00:00Z');
  assert.equal(timeAgo('2026-12-02T00:00:00Z', now), '3 days ago');
  assert.equal(timeAgo('2025-12-01T00:00:00Z', now), '1 year ago');
  assert.equal(timeAgo('2026-12-05T00:00:00Z', now), 'just now');
});

test('README: nested tags cannot reassemble a script', () => {
  const out = prepareReadme('<scr<script>x</script>ipt>alert(1)</script>', 'u', 'r', 'main');
  assert.doesNotMatch(out, /<\/?script/i);
});

test('README links to files hosted on this site go to the local copy, others still go to GitHub', () => {
  const files = { 'docs/demo/index.html': '/oss/repo/demo.html' };
  const out = prepareReadme('[Replay](docs/demo/index.html) and [report](./docs/report.md) and <a href="./docs/demo/index.html">x</a>', 'u', 'repo', 'main', files);
  assert.match(out, /\[Replay\]\(\/oss\/repo\/demo\.html\)/);
  assert.match(out, /<a href="\/oss\/repo\/demo\.html">/);
  assert.match(out, /\[report\]\(https:\/\/github\.com\/u\/repo\/blob\/main\/docs\/report\.md\)/);
});

test('rendered README tables get tabindex so their sideways scroll is keyboard-reachable', () => {
  assert.equal(focusableTables('<p>x</p><table>\n<thead>'), '<p>x</p><table tabindex="0">\n<thead>');
  assert.equal(focusableTables('<table class="a">'), '<table tabindex="0" class="a">');
  assert.equal(focusableTables('<table tabindex="0">'), '<table tabindex="0">');
});
