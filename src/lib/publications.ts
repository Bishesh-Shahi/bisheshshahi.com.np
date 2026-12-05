/**
 * Publications: src/data/publications.json is the source of truth.
 * Google Scholar has no API and blocks scraping, so the data is refreshed by pasting the
 * profile page text into scripts/publications/paste.txt and running `npm run pubs:import`.
 * Pure functions only, so the import script and unit tests can use them directly.
 */

export interface Publication {
  title: string;
  authors: string;
  venue: string;
  year: number;
  citations: number;
  url: string;
  /** Kept in the file but not shown, e.g. a Scholar duplicate */
  hidden?: boolean;
  [extra: string]: unknown;
}

export interface PublicationsFile {
  profileUrl: string;
  citationsAsOf: string;
  publications: Publication[];
}

/** Throws a readable error if the file is malformed (runs at build time, so a bad edit fails the build). */
export function validatePublications(data: unknown): PublicationsFile {
  const fail = (msg: string): never => {
    throw new Error(`src/data/publications.json: ${msg}`);
  };
  if (!data || typeof data !== 'object') fail('expected an object');
  const d = data as Record<string, unknown>;
  if (typeof d.profileUrl !== 'string' || !d.profileUrl.startsWith('https://')) fail('profileUrl must be an https URL');
  if (typeof d.citationsAsOf !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d.citationsAsOf)) fail('citationsAsOf must be YYYY-MM-DD');
  if (!Array.isArray(d.publications)) fail('publications must be a list');
  (d.publications as unknown[]).forEach((p, i) => {
    const at = `publications[${i}]`;
    if (!p || typeof p !== 'object') fail(`${at} must be an object`);
    const r = p as Record<string, unknown>;
    if (typeof r.title !== 'string' || !r.title.trim()) fail(`${at}.title is required`);
    if (typeof r.authors !== 'string') fail(`${at}.authors must be text`);
    if (typeof r.venue !== 'string') fail(`${at}.venue must be text (use "" if unknown)`);
    if (!Number.isInteger(r.year)) fail(`${at}.year must be a whole number`);
    if (!Number.isInteger(r.citations) || (r.citations as number) < 0) fail(`${at}.citations must be 0 or more`);
    if (typeof r.url !== 'string' || !r.url.startsWith('https://')) fail(`${at}.url must be an https URL`);
  });
  return d as unknown as PublicationsFile;
}

/** Visible papers, newest first, then most cited, then title. */
export function visiblePublications(file: PublicationsFile): Publication[] {
  return file.publications
    .filter((p) => !p.hidden)
    .sort((a, b) => b.year - a.year || b.citations - a.citations || a.title.localeCompare(b.title));
}

export type AuthorPart = { text: string; me: boolean };

/** Splits an author string so the site owner's name can be emphasised ("B Shahi", "Bishesh Shahi", "BS Shahi"). */
export function splitAuthors(authors: string, surname = 'Shahi', initial = 'B'): AuthorPart[] {
  const me = new RegExp(`^(${initial}[A-Z]*|${initial}\\w+)\\s+${surname}$`);
  const names = authors.split(/,\s*/);
  return names.map((n, i) => ({ text: n + (i < names.length - 1 ? ', ' : ''), me: me.test(n.trim()) }));
}

/** "2026-12-05" → "5 December 2026" (no timezone surprises: parsed by hand). */
export function formatDay(iso: string): string {
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${months[m - 1]} ${y}`;
}

export const normTitle = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export interface PastedPaper {
  title: string;
  authors: string;
  venue: string;
  year: number;
  citations: number;
}

/**
 * Parses text copied from a Google Scholar profile page (select all, copy).
 * Each paper appears as: title / authors / venue (optional) / a line with "citations year" or just "year".
 * Everything before the "Title … Cited by … Year" header and after the list is ignored.
 */
export function parseScholarPaste(text: string): PastedPaper[] {
  const lines = text.replace(/\r/g, '').split('\n').map((l) => l.trim());
  const header = lines.findIndex((l) => /^title\b/i.test(l) && /cited by/i.test(l) && /year/i.test(l));
  const body = header >= 0 ? lines.slice(header + 1) : lines;
  const end = /^(show more|articles \d|help|privacy|terms|\d+\s*[–-]\s*\d+$)/i;
  // "24 2025", "24* 2025", "2025", "* 2025"; citations column may be empty
  const tail = /^(?:(\d+)\s*\*?\s+|\*\s+)?((?:19|20)\d{2})$/;

  const out: PastedPaper[] = [];
  let buf: string[] = [];
  let cites: number | null = null; // citation count on its own line, before the year line
  for (const raw of body) {
    const line = raw.replace(/\s+/g, ' ').trim();
    if (!line) continue;
    if (end.test(line) && buf.length === 0) break;
    const m = line.match(tail);
    if (m && buf.length >= 2) {
      const [title, authors, ...rest] = buf;
      out.push({ title, authors, venue: rest.join(' '), year: Number(m[2]), citations: m[1] ? Number(m[1]) : (cites ?? 0) });
      buf = [];
      cites = null;
    } else if (/^\d+\*?$/.test(line) && buf.length >= 2) {
      cites = parseInt(line, 10);
    } else {
      buf.push(line);
    }
  }
  return out;
}

export interface MergeResult {
  file: PublicationsFile;
  added: string[];
  updated: string[];
  skippedDuplicates: string[];
  missing: string[];
}

/**
 * Merges pasted papers into the existing file.
 * - Matched by normalised title. Pasted text updates authors, venue, year and citations.
 * - Everything else on an existing entry (url, hidden, any field you added by hand) is kept.
 * - A title pasted twice (Scholar duplicates) keeps one: the one whose year matches the existing entry, else the first.
 * - New papers link to the profile until you paste their own Scholar link into `url`.
 * - Papers in the file but not in the paste are kept (and listed in `missing`) so nothing disappears silently.
 */
export function mergePublications(existing: PublicationsFile, pasted: PastedPaper[], today: string): MergeResult {
  const byTitle = new Map(existing.publications.map((p) => [normTitle(p.title), p]));
  const groups = new Map<string, PastedPaper[]>();
  for (const p of pasted) {
    const k = normTitle(p.title);
    groups.set(k, [...(groups.get(k) ?? []), p]);
  }
  const added: string[] = [];
  const updated: string[] = [];
  const skippedDuplicates: string[] = [];
  const seen = new Set<string>();
  const result: Publication[] = [];

  for (const [k, list] of groups) {
    const old = byTitle.get(k);
    const pick = (old && list.find((p) => p.year === old.year)) || list[0];
    list.filter((p) => p !== pick).forEach((p) => skippedDuplicates.push(`${p.title} (${p.year})`));
    seen.add(k);
    if (old) {
      const next = { ...old, authors: pick.authors, venue: pick.venue || old.venue, year: pick.year, citations: pick.citations };
      if (JSON.stringify(next) !== JSON.stringify(old)) updated.push(pick.title);
      result.push(next);
    } else {
      added.push(pick.title);
      result.push({ ...pick, url: existing.profileUrl });
    }
  }
  const missing: string[] = [];
  for (const p of existing.publications) {
    if (!seen.has(normTitle(p.title))) {
      missing.push(p.title);
      result.push(p);
    }
  }
  return { file: { ...existing, citationsAsOf: today, publications: result }, added, updated, skippedDuplicates, missing };
}
