#!/usr/bin/env node
/**
 * Lighthouse (mobile + desktop) against the running preview. Fails if any category < 95.
 * Usage: node scripts/lighthouse.mjs [path ...]   (needs `npm run preview` on :4321)
 * Uses CHROME_PATH, or Playwright's Chromium if unset.
 */
import lighthouse from 'lighthouse';
import * as chromeLauncher from 'chrome-launcher';
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';

const base = process.env.BASE_URL ?? 'http://localhost:4321';
const paths = process.argv.slice(2).filter((p) => p.startsWith('/'));
const targets = paths.length ? paths : ['/'];
const MIN = 95;
const chromePath = process.env.CHROME_PATH ?? chromium.executablePath();

mkdirSync('screenshots/lighthouse', { recursive: true });
const chrome = await chromeLauncher.launch({ chromePath, chromeFlags: ['--headless=new', '--no-sandbox'] });
let failed = false;
try {
  for (const path of targets) {
    for (const formFactor of ['mobile', 'desktop']) {
      const config = formFactor === 'desktop'
        ? { extends: 'lighthouse:default', settings: { formFactor: 'desktop', screenEmulation: { mobile: false, width: 1350, height: 940, deviceScaleFactor: 1, disabled: false }, throttling: { rttMs: 40, throughputKbps: 10240, cpuSlowdownMultiplier: 1 } } }
        : { extends: 'lighthouse:default' };
      const result = await lighthouse(base + path, { port: chrome.port, output: 'html', logLevel: 'error' }, config);
      const cats = result.lhr.categories;
      const scores = Object.fromEntries(Object.entries(cats).map(([k, v]) => [k, Math.round((v.score ?? 0) * 100)]));
      const name = `${path === '/' ? 'home' : path.replace(/\//g, '_')}-${formFactor}`;
      writeFileSync(`screenshots/lighthouse/${name}.html`, result.report);
      const low = Object.entries(scores).filter(([, s]) => s < MIN);
      if (low.length) failed = true;
      console.log(`${low.length ? '✖' : '✓'} ${path} ${formFactor}: ${Object.entries(scores).map(([k, s]) => `${k} ${s}`).join(' · ')}`);
      if (low.length) {
        for (const a of Object.values(result.lhr.audits)) {
          if (a.score !== null && a.score < 0.9 && a.scoreDisplayMode !== 'informative' && a.scoreDisplayMode !== 'notApplicable') console.log(`    - ${a.id}: ${a.title} ${a.displayValue ?? ''}`);
        }
      }
    }
  }
} finally {
  await chrome.kill();
}
process.exit(failed ? 1 : 0);
