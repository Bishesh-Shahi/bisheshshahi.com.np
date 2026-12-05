import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { getCollection, type CollectionKey } from 'astro:content';

/**
 * Astro's file() loader returns entries sorted by id. For hand-ordered YAML lists
 * (experience, impact, skills) we want the order you wrote them in, so read it from the file.
 */
export async function getOrdered<C extends CollectionKey>(name: C, file: string) {
  const entries = await getCollection(name);
  const order: string[] = (parse(readFileSync(file, 'utf8')) as { id: string }[]).map((e) => e.id);
  return entries.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
}
