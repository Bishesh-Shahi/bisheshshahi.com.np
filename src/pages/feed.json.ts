import { getPosts, postUrl, isLocal } from '../lib/posts';
import { site } from '../config/site';

/** JSON Feed 1.1 (https://jsonfeed.org/version/1.1) */
export async function GET() {
  const posts = await getPosts();
  const abs = (path: string) => new URL(path, site.url).href;
  const feed = {
    version: 'https://jsonfeed.org/version/1.1',
    title: `${site.name}: Blog`,
    home_page_url: abs('/blog'),
    feed_url: abs('/feed.json'),
    description: 'Notes on building data platforms: lakehouses, streaming, data quality and AI-ready data.',
    language: 'en',
    authors: [{ name: site.name, url: site.url }],
    items: posts.map((p) => ({
      id: abs(postUrl(p)),
      url: abs(postUrl(p)),
      ...(p.data.canonicalUrl ? { external_url: p.data.canonicalUrl } : {}),
      title: p.data.title,
      summary: p.data.description,
      content_text: p.data.description,
      ...(isLocal(p) ? { image: abs(`/og/blog/${p.id}.png`) } : {}),
      date_published: p.data.date.toISOString(),
      ...(p.data.updated ? { date_modified: p.data.updated.toISOString() } : {}),
      tags: p.data.tags,
    })),
  };
  return new Response(JSON.stringify(feed, null, 2), { headers: { 'Content-Type': 'application/feed+json; charset=utf-8' } });
}
