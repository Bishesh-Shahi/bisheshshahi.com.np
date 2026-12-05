#!/usr/bin/env node
/**
 * Refresh src/data/publications.json from your Google Scholar profile.
 * Scholar has no API and blocks scraping, so this works from text you copy yourself:
 *
 *   1. Open https://scholar.google.com/citations?user=lRLBzpkAAAAJ (click "Show more" until every paper shows)
 *   2. Select all (Ctrl/Cmd+A), copy, and paste into scripts/publications/paste.txt
 *   3. npm run pubs:import            (add --dry-run to preview without writing)
 *
 * Citations, years, authors and venues are updated. Links, `hidden: true` and anything else you
 * edited by hand are kept. New papers link to your profile until you paste their own Scholar link into `url`.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseScholarPaste, mergePublications, validatePublications } from '../../src/lib/publications.ts';

const root = fileURLToPath(new URL('../../', import.meta.url));
const pastePath = `${root}scripts/publications/paste.txt`;
const dataPath = `${root}src/data/publications.json`;
const dry = process.argv.includes('--dry-run');

if (!existsSync(pastePath)) {
  console.error('No scripts/publications/paste.txt yet. Copy your Scholar profile page text into it first (see the top of this script).');
  process.exit(1);
}
const pasted = parseScholarPaste(readFileSync(pastePath, 'utf8'));
if (pasted.length === 0) {
  console.error('Found no papers in paste.txt. Copy the whole profile page, including the "Title / Cited by / Year" header.');
  process.exit(1);
}

const existing = validatePublications(JSON.parse(readFileSync(dataPath, 'utf8')));
const today = new Date().toISOString().slice(0, 10);
const { file, added, updated, skippedDuplicates, missing } = mergePublications(existing, pasted, today);
validatePublications(file);

const list = (label, items) => items.length && console.log(`${label}:\n${items.map((t) => `  - ${t}`).join('\n')}`);
console.log(`Parsed ${pasted.length} papers from paste.txt`);
list('Added (link points to your profile until you add the paper link)', added);
list('Updated', updated);
list('Skipped duplicate titles', skippedDuplicates);
list('In the file but not in the paste (kept; delete by hand if removed from Scholar)', missing);

if (dry) console.log('\n--dry-run: nothing written.');
else {
  writeFileSync(dataPath, `${JSON.stringify(file, null, 2)}\n`);
  console.log(`\nWrote src/data/publications.json (citations as of ${today}).`);
}
