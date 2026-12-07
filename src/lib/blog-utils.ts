/** Pure helpers for the blog (no astro:content import, so unit tests can use them). */

export interface PostLike {
  id: string;
  data: { title: string; date: Date; tags: string[]; series?: string; draft: boolean; externalUrl?: string };
  body?: string;
}

/** "Delta Live Tables" → "delta-live-tables" */
export function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Minutes to read at ~220 wpm, ignoring code fences, import lines and markup. Never less than 1. */
export function readingMinutes(body = ''): number {
  const text = body
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/^import .*$/gm, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[#>*_`[\]()|-]/g, ' ');
  const words = text.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

export function sortNewestFirst<T extends PostLike>(posts: T[]): T[] {
  return [...posts].sort((a, b) => b.data.date.getTime() - a.data.date.getTime() || a.data.title.localeCompare(b.data.title));
}

export function groupByYear<T extends PostLike>(posts: T[]): { year: number; posts: T[] }[] {
  const groups = new Map<number, T[]>();
  for (const p of sortNewestFirst(posts)) {
    const y = p.data.date.getUTCFullYear();
    groups.set(y, [...(groups.get(y) ?? []), p]);
  }
  return [...groups].map(([year, list]) => ({ year, posts: list }));
}

/** Posts sharing the most tags (same series counts as one extra tag), newest first on ties. */
export function relatedPosts<T extends PostLike>(post: T, all: T[], n = 3): T[] {
  const tags = new Set(post.data.tags.map(slugify));
  return sortNewestFirst(all)
    .filter((p) => p.id !== post.id)
    .map((p) => {
      let score = p.data.tags.filter((t) => tags.has(slugify(t))).length;
      if (post.data.series && p.data.series === post.data.series) score += 1;
      return { p, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, n)
    .map((x) => x.p);
}

/** Older and newer neighbours in the date-sorted list. */
export function neighbours<T extends PostLike>(post: T, all: T[]): { older?: T; newer?: T } {
  const list = sortNewestFirst(all);
  const i = list.findIndex((p) => p.id === post.id);
  return { newer: i > 0 ? list[i - 1] : undefined, older: i >= 0 && i < list.length - 1 ? list[i + 1] : undefined };
}

/** All tags with counts, most used first, then A–Z. Variants that slugify the same are merged. */
export function tagCounts(posts: PostLike[]): { tag: string; slug: string; count: number }[] {
  const m = new Map<string, { tag: string; slug: string; count: number }>();
  for (const p of posts)
    for (const t of p.data.tags) {
      const slug = slugify(t);
      const e = m.get(slug) ?? { tag: t, slug, count: 0 };
      e.count += 1;
      m.set(slug, e);
    }
  return [...m.values()].sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "5 Dec 2026" in UTC, so the build machine's timezone never shifts a date. */
export function formatPostDate(d: Date): string {
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
/** "Dec 5" for the dense archive (the year is the group heading). */
export function formatShortDate(d: Date): string {
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

/** Where a list entry points: its own page, or the original for a link-only entry (e.g. a Medium post). */
export function entryUrl(post: { id: string; data: { externalUrl?: string } }): string {
  return post.data.externalUrl ?? `/blog/${post.id}`;
}
