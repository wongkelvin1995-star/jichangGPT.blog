import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const faq = z.array(z.object({ q: z.string(), a: z.string() })).default([]);
const idFromSlug = ({ entry, data }: { entry: string; data: Record<string, unknown> }) =>
  typeof data.slug === 'string' ? data.slug : entry.replace(/\.md$/, '');

const articles = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/articles', generateId: idFromSlug }),
  schema: z.object({
    title: z.string().max(40),
    description: z.string(),
    number: z.number().int().min(1),
    group: z.enum(['A', 'B', 'C', 'D']),
    publishedAt: z.string(),
    updatedAt: z.string(),
    author: z.string(),
    brand: z.string().optional(),
    keywords: z.array(z.string()).default([]),
    related: z.array(z.string()).default([]),
    summary: z.string(),
  }),
});

const platforms = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/ai-platforms', generateId: idFromSlug }),
  schema: z.object({
    slug: z.string().optional(),
    name: z.string(),
    vendor: z.string(),
    officialUrl: z.url(),
    order: z.number(),
    title: z.string(),
    description: z.string(),
    summary: z.string(),
    checkedAt: z.string(),
    keywords: z.array(z.string()).default([]),
    faq,
  }),
});

const guides = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/guides', generateId: idFromSlug }),
  schema: z.object({
    title: z.string(),
    h1: z.string(),
    description: z.string(),
    summary: z.string(),
    updatedAt: z.string(),
    order: z.number(),
    keywords: z.array(z.string()).default([]),
    faq,
  }),
});

export const collections = { articles, platforms, guides };
