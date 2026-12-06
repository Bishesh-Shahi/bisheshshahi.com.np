#!/usr/bin/env node
/**
 * Build the site with draft posts included, into dist-drafts/, and preview it.
 * Use it to read drafts exactly as they will look in production. Never deploy dist-drafts/.
 *   npm run preview:drafts
 */
import { spawnSync } from 'node:child_process';

const env = { ...process.env, SHOW_DRAFTS: '1' };
const run = (args) => {
  const r = spawnSync('npx', ['astro', ...args], { stdio: 'inherit', env, shell: process.platform === 'win32' });
  if (r.status !== 0) process.exit(r.status ?? 1);
};
run(['build', '--outDir', 'dist-drafts']);
spawnSync('npx', ['pagefind', '--site', 'dist-drafts'], { stdio: 'inherit', shell: process.platform === 'win32' });
// Astro runs one preview server per project, so serve the drafts build with a tiny static server
spawnSync(process.execPath, ['scripts/serve-static.mjs', 'dist-drafts', process.env.PORT ?? '4322'], { stdio: 'inherit' });
