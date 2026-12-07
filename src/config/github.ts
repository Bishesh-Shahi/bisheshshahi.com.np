/**
 * Open-source section settings. Repos are fetched from the GitHub API at build time
 * (and the site rebuilds daily, see .github/workflows/deploy.yml).
 *
 * To show a repo: add its name to `pinned`. It gets a card on the home page and its own
 * page at /projects/oss/<name>, generated from its README. Order here = order on the page.
 */
export const github = {
  username: 'Bishesh-Shahi',
  /** e.g. ['claims-lakehouse-demo', 'phi-redactor'] */
  pinned: ['governed-lakehouse-mcp'] as string[],
  /** Repos never shown, even when showUnpinned is on */
  hide: [] as string[],
  /** Also list your other recent public repos (non-fork, not archived) under the pinned ones */
  showUnpinned: false,
  /** How many unpinned repos to list when showUnpinned is on */
  maxUnpinned: 6,
  /**
   * Optional extras for a pinned repo's page, keyed by repo name. Files live in public/oss/<name>/.
   * - video: a short tour shown above the README (plays only when pressed, starts muted)
   * - files: README-relative paths to serve from this site instead of linking to GitHub,
   *   e.g. an HTML demo that GitHub would only show as source
   */
  extras: {
    'governed-lakehouse-mcp': {
      video: {
        webm: '/oss/governed-lakehouse-mcp/tour.webm',
        mp4: '/oss/governed-lakehouse-mcp/tour.mp4',
        poster: '/oss/governed-lakehouse-mcp/poster.jpg',
        caption:
          'A 22-second tour. An agent asks for SSNs and gets ROLE_FORBIDDEN; a DROP TABLE slipped into a question runs the same safe query; patient names come back as initials and IDs as keyed tokens; every request lands in a hash-chained audit log. Synthetic data only.',
      },
      files: { 'docs/demo/index.html': '/oss/governed-lakehouse-mcp/demo.html' },
    },
  } as Record<string, RepoExtras>,
};

export interface RepoExtras {
  video?: { webm: string; mp4: string; poster: string; caption: string };
  files?: Record<string, string>;
}
