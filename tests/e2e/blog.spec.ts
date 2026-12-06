/** Production build: drafts must never ship; feeds and search still work with no posts. */
import { test, expect } from '@playwright/test';

const DRAFTS = ['medallion-architecture-in-practice', 'redacting-phi-before-embedding'];

test('drafts are not built in production', async ({ page }) => {
  for (const slug of DRAFTS) {
    const res = await page.request.get(`/blog/${slug}`);
    expect(res.status()).toBe(404);
    expect((await page.request.get(`/og/blog/${slug}.png`)).status()).toBe(404);
  }
  const rss = await (await page.request.get('/rss.xml')).text();
  for (const slug of DRAFTS) expect(rss).not.toContain(slug);
  const feed = await (await page.request.get('/feed.json')).json();
  expect(feed.version).toBe('https://jsonfeed.org/version/1.1');
  expect(feed.items.map((i: { url: string }) => i.url).join()).not.toMatch(/medallion|redacting/);
});

test('with no published posts, blog and home show a clear empty state', async ({ page }) => {
  await page.goto('/blog');
  await expect(page.getByRole('heading', { level: 1, name: 'Blog' })).toBeVisible();
  await expect(page.locator('.empty')).toContainText('No posts yet');
  await page.goto('/');
  await expect(page.locator('#writing')).toContainText('No posts yet');
  await expect(page.locator('#writing').getByRole('link', { name: 'All posts' })).toBeVisible();
});

test('feeds and share image are served', async ({ page }) => {
  const rss = await page.request.get('/rss.xml');
  expect(rss.ok()).toBe(true);
  expect(await rss.text()).toContain('<title>Bishesh Shahi: Blog</title>');
  const og = await page.request.get('/og/default.png');
  expect(og.headers()['content-type']).toBe('image/png');
  await page.goto('/');
  const ogUrl = await page.locator('meta[property="og:image"]').getAttribute('content');
  expect(ogUrl).toBe('https://www.bisheshshahi.com.np/og/default.png');
});

test('Ctrl+K full-text search finds case studies', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => {
    const island = document.querySelector('dialog.cmdk')?.closest('astro-island');
    return !!island && !island.hasAttribute('ssr');
  });
  await page.keyboard.press('Control+k');
  await page.getByRole('combobox').fill('Glue');
  // first search loads Pagefind's index (wasm + data); slower when the suite runs in parallel
  await expect(page.getByRole('option', { name: /legacy ETL workflows to Spark/ })).toBeVisible({ timeout: 15_000 });
});
