import { defineCollection } from 'astro:content';
import { file } from 'astro/loaders';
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

export const collections = { experience, impact, skills };
