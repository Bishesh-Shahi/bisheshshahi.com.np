#!/usr/bin/env node
/** Screenshots of every Craft demo stage at 1440 and 390, light and dark. Needs a running preview.
 *  Usage: [WIDTHS=1440,390] node scripts/demo-shots.mjs [outDir]   (default screenshots/demos) */
import { mkdirSync } from "node:fs";
import { chromium } from '@playwright/test';
const out = process.argv[2] ?? "screenshots/demos";
mkdirSync(out, { recursive: true });
const base = process.env.BASE_URL ?? "http://localhost:4321";
const b = await chromium.launch();
// WIDTHS=1024,768 node scripts/demo-shots.mjs  to pick other widths
const widths = (process.env.WIDTHS ?? '1440,390').split(',').map(Number);
for (const [w, scheme] of widths.flatMap((w) => [[w, 'light'], [w, 'dark']])) {
  const ctx = await b.newContext({ viewport: { width: w, height: 900 }, colorScheme: scheme });
  const p = await ctx.newPage();
  await p.goto(base + '/#craft');
  await p.waitForSelector('[data-promote][data-ready]');
  const pr = p.locator('[data-promote]'), rd = p.locator('[data-redact]');
  await pr.screenshot({ path: `${out}/promote-bronze-${w}-${scheme}.png` });
  await pr.getByRole('button',{name:'Step'}).click(); await p.waitForTimeout(700);
  await pr.screenshot({ path: `${out}/promote-silver-${w}-${scheme}.png` });
  await pr.getByRole('button',{name:'Step'}).click(); await p.waitForTimeout(700);
  await pr.screenshot({ path: `${out}/promote-gold-${w}-${scheme}.png` });
  const s = rd.getByRole('slider');
  for (const st of ['raw','detect','mask','embed']) {
    await rd.screenshot({ path: `${out}/redact-${st}-${w}-${scheme}.png` });
    await s.focus(); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(800);
  }
  await ctx.close();
}
await b.close();
