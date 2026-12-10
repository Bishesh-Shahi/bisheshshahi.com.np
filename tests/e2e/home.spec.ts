import { test, expect } from '@playwright/test';

test('git-log: newest role open by default, others expand with keyboard', async ({ page }) => {
  await page.goto('/#work');
  const commits = page.locator('.gitlog > li details');
  await expect(commits.first()).toHaveAttribute('open', '');
  await expect(commits.first()).toContainText('Healthcare data platform');
  const second = commits.nth(1);
  await expect(second).not.toHaveAttribute('open', '');
  await second.locator('summary').focus();
  await page.keyboard.press('Enter');
  await expect(second).toHaveAttribute('open', '');
  await expect(second).toContainText('30+ legacy ETL workflows');
});

test('experience is in resume order, newest first', async ({ page }) => {
  await page.goto('/');
  const companies = await page.locator('.gitlog .company').allTextContents();
  expect(companies).toEqual(['Healthcare data platform', 'Insurance carrier', 'Regional bank', 'Healthcare analytics company', 'Winona State University']);
});

test('impact numbers are readable without JS and with reduced motion', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce', javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('/');
  const nums = await page.locator('.impact [data-countup]').allTextContents();
  expect(nums).toEqual(['6 yrs', '~5M/day', '~40%', '~35%', '300+']);
  await ctx.close();
});

test('copy email: copies and announces it', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/#contact');
  await page.getByRole('button', { name: 'Copy email' }).click();
  await expect(page.locator('[data-copy-status]')).toHaveText('Email address copied to clipboard');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('bisheshshahi921@gmail.com');
});

test('résumé page: content present, no phone, prints to PDF', async ({ page }) => {
  await page.goto('/resume');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Bishesh Shahi');
  await expect(page.getByRole('heading', { name: 'Experience' })).toBeVisible();
  const text = await page.locator('main').innerText();
  expect(text).not.toMatch(/\(\d{3}\)\s?\d{3}-\d{4}|\d{3}-\d{3}-\d{4}/);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.site-header')).toBeHidden();
  const pdf = await page.pdf({ format: 'Letter' });
  expect(pdf.byteLength).toBeGreaterThan(10_000);
});

test('hero leads with the pitch; footer shows Fort Worth time, and a plain line without JS', async ({ browser }) => {
  const ctx = await browser.newContext({ timezoneId: 'Asia/Kathmandu' });
  const page = await ctx.newPage();
  await page.clock.setFixedTime(new Date('2026-12-05T23:04:00Z')); // 5:04 pm in Fort Worth (CST)
  await page.goto('/');
  await expect(page.locator('.hero .lead')).toHaveText('I make data that businesses, and their AI, can trust.');
  const here = page.locator('[data-local-time]');
  await expect(here).toHaveText(/^It's 5:04\u00a0pm in Fort Worth, Texas\.$/);
  await expect(here.locator('time')).toHaveAttribute('datetime', '2026-12-05T23:04:00.000Z');
  await ctx.close();

  const noJs = await browser.newContext({ javaScriptEnabled: false });
  const p2 = await noJs.newPage();
  await p2.goto('/');
  await expect(p2.locator('[data-local-time]')).toHaveText('Based in Fort Worth, Texas.');
  await noJs.close();
});
