import type { APIContext } from 'astro';
import { renderOg } from '../../../lib/og';
import { getPosts, isLocal, type Post } from '../../../lib/posts';
import { formatPostDate, readingMinutes } from '../../../lib/blog-utils';

export async function getStaticPaths() {
  return (await getPosts()).filter(isLocal).map((post) => ({ params: { slug: post.id }, props: { post } }));
}

export async function GET({ props }: APIContext<{ post: Post }>) {
  const { post } = props;
  const png = await renderOg({
    title: post.data.title,
    kicker: 'Blog',
    footer: `${formatPostDate(post.data.date)}, ${readingMinutes(post.body)} min read`,
  });
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
}
