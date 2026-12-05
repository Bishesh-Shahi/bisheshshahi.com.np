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
  pinned: [] as string[],
  /** Repos never shown, even when showUnpinned is on */
  hide: [] as string[],
  /** Also list your other recent public repos (non-fork, not archived) under the pinned ones */
  showUnpinned: false,
  /** How many unpinned repos to list when showUnpinned is on */
  maxUnpinned: 6,
};
