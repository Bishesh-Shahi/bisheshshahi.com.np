import { test, expect } from '@playwright/test';
import data from '../../src/data/publications.json' with { type: 'json' };

const visible = data.publications.filter((p) => !(p as { hidden?: boolean }).hidden);

test('research lists every visible paper, newest first, with my name emphasised', async ({ page }) => {
  await page.goto('/#research');
  const rows = page.locator('#research .pub');
  await expect(rows).toHaveCount(visible.length);
  const years = (await rows.locator('.year').allTextContents()).map(Number);
  expect([...years].sort((a, b) => b - a)).toEqual(years);
  // only one Emotion Detection entry (the Scholar duplicate is not shown)
  await expect(page.locator('#research .title', { hasText: 'Emotion Detection' })).toHaveCount(1);
  const mine = await page.locator('#research .authors strong').allTextContents();
  expect(mine.length).toBeGreaterThan(0);
  for (const m of mine) expect(m.replace(/,\s*$/, '').trim()).toBe('B Shahi');
});

test('each row opens its paper and the Scholar profile is linked', async ({ page }) => {
  await page.goto('/#research');
  const first = page.locator('#research .pub').first();
  const href = await first.locator('.title a').getAttribute('href');
  expect(href).toMatch(/^https:\/\/scholar\.google\.com\//);
  await expect(page.getByRole('link', { name: 'View on Google Scholar' })).toHaveAttribute('href', data.profileUrl);
  await expect(page.locator('#research .asof')).toContainText('Citation counts as of');
  // the whole row is the target
  const box = (await first.boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(44);
});
