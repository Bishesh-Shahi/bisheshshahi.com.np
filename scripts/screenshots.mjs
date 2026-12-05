#!/usr/bin/env node
/**
 * Full-page screenshots at 1440 / 1024 / 768 / 390 in light and dark.
 * Needs a running preview (npm run preview). Output: screenshots/<label>/<page>-<width>-<scheme>.png
 *
 * Usage: node scripts/screenshots.mjs <label> [path ...]
 *   e.g. node scripts/screenshots.mjs phase-0 / /blog
 */
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const [label = 'latest', ...paths] = process.argv.slice(2);
const pages = paths.length ? paths : ['/'];
const base = process.env.BASE_URL ?? 'http://localhost:4321';
const widths = [1440, 1024, 768, 390];
const schemes = ['light', 'dark'];
const reduced = process.env.REDUCED_MOTION === '1';

mkdirSync(`screenshots/${label}`, { recursive: true });
const browser = await chromium.launch();
for (const path of pages) {
  for (const width of widths) {
    for (const scheme of schemes) {
      const ctx = await browser.newContext({
        viewport: { width, height: 900 },
        colorScheme: scheme,
        reducedMotion: reduced ? 'reduce' : 'no-preference',
        deviceScaleFactor: 1,
      });
      const page = await ctx.newPage();
      await page.goto(base + path, { waitUntil: 'networkidle' });
      // Let entrance animations settle
      await page.waitForTimeout(800);
      // If the live 3D hero is starting, wait for it to finish assembling (or fall back) before capturing
      await page
        .waitForFunction(
          () => {
            const h = document.documentElement.dataset.hero;
            const s = document.querySelector('[data-hero-stages]')?.getAttribute('data-stage');
            return !h || (h === 'live' && (s === 'gold' || s === 'done'));
          },
          null,
          { timeout: 12000 },
        )
        .catch(() => {});
      await page.waitForTimeout(1200);
      const name = (path === '/' ? 'home' : path.replace(/^\/|\/$/g, '').replace(/\//g, '_')) + `-${width}-${scheme}${reduced ? '-reduced' : ''}.png`;
      await page.screenshot({ path: `screenshots/${label}/${name}`, fullPage: true });
      await ctx.close();
      console.log(`✓ ${label}/${name}`);
    }
  }
}
await browser.close();
