import { defineCollection } from 'astro:content';
import { file, glob } from 'astro/loaders';
import { githubLoader } from './loaders/github';
import { z } from 'astro/zod';

const month = z.string().regex(/^\d{4}-\d{2}$/, 'Use YYYY-MM');

const experience = defineCollection({
  loader: file('src/data/experience.yaml'),
  schema: z.object({
    kind: z.enum(['role', 'education']),
    company: z.string(),
    role: z.string(),
    location: z.string(),
    start: month,
    end: z.union([month, z.literal('present')]),
    summary: z.string(),
    stat: z.string(),
    bullets: z.array(z.object({ text: z.string(), tech: z.array(z.string()).default([]) })),
  }),
});

const impact = defineCollection({
  loader: file('src/data/impact.yaml'),
  schema: z.object({
    value: z.number(),
    prefix: z.string().default(''),
    suffix: z.string().default(''),
    label: z.string(),
    source: z.string(),
  }),
});

const skills = defineCollection({
  loader: file('src/data/skills.yaml'),
  schema: z.object({
    group: z.string(),
    items: z.array(z.string()),
    usedFor: z.string(),
  }),
});

const tier = z.enum(['source', 'bronze', 'silver', 'gold', 'sink']);

/** Case studies: one Markdown file each in src/content/projects/ */
const projects = defineCollection({
  loader: glob({ pattern: '*.md', base: 'src/content/projects' }),
  schema: z.object({
    title: z.string(),
    company: z.string(),
    period: z.string(),
    order: z.number(),
    summary: z.string(),
    metrics: z.array(z.object({ value: z.string(), label: z.string() })).max(4),
    stack: z.array(z.string()),
    flow: z.array(z.object({ label: z.string(), tier, nodes: z.array(z.string()) })).min(2),
    band: z.object({ label: z.string(), items: z.array(z.string()) }).optional(),
    draft: z.boolean().default(false),
  }),
});

/** Open-source repos, fetched from GitHub at build time (src/config/github.ts) */
const repos = defineCollection({
  loader: githubLoader(),
  schema: z.object({
    name: z.string(),
    description: z.string(),
    url: z.string().url(),
    homepage: z.string(),
    language: z.string(),
    stars: z.number(),
    pushedAt: z.string(),
    topics: z.array(z.string()),
    pinned: z.boolean(),
    defaultBranch: z.string(),
    image: z.string(),
    hasReadme: z.boolean(),
    fetchedAt: z.string(),
  }),
});

/**
 * Blog posts: one .mdx file each in src/content/blog/ (a folder per post is fine too, for images).
 * draft: true posts are only built by `npm run dev` and `npm run preview:drafts`, never in production.
 */
const blog = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: 'src/content/blog' }),
  schema: ({ image }) =>
    z.object({
      title: z.string().max(110),
      description: z.string().max(240),
      date: z.coerce.date(),
      updated: z.coerce.date().optional(),
      tags: z.array(z.string()).default([]),
      series: z.string().optional(),
      cover: image().optional(),
      coverAlt: z.string().optional(),
      draft: z.boolean().default(false),
      /** Set when the post first appeared elsewhere (Medium, LinkedIn): search engines credit that URL */
      canonicalUrl: z.string().url().optional(),
      /** Link-only entry: the post lives elsewhere (Medium). The list links straight to it and no page is built here */
      externalUrl: z.string().url().optional(),
    }),
});

export const collections = { experience, impact, skills, projects, repos, blog };
