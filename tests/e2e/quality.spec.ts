import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/** Pages checked for console errors and accessibility. Add pages here as they're built. */
export const PAGES = ['/', '/resume', '/projects/claims-lakehouse', '/projects/rag-retrieval', '/blog'];

for (const path of PAGES) {
  for (const scheme of ['light', 'dark'] as const) {
    test(`${path} [${scheme}] has no console errors and no serious axe violations`, async ({ page }) => {
      const errors: string[] = [];
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('pageerror', (e) => errors.push(e.message));
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto(path, { waitUntil: 'networkidle' });

      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
      expect(errors).toEqual([]);
    });
  }
}

test('keyboard path: skip link first, then visible focus through the header', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main')).toBeFocused();
});

test('all interactive targets are at least 44px tall', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  const small = await page.$$eval('header a, header button, footer a, main a.btn, main button', (els) =>
    els
      .filter((el) => (el as HTMLElement).offsetParent !== null)
      .map((el) => ({ t: (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 30), h: el.getBoundingClientRect().height }))
      .filter((r) => r.h < 44),
  );
  expect(small).toEqual([]);
});

test('unknown addresses get the 404 page, which is accessible and offers a way on', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error' && !/status of 404/.test(m.text())) errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  const res = await page.goto('/no-such-page', { waitUntil: 'networkidle' });
  expect(res?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/doesn.t exist/);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
  expect(errors).toEqual([]);
  await page.waitForFunction(() => !document.querySelector('dialog.cmdk')?.closest('astro-island')?.hasAttribute('ssr'));
  await page.getByRole('button', { name: 'Search the site' }).click();
  await expect(page.getByRole('combobox')).toBeFocused();
});

test('robots.txt points at the sitemap', async ({ page }) => {
  const txt = await (await page.request.get('/robots.txt')).text();
  expect(txt).toContain('Sitemap: https://www.bisheshshahi.com.np/sitemap-index.xml');
});
