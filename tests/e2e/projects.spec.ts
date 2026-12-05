import { test, expect } from '@playwright/test';

const SLUGS = ['claims-lakehouse', 'rag-retrieval', 'spark-migration', 'event-streaming'];

test('home lists the four case studies in order, each card linking to its page', async ({ page }) => {
  await page.goto('/#projects');
  const titles = page.locator('#projects .cases h3 a');
  await expect(titles).toHaveCount(4);
  expect(await titles.evaluateAll((as) => as.map((a) => a.getAttribute('href')))).toEqual(SLUGS.map((s) => `/projects/${s}`));
  // the whole card is clickable, not just the title
  const card = page.locator('#projects .cases article').first();
  await card.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300); // let smooth scrolling settle before measuring
  const box = (await card.boundingBox())!;
  await page.mouse.click(box.x + box.width - 20, box.y + box.height - 20);
  await expect(page).toHaveURL(/\/projects\/claims-lakehouse$/);
});

test('open-source section shows the empty state while nothing is pinned', async ({ page }) => {
  await page.goto('/#projects');
  const oss = page.locator('[data-oss]');
  await expect(oss.getByText(/Working on something worth pinning/)).toBeVisible();
  await expect(oss.locator('[data-repo]')).toHaveCount(0);
  await expect(oss.getByRole('link', { name: /All repos on GitHub/ })).toHaveAttribute('href', 'https://github.com/Bishesh-Shahi');
});

test('case study page: title, metrics, readable diagram, story sections, pager', async ({ page }) => {
  await page.goto('/projects/claims-lakehouse');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Claims lakehouse on Delta Live Tables');
  await expect(page.locator('.metrics dd').first()).toHaveText('~5M');
  // diagram is an ordered list a screen reader can read in order
  const stages = page.locator('.flow > li');
  await expect(stages).toHaveCount(5);
  await expect(stages.nth(1)).toContainText('Step 2:');
  await expect(stages.nth(1)).toContainText('Bronze');
  for (const h of ['The problem', 'What I built', 'My role', 'Result']) {
    await expect(page.getByRole('heading', { level: 2, name: h })).toBeVisible();
  }
  await expect(page.getByRole('navigation', { name: 'More case studies' }).getByRole('link')).toHaveCount(1);
  await page.getByRole('link', { name: /Next/ }).click();
  await expect(page).toHaveURL(/\/projects\/rag-retrieval$/);
  await expect(page.getByRole('navigation', { name: 'More case studies' }).getByRole('link')).toHaveCount(2);
});

test('card title and page heading share a view-transition name (the morph)', async ({ page }) => {
  await page.goto('/');
  const cardName = await page.locator('#projects .cases h3').first().evaluate((el) => getComputedStyle(el).viewTransitionName);
  await page.goto('/projects/claims-lakehouse');
  const pageName = await page.getByRole('heading', { level: 1 }).evaluate((el) => getComputedStyle(el).viewTransitionName);
  expect(cardName).toBe('proj-claims-lakehouse');
  expect(pageName).toBe(cardName);
});

test('every case study page exists and has no confidential-looking leftovers', async ({ page }) => {
  for (const s of SLUGS) {
    const res = await page.goto(`/projects/${s}`);
    expect(res?.status()).toBe(200);
    const text = await page.locator('main').innerText();
    expect(text).not.toMatch(/TODO|lorem|\{\{|undefined/i);
  }
});

test('phones: diagram stacks vertically', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await page.goto('/projects/claims-lakehouse');
  const [a, b] = await page.locator('.flow > li').evaluateAll((els) => els.slice(0, 2).map((e) => e.getBoundingClientRect().top));
  expect(b).toBeGreaterThan(a + 20);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await ctx.close();
});
