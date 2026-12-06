import { test, expect, type Page } from '@playwright/test';

const ALT = /A miniature data refinery/;

const forceCapable = (page: Page) =>
  page.addInitScript(() => {
    Object.defineProperty(navigator, 'deviceMemory', { get: () => 8 });
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 });
  });

const stillOpacity = (page: Page) =>
  page.locator('.hero-still:visible img').evaluate((el) => Number(getComputedStyle(el).opacity));

const counts = (page: Page) =>
  page.evaluate(() =>
    ['raw', 'deduped', 'gold'].map((k) => Number((document.querySelector(`[data-count="${k}"]`)?.textContent ?? '').replace(/,/g, '') || NaN)),
  );

const goLive = async (page: Page) => {
  await forceCapable(page);
  await page.goto('/?hero=force');
  await expect(page.locator('html')).toHaveAttribute('data-hero', 'live', { timeout: 20000 });
};

test('reduced motion: still image with the refinery alt text, no canvas, no pause button, labels without numbers', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto('/');
  await page.waitForLoadState('load');
  await page.waitForTimeout(1500);
  await expect(page.locator('html')).not.toHaveAttribute('data-hero', /.+/);
  await expect(page.locator('.hero-canvas')).toHaveCount(0);
  expect(await stillOpacity(page)).toBe(1);
  await expect(page.locator('[data-hero-pause]')).toBeHidden();
  await expect(page.getByRole('img', { name: ALT })).toBeVisible();
  await expect(page.locator('[data-hero-stages]')).toContainText(/raw\s*→\s*deduped\s*→\s*gold/);
  for (const k of ['raw', 'deduped', 'gold']) await expect(page.locator(`[data-count="${k}"]`)).toHaveText('');
  await ctx.close();
});

test('low-power device (4 cores): still', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 4 }));
  await page.goto('/');
  await page.waitForTimeout(1500);
  await expect(page.locator('.hero-canvas')).toHaveCount(0);
  expect(await stillOpacity(page)).toBe(1);
});

test('no WebGL2: falls back to the still', async ({ page }) => {
  await forceCapable(page);
  await page.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    // @ts-expect-error test override
    HTMLCanvasElement.prototype.getContext = function (type: string, ...rest: unknown[]) {
      return type === 'webgl2' ? null : orig.call(this, type, ...rest);
    };
  });
  await page.goto('/');
  await page.waitForFunction(() => !document.documentElement.dataset.hero, null, { timeout: 8000 });
  await expect.poll(() => stillOpacity(page)).toBe(1);
});

test('capable device: live starts, counters tick up with gold ≤ deduped ≤ raw, pause toggles, no console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await goLive(page);
  await expect(page.locator('.hero-canvas')).toHaveCount(1);
  await expect.poll(async () => (await counts(page))[0], { timeout: 10000 }).toBeGreaterThan(0);
  const first = await counts(page);
  await page.waitForTimeout(2500);
  const [raw, deduped, gold] = await counts(page);
  expect(raw).toBeGreaterThan(first[0]);
  expect(gold).toBeLessThanOrEqual(deduped);
  expect(deduped).toBeLessThanOrEqual(raw);
  expect(raw).toBeLessThan(500); // since-load counts stay small: never a throughput claim

  const pause = page.locator('[data-hero-pause]');
  await expect(pause).toBeVisible();
  expect((await pause.boundingBox())!.width).toBeGreaterThanOrEqual(44);
  await pause.click();
  await expect(pause).toHaveAttribute('aria-pressed', 'true');
  await expect(pause).toHaveAccessibleName('Play refinery animation');
  await pause.click();
  await expect(pause).toHaveAttribute('aria-pressed', 'false');
  await expect(pause).toHaveAccessibleName('Pause refinery animation');
  expect(errors).toEqual([]);
});

test('holding Space on the focused scene speeds it up without scrolling; releasing slows it back down', async ({ page }) => {
  await goLive(page);
  const scene = page.locator('[data-hero-scene]');
  await scene.focus();
  const y0 = await page.evaluate(() => scrollY);
  await page.keyboard.down('Space');
  await expect.poll(async () => Number(await scene.getAttribute('data-speed')), { timeout: 5000 }).toBeGreaterThan(3);
  await page.keyboard.up('Space');
  await expect.poll(async () => Number(await scene.getAttribute('data-speed')), { timeout: 5000 }).toBeLessThan(1.5);
  expect(await page.evaluate(() => scrollY)).toBe(y0);
});

test('Space typed into the search box does not change the speed', async ({ page }) => {
  await goLive(page);
  await page.waitForFunction(() => {
    const island = document.querySelector('dialog.cmdk')?.closest('astro-island');
    return !!island && !island.hasAttribute('ssr');
  });
  await page.keyboard.press('Control+k');
  const box = page.getByRole('combobox');
  await box.focus();
  await page.keyboard.down('Space');
  await page.waitForTimeout(800);
  await page.keyboard.up('Space');
  expect(Number(await page.locator('[data-hero-scene]').getAttribute('data-speed'))).toBeLessThan(1.5);
});

test('hovering a moving block shows an illustrative row; leaving hides it', async ({ page }) => {
  await goLive(page);
  const scene = page.locator('[data-hero-scene]');
  const tip = page.locator('[data-hero-tooltip]');
  const r = (await scene.boundingBox())!;
  // walk the belt's diagonal (top-left of the frame to bottom-right) until a block is under the pointer
  let found = false;
  for (let i = 0; i < 40 && !found; i++) {
    const t = 0.3 + (i / 40) * 0.5;
    await page.mouse.move(r.x + r.width * (0.33 + t * 0.35), r.y + r.height * (0.25 + t * 0.5));
    await page.waitForTimeout(60);
    found = await tip.isVisible();
  }
  expect(found).toBe(true);
  await expect(tip).toContainText('Illustrative data');
  await expect(tip).toContainText(/claim C-\d+/);
  await page.mouse.move(r.x - 40, r.y - 40);
  await expect(tip).toBeHidden();
});

test('switching the theme while live swaps the plates to the dark set', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await goLive(page);
  await expect(page.locator('[data-hero-back]')).toHaveAttribute('src', /-light-/);
  const toggle = page.locator('[data-theme-toggle]').first();
  await toggle.click(); // system → light
  await toggle.click(); // light → dark
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('[data-hero-back]')).toHaveAttribute('src', /-dark-/, { timeout: 5000 });
  await expect(page.locator('[data-hero-fore]')).toHaveAttribute('src', /-dark-/);
});
