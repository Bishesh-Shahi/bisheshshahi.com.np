import { getCollection, type CollectionEntry } from 'astro:content';
import { entryUrl, sortNewestFirst } from './blog-utils';

export type Post = CollectionEntry<'blog'>;

/** Drafts show in `npm run dev` and in `npm run preview:drafts` (SHOW_DRAFTS=1), never in a normal build. */
export const showDrafts = import.meta.env.DEV || process.env.SHOW_DRAFTS === '1';

export async function getPosts(): Promise<Post[]> {
  const all = await getCollection('blog', (p) => showDrafts || !p.data.draft);
  return sortNewestFirst(all);
}

export const postUrl = entryUrl;

/** Posts with a page on this site (link-only entries such as Medium posts have none). */
export const isLocal = (p: Post) => !p.data.externalUrl;
