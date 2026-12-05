import { test, expect, type Page } from '@playwright/test';

const forceCapable = (page: Page) =>
  page.addInitScript(() => {
    Object.defineProperty(navigator, 'deviceMemory', { get: () => 8 });
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 });
  });

const stillOpacity = (page: Page) =>
  page.locator('.hero-still img').evaluate((el) => Number(getComputedStyle(el).opacity));

test('reduced motion: static portrait, no canvas, no pause button', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto('/');
  await page.waitForLoadState('load');
  await page.waitForTimeout(1500);
  await expect(page.locator('html')).not.toHaveAttribute('data-hero', /.+/);
  await expect(page.locator('.hero-canvas')).toHaveCount(0);
  expect(await stillOpacity(page)).toBe(1);
  await expect(page.locator('[data-hero-pause]')).toBeHidden();
  await expect(page.getByRole('img', { name: /Portrait of Bishesh Shahi/ })).toBeVisible();
  await ctx.close();
});

test('low-power device (4 cores): static portrait', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 4 }));
  await page.goto('/');
  await page.waitForTimeout(1500);
  await expect(page.locator('.hero-canvas')).toHaveCount(0);
  expect(await stillOpacity(page)).toBe(1);
});

test('no WebGL2: falls back to the still image', async ({ page }) => {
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

test('capable device: live 3D starts, caption updates, pause toggles', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await forceCapable(page);
  await page.goto('/?hero=force');
  await expect(page.locator('html')).toHaveAttribute('data-hero', 'live', { timeout: 20000 });
  await expect(page.locator('.hero-canvas')).toHaveCount(1);
  await expect(page.locator('[data-count="gold"]')).toHaveText(/^\d{1,2},\d{3}$/);
  const pause = page.locator('[data-hero-pause]');
  await expect(pause).toBeVisible();
  const box = await pause.boundingBox();
  expect(box!.width).toBeGreaterThanOrEqual(44);
  await pause.click();
  await expect(pause).toHaveAttribute('aria-pressed', 'true');
  await expect(pause).toHaveAccessibleName('Play portrait animation');
  await pause.click();
  await expect(pause).toHaveAttribute('aria-pressed', 'false');
  expect(errors).toEqual([]);
});
