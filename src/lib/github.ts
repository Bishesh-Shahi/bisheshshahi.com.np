/**
 * Pure helpers for the GitHub section: shaping API responses, choosing which repos to show,
 * and making a README safe and self-contained for a page on this site.
 * Network code lives in src/loaders/github.ts.
 */

export interface Repo {
  name: string;
  description: string;
  url: string;
  homepage: string;
  language: string;
  stars: number;
  pushedAt: string;
  topics: string[];
  pinned: boolean;
  defaultBranch: string;
}

/** The fields we use from GET /users/{user}/repos */
export interface ApiRepo {
  name: string;
  description: string | null;
  html_url: string;
  homepage: string | null;
  language: string | null;
  stargazers_count: number;
  pushed_at: string;
  topics?: string[];
  fork: boolean;
  archived: boolean;
  private?: boolean;
  default_branch?: string;
}

export interface Selection {
  pinned: string[];
  hide: string[];
  showUnpinned: boolean;
  maxUnpinned: number;
}

export function mapRepo(r: ApiRepo, pinned: boolean): Repo {
  return {
    name: r.name,
    description: r.description ?? '',
    url: r.html_url,
    homepage: r.homepage ?? '',
    language: r.language ?? '',
    stars: r.stargazers_count,
    pushedAt: r.pushed_at,
    topics: r.topics ?? [],
    pinned,
    defaultBranch: r.default_branch ?? 'HEAD',
  };
}

/** Pinned repos first (in config order, case-insensitive), then recent others if enabled. */
export function selectRepos(all: ApiRepo[], sel: Selection): Repo[] {
  const lc = (s: string) => s.toLowerCase();
  const hidden = new Set(sel.hide.map(lc));
  const visible = all.filter((r) => !r.private && !hidden.has(lc(r.name)));
  const byName = new Map(visible.map((r) => [lc(r.name), r]));
  const pinned = sel.pinned.map((n) => byName.get(lc(n))).filter((r): r is ApiRepo => !!r);
  const pinnedSet = new Set(pinned.map((r) => lc(r.name)));
  const rest = sel.showUnpinned
    ? visible
        .filter((r) => !pinnedSet.has(lc(r.name)) && !r.fork && !r.archived)
        .sort((a, b) => b.pushed_at.localeCompare(a.pushed_at))
        .slice(0, sel.maxUnpinned)
    : [];
  return [...pinned.map((r) => mapRepo(r, true)), ...rest.map((r) => mapRepo(r, false))];
}

const isAbsolute = (u: string) => /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(u);

/**
 * Resolves a README-relative path against the repo. Images go to raw files, links to the GitHub file view,
 * except paths listed in `files`, which point at a copy hosted on this site (see src/config/github.ts).
 */
export function resolveRepoUrl(u: string, owner: string, repo: string, branch: string, kind: 'image' | 'link', files: Record<string, string> = {}): string {
  if (isAbsolute(u)) return u;
  const path = u.replace(/^\.\//, '').replace(/^\//, '');
  if (Object.hasOwn(files, path)) return files[path];
  return kind === 'image'
    ? `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${path}`
    : `https://github.com/${owner}/${repo}/blob/${branch}/${path}`;
}

/**
 * Makes a README safe to render on this site: strips scripts, iframes, styles and inline
 * event handlers, and rewrites relative image and link URLs to point at the repo.
 */
export function prepareReadme(md: string, owner: string, repo: string, branch: string, files: Record<string, string> = {}): string {
  const strip = (s: string) =>
    s
      .replace(/<(script|iframe|object|embed|style)\b[\s\S]*?<\/\1\s*>/gi, '')
      .replace(/<\/?(iframe|object|embed|script|style)\b[^>]*>/gi, '')
      .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/(href|src)\s*=\s*(["'])\s*javascript:[^"']*\2/gi, '$1="#"');
  // repeat until stable, so nested tricks like <scr<script></script>ipt> can't reassemble
  let out = md;
  for (let prev = ''; prev !== out; ) { prev = out; out = strip(out); }
  // Markdown images, then links (not preceded by "!")
  out = out.replace(/!\[([^\]]*)\]\(\s*([^)\s]+)([^)]*)\)/g, (_m, alt, url, rest) =>
    `![${alt}](${resolveRepoUrl(url, owner, repo, branch, 'image', files)}${rest})`);
  out = out.replace(/(^|[^!])\[([^\]]*)\]\(\s*([^)\s]+)([^)]*)\)/g, (_m, pre, text, url, rest) =>
    `${pre}[${text}](${resolveRepoUrl(url, owner, repo, branch, 'link', files)}${rest})`);
  // HTML <img src> and <a href>
  out = out.replace(/(<img\b[^>]*\bsrc\s*=\s*)(["'])([^"']+)\2/gi, (_m, pre, q, url) =>
    `${pre}${q}${resolveRepoUrl(url, owner, repo, branch, 'image', files)}${q}`);
  out = out.replace(/(<a\b[^>]*\bhref\s*=\s*)(["'])([^"']+)\2/gi, (_m, pre, q, url) =>
    `${pre}${q}${resolveRepoUrl(url, owner, repo, branch, 'link', files)}${q}`);
  return out;
}

/** First image in a (prepared) README, skipping badges, for the card preview. */
export function firstImage(md: string): string {
  const candidates = [
    ...[...md.matchAll(/!\[[^\]]*\]\(\s*([^)\s]+)/g)].map((m) => ({ i: m.index!, u: m[1] })),
    ...[...md.matchAll(/<img\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/gi)].map((m) => ({ i: m.index!, u: m[1] })),
  ].sort((a, b) => a.i - b.i);
  const badge = /shields\.io|badge|badgen\.net|travis-ci|circleci|codecov|\/actions\/workflows\//i;
  return candidates.find((c) => /^https:\/\//.test(c.u) && !badge.test(c.u))?.u ?? '';
}

/** "3 days ago" style, from an ISO date, relative to `now`. */
export function timeAgo(iso: string, now = Date.now()): string {
  const s = Math.max(0, (now - new Date(iso).getTime()) / 1000);
  const units: [number, string][] = [[31536000, 'year'], [2592000, 'month'], [604800, 'week'], [86400, 'day'], [3600, 'hour'], [60, 'minute']];
  for (const [secs, name] of units) {
    const n = Math.floor(s / secs);
    if (n >= 1) return `${n} ${name}${n > 1 ? 's' : ''} ago`;
  }
  return 'just now';
}

/**
 * README tables scroll sideways on narrow screens (prose.css), so each gets tabindex="0" to let
 * keyboard users focus and scroll it (WCAG 2.1.1, axe scrollable-region-focusable).
 */
export function focusableTables(html: string): string {
  return html.replace(/<table\b(?![^>]*\btabindex=)/gi, '<table tabindex="0"');
}
