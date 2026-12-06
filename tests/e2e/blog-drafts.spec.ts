/**
 * Post features, run against the drafts build (dist-drafts on :4322) because the two seed posts are drafts.
 */
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const POST = '/blog/medallion-architecture-in-practice';

for (const path of ['/blog', POST, '/blog/redacting-phi-before-embedding', '/blog/tags/lakehouse', '/blog/series/pipeline-notes']) {
  for (const scheme of ['light', 'dark'] as const) {
    test(`${path} [${scheme}] has no console errors and no serious axe violations`, async ({ page }) => {
      const errors: string[] = [];
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('pageerror', (e) => errors.push(e.message));
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto(path, { waitUntil: 'networkidle' });
      if (path.startsWith('/blog/') && !path.includes('/tags/') && !path.includes('/series/')) {
        await page.evaluate(() => (document.querySelector('.mermaid-figure') ?? document.querySelector('pre[data-language="mermaid"]'))?.scrollIntoView({ block: 'center' })); // diagrams load near the viewport
        await expect(page.locator('.mermaid-figure svg').first()).toBeVisible({ timeout: 15_000 });
      }
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
      expect(errors).toEqual([]);
    });
  }
}

test('archive: grouped by year, newest first, each row has date, title, excerpt and tags', async ({ page }) => {
  await page.goto('/blog');
  await expect(page.getByRole('heading', { level: 2, name: '2026' })).toBeVisible();
  const titles = await page.locator('.archive .title a').allTextContents();
  expect(titles).toEqual(['Redacting PHI before embedding for RAG', 'Medallion architecture in practice']);
  const row = page.locator('.archive .row').first();
  await expect(row.locator('time')).toHaveText('Dec 2');
  await expect(row.locator('.excerpt')).not.toBeEmpty();
  await expect(row.locator('.tags a')).toHaveCount(3);
  await page.getByRole('link', { name: 'Pipeline Notes' }).first().click();
  await expect(page).toHaveURL(/\/blog\/series\/pipeline-notes$/);
  // a series reads oldest first
  expect(await page.locator('.title a').allTextContents()).toEqual(titles.toReversed());
});

test('post: header, reading time, draft flag, structured data, share image', async ({ page }) => {
  await page.goto(POST);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Medallion architecture in practice');
  await expect(page.locator('.meta')).toContainText(/\d+ min read/);
  await expect(page.locator('.draft-flag')).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  const ld = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
  expect(ld['@type']).toBe('BlogPosting');
  expect(ld.headline).toBe('Medallion architecture in practice');
  expect(ld.author.name).toBe('Bishesh Shahi');
  const og = await page.locator('meta[property="og:image"]').getAttribute('content');
  expect(og).toMatch(/\/og\/blog\/medallion-architecture-in-practice\.png$/);
  const res = await page.request.get(new URL(og!).pathname);
  expect(res.headers()['content-type']).toBe('image/png');
});

test('table of contents lists the sections and marks the one being read', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(POST);
  const links = page.locator('[data-toc] a');
  await expect(links).toHaveText(['Bronze: keep what arrived', 'Silver: make it trustworthy', 'Gold: answer a question', 'When does a row move up?', 'Config, not code']);
  await expect(links.first()).toHaveAttribute('aria-current', 'true');
  await links.filter({ hasText: 'Gold: answer a question' }).click();
  await expect(page.locator('[data-toc] a[aria-current="true"]')).toHaveText('Gold: answer a question');
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect(page.locator('[data-toc] a[aria-current="true"]')).toHaveText('Config, not code');
});

test('headings get anchor links; footnotes link both ways', async ({ page }) => {
  await page.goto(POST);
  await expect(page.locator('#silver-make-it-trustworthy .anchor')).toHaveAttribute('href', '#silver-make-it-trustworthy');
  await expect(page.locator('.prose .anchor').first()).toHaveAttribute('aria-label', /Link to this section/);
  const ref = page.locator('.prose sup a').first();
  const target = (await ref.getAttribute('href'))!;
  await expect(page.locator(target)).toContainText('An expectation that only lives in a filter');
});

test('code blocks: highlighted, with a working copy button', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto(POST);
  const sql = page.locator('.code-block').filter({ has: page.locator('pre[data-language="sql"]') });
  await expect(sql.locator('span[style*="--shiki-light"]').first()).toBeAttached();
  const btn = sql.getByRole('button', { name: 'Copy sql code' });
  await btn.focus();
  await btn.press('Enter');
  await expect(btn).toHaveText('Copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('CREATE TABLE IF NOT EXISTS bronze.claims_raw');
});

test('callouts, Mermaid diagram and image zoom', async ({ page }) => {
  await page.goto(POST);
  await expect(page.locator('.callout--tip')).toContainText('expect_or_drop');
  await expect(page.locator('.mermaid-figure')).toHaveCount(0); // not loaded until needed
  await page.evaluate(() => (document.querySelector('.mermaid-figure') ?? document.querySelector('pre[data-language="mermaid"]'))?.scrollIntoView({ block: 'center' })); // diagrams load near the viewport
  const fig = page.locator('.mermaid-figure');
  await expect(fig.locator('svg')).toBeVisible({ timeout: 15_000 });
  await expect(fig).toHaveAttribute('aria-label', /Diagram:/);
  await expect(page.locator('pre[data-language="mermaid"]')).toBeHidden();

  const zoom = page.getByRole('button', { name: /Enlarge image/ });
  await zoom.click();
  const dialog = page.locator('dialog.zoom');
  await expect(dialog).toHaveAttribute('open', '');
  await expect(page.getByRole('button', { name: 'Close' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).not.toHaveAttribute('open', '');
});

test('reduced motion: zoom opens without animation', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto(POST);
  await page.getByRole('button', { name: /Enlarge image/ }).click();
  await expect(page.locator('dialog.zoom')).toHaveAttribute('data-motion', 'off');
  await ctx.close();
});

test('older/newer links and related posts', async ({ page }) => {
  await page.goto(POST);
  const nav = page.getByRole('navigation', { name: 'More posts' });
  await expect(nav.getByRole('link')).toHaveCount(1);
  await expect(page.locator('.related .title a')).toHaveText(['Redacting PHI before embedding for RAG']);
  await nav.getByRole('link').click();
  await expect(page).toHaveURL(/redacting-phi-before-embedding$/);
});

test('Ctrl+K finds words inside posts (Pagefind)', async ({ page }) => {
  await page.goto('/blog');
  await page.waitForFunction(() => {
    const island = document.querySelector('dialog.cmdk')?.closest('astro-island');
    return !!island && !island.hasAttribute('ssr');
  });
  await page.keyboard.press('Control+k');
  await page.getByRole('combobox').fill('appendOnly');
  const hit = page.getByRole('option', { name: /Medallion architecture in practice/ });
  await expect(hit).toBeVisible({ timeout: 15_000 });
  await hit.click();
  await expect(page).toHaveURL(/\/blog\/medallion-architecture-in-practice$/);
});

test('home page shows the latest posts', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#writing .title a')).toHaveCount(2);
  await expect(page.locator('#writing').getByRole('link', { name: 'All posts' })).toHaveAttribute('href', '/blog');
});
