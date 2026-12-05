#!/usr/bin/env node
/**
 * Fails the build if anything that looks like a phone number ends up in the built site.
 *
 * - Always checks formatted US numbers: (214) 555-0187, 214-555-0187, 214.555.0187, +1 214 555 0187.
 * - Also checks your private number(s) in any format, read from the PRIVATE_PHONE env var
 *   (comma-separated) or private/phone.txt. Neither is committed, so the number never enters the repo.
 *
 * Usage: node scripts/check-no-phone.mjs dist
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const FORMATTED = /(?<![\d.-])(?:\+?1[\s.-]?)?(?:\(\d{3}\)\s?|\d{3}[\s.-])\d{3}[\s.-]\d{4}(?![\d-])/g;
const TEXT_EXT = new Set(['.html', '.xml', '.json', '.txt', '.js', '.mjs', '.css', '.svg', '.webmanifest', '.md']);

/**
 * @param {string} text
 * @param {string[]} privateNumbers digits-only private numbers to match in any format
 * @returns {string[]} matches
 */
export function findPhoneNumbers(text, privateNumbers = []) {
  const hits = [...text.matchAll(FORMATTED)].map((m) => m[0]);
  if (privateNumbers.length) {
    const digitsOnly = text.replace(/\D+/g, '');
    for (const n of privateNumbers) {
      const tail = n.slice(-10);
      if (tail.length === 10 && digitsOnly.includes(tail)) hits.push(`[private number ending ${tail.slice(-2)}]`);
    }
  }
  return hits;
}

function loadPrivateNumbers() {
  const raw = [process.env.PRIVATE_PHONE ?? ''];
  const file = resolve('private/phone.txt');
  if (existsSync(file)) raw.push(readFileSync(file, 'utf8'));
  return raw.join(',').split(/[,\n]/).map((s) => s.replace(/\D/g, '')).filter((s) => s.length >= 10);
}

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else if (TEXT_EXT.has(extname(p))) yield p;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2] ?? 'dist';
  if (!existsSync(dir)) { console.error(`check-no-phone: ${dir}/ not found`); process.exit(1); }
  const priv = loadPrivateNumbers();
  let bad = 0;
  for (const file of walk(dir)) {
    // Private-number check scans per-file digits; restrict to text a human would read (HTML/XML/JSON/TXT)
    const scanPrivate = ['.html', '.xml', '.json', '.txt', '.md'].includes(extname(file));
    const hits = findPhoneNumbers(readFileSync(file, 'utf8'), scanPrivate ? priv : []);
    if (hits.length) { bad++; console.error(`✖ ${file}: ${hits.join(', ')}`); }
  }
  if (bad) { console.error(`check-no-phone: phone number(s) found in ${bad} file(s). Remove them before deploying.`); process.exit(1); }
  console.log(`check-no-phone: no phone numbers found in ${dir}/${priv.length ? ' (private number checked)' : ''}`);
}
