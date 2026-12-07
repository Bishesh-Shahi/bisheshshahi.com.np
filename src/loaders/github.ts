import type { Loader } from 'astro/loaders';
import { github } from '../config/github';
import { selectRepos, prepareReadme, firstImage, focusableTables, type ApiRepo } from '../lib/github';

/**
 * Content loader for the open-source section. Runs at build time:
 * - nothing pinned and showUnpinned off → makes no network calls at all
 * - uses GITHUB_TOKEN from the environment when present (higher rate limit), never stored
 * - on any API error it logs a warning and builds without repos instead of failing the build
 * Pinned repos also get their README rendered for /projects/oss/<name>.
 */
export function githubLoader(): Loader {
  return {
    name: 'github-repos',
    async load({ store, logger, parseData, renderMarkdown, generateDigest }) {
      store.clear();
      if (!github.pinned.length && !github.showUnpinned) {
        logger.info('No pinned repos and showUnpinned is off: skipping the GitHub fetch.');
        return;
      }
      const token = process.env.GITHUB_TOKEN;
      const headers: Record<string, string> = {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'portfolio-site-build',
        'X-GitHub-Api-Version': '2022-11-28',
      };
      if (token) headers.Authorization = `Bearer ${token}`;
      const api = (path: string, extra: Record<string, string> = {}) =>
        fetch(`https://api.github.com${path}`, { headers: { ...headers, ...extra } });

      try {
        const res = await api(`/users/${github.username}/repos?per_page=100&type=owner&sort=pushed`);
        if (!res.ok) throw new Error(`GET repos: ${res.status} ${res.statusText}`);
        const repos = selectRepos((await res.json()) as ApiRepo[], github);
        const fetchedAt = new Date().toISOString();
        for (const repo of repos) {
          let readme = '';
          if (repo.pinned) {
            const r = await api(`/repos/${github.username}/${repo.name}/readme`, { Accept: 'application/vnd.github.raw' });
            const files = github.extras[repo.name]?.files ?? {};
            if (r.ok) readme = prepareReadme(await r.text(), github.username, repo.name, repo.defaultBranch, files);
            else logger.warn(`${repo.name}: no README (${r.status})`);
          }
          const data = await parseData({ id: repo.name, data: { ...repo, image: firstImage(readme) || (github.extras[repo.name]?.video?.poster ?? ''), hasReadme: !!readme, fetchedAt } });
          store.set({
            id: repo.name,
            data,
            body: readme,
            rendered: readme ? await renderMarkdown(readme).then((r) => ({ ...r, html: focusableTables(r.html) })) : undefined,
            digest: generateDigest({ ...data, readme }),
          });
        }
        logger.info(`Loaded ${repos.length} repo(s) from GitHub${token ? '' : ' (unauthenticated)'}.`);
      } catch (err) {
        logger.warn(`GitHub fetch failed, building without repos: ${(err as Error).message}`);
      }
    },
  };
}
