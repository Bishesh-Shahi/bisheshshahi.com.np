import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const promote = (page: Page) => page.locator('[data-promote]');
const redact = (page: Page) => page.locator('[data-redact]');
const activeView = (root: ReturnType<typeof promote>) => root.locator('.view.is-active');

async function ready(page: Page) {
  await page.goto('/#craft');
  await expect(promote(page)).toHaveAttribute('data-ready', '');
  await expect(redact(page)).toHaveAttribute('data-ready', '');
}

const axe = (page: Page) =>
  new AxeBuilder({ page }).include('#craft').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
const serious = (r: Awaited<ReturnType<typeof axe>>) =>
  r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes[0]?.target}`);

test('without JS every stage is readable and the controls are hidden', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('/#craft');
  await expect(promote(page).locator('.view')).toHaveCount(3);
  for (const v of await promote(page).locator('.view').all()) await expect(v).toBeVisible();
  for (const v of await redact(page).locator('.view').all()) await expect(v).toBeVisible();
  await expect(promote(page).getByRole('button', { name: 'Step' })).toBeHidden();
  await expect(redact(page).getByRole('slider')).toBeHidden();
  await ctx.close();
});

test('promote: Step walks Bronze → Silver → Gold, announces each, Reset returns', async ({ page }) => {
  await ready(page);
  const root = promote(page);
  const live = root.locator('[data-live]');
  await expect(activeView(root)).toHaveAttribute('data-view', 'bronze');
  await root.getByRole('button', { name: 'Step' }).click();
  await expect(activeView(root)).toHaveAttribute('data-view', 'silver');
  await expect(activeView(root).getByText('duplicate', { exact: true })).toBeVisible();
  await expect(live).toHaveText(/^Silver: Dropped 1 duplicate/);
  await root.getByRole('button', { name: 'Step' }).click();
  await expect(activeView(root)).toHaveAttribute('data-view', 'gold');
  await expect(activeView(root).getByRole('cell', { name: 'Summit' })).toBeVisible();
  await expect(root.locator('[data-hold]')).toHaveAttribute('aria-disabled', 'true');
  await expect(root.locator('[aria-current="step"]')).toHaveText('Gold');
  expect(serious(await axe(page))).toEqual([]);
  await root.getByRole('button', { name: 'Reset' }).click();
  await expect(activeView(root)).toHaveAttribute('data-view', 'bronze');
});

test('promote: a full press-and-hold promotes; letting go early rolls back', async ({ page }) => {
  await ready(page);
  const root = promote(page);
  const hold = root.locator('[data-hold]');
  await hold.scrollIntoViewIfNeeded();
  const box = (await hold.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);

  await page.mouse.down();
  await page.waitForTimeout(300);
  await page.mouse.up();
  await page.waitForTimeout(400);
  await expect(activeView(root)).toHaveAttribute('data-view', 'bronze');
  const scale = await root.locator('.hold-fill').evaluate((el) => el.style.transform);
  expect(scale).toMatch(/scaleX\(0(\.0+\d*)?\)/);

  await page.mouse.down();
  await page.waitForTimeout(1300);
  await page.mouse.up();
  await expect(activeView(root)).toHaveAttribute('data-view', 'silver');
  await expect(hold).toHaveAccessibleName(/Gold/);
});

test('promote: holding Space on the button works from the keyboard', async ({ page }) => {
  await ready(page);
  const root = promote(page);
  await root.locator('[data-hold]').focus();
  await page.keyboard.down(' ');
  await page.waitForTimeout(1300);
  await page.keyboard.up(' ');
  await expect(activeView(root)).toHaveAttribute('data-view', 'silver');
  // a quick tap does not promote
  await page.keyboard.press(' ');
  await page.waitForTimeout(300);
  await expect(activeView(root)).toHaveAttribute('data-view', 'silver');
});

test('redact: the slider moves through the stages and masked text holds no PHI', async ({ page }) => {
  await ready(page);
  const root = redact(page);
  const slider = root.getByRole('slider', { name: 'Stage' });
  await slider.focus();
  await page.keyboard.press('ArrowRight');
  await expect(slider).toHaveAttribute('aria-valuetext', 'Detect PHI');
  await expect(activeView(root).locator('mark.phi')).toHaveCount(5);
  await page.keyboard.press('ArrowRight');
  await expect(activeView(root)).toHaveAttribute('data-view', 'mask');
  await expect(activeView(root).locator('.note-text')).not.toContainText('Delgado');
  await page.keyboard.press('End');
  await expect(activeView(root)).toHaveAttribute('data-view', 'embed');
  await expect(root.locator('[data-live]')).toHaveText(/^Chunk & embed: \d masked chunks/);
  const chunks = await activeView(root).locator('.chunk-text').allTextContents();
  expect(chunks.length).toBeGreaterThanOrEqual(2);
  for (const c of chunks) expect(c).not.toMatch(/Delgado|1984-07-19|00482913/);
  expect(serious(await axe(page))).toEqual([]);
  // clicking a tick label jumps there
  await root.locator('[data-tick="0"]').click();
  await expect(activeView(root)).toHaveAttribute('data-view', 'raw');
});

test('reduced motion: demos still work, with no entrance animation left behind', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await ready(page);
  const root = promote(page);
  await root.getByRole('button', { name: 'Step' }).click();
  const v = activeView(root);
  await expect(v).toHaveAttribute('data-view', 'silver');
  expect(await v.evaluate((el) => [el.style.opacity, el.style.transform])).toEqual(['', '']);
  await ctx.close();
});
