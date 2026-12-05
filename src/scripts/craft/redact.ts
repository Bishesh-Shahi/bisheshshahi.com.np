/**
 * Redact-before-embed demo: detect PHI in a synthetic clinical note, mask it, chunk it,
 * and turn the chunks into (fake) vectors. The patient, family and numbers are invented.
 *
 * A real pipeline finds names with an NER model (Presidio, a clinical NER, …). Here names
 * come from a fixed list so the demo stays tiny and predictable; dates and MRNs use patterns.
 */

export type PhiType = 'NAME' | 'DOB' | 'MRN' | 'DATE';

export interface Span {
  start: number;
  end: number;
  type: PhiType;
  text: string;
}

export const NOTE =
  'Patient Maria Delgado (DOB 1984-07-19, MRN 00482913) was seen on 2026-03-02 for follow-up of type 2 diabetes. ' +
  'A1c is down to 7.1% from 8.4% in December. She reports better sleep since starting metformin 500 mg twice daily. ' +
  'Her daughter Ana Delgado will drive her to the next visit. ' +
  'Plan: continue metformin, recheck A1c in three months, and refer to nutrition.';

export const KNOWN_NAMES = ['Maria Delgado', 'Ana Delgado'];

/** Finds PHI spans, sorted and non-overlapping. */
export function detectPhi(text: string, names: string[] = KNOWN_NAMES): Span[] {
  const spans: Span[] = [];
  const add = (start: number, end: number, type: PhiType) => {
    if (spans.some((s) => start < s.end && end > s.start)) return; // first rule wins
    spans.push({ start, end, type, text: text.slice(start, end) });
  };
  for (const m of text.matchAll(/\bDOB\s+(\d{4}-\d{2}-\d{2})/g)) {
    const start = m.index! + m[0].length - m[1].length;
    add(start, start + m[1].length, 'DOB');
  }
  for (const m of text.matchAll(/\bMRN\s+(\d{6,10})\b/g)) {
    const start = m.index! + m[0].length - m[1].length;
    add(start, start + m[1].length, 'MRN');
  }
  for (const m of text.matchAll(/\b\d{4}-\d{2}-\d{2}\b/g)) add(m.index!, m.index! + m[0].length, 'DATE');
  for (const name of names) {
    let i = text.indexOf(name);
    while (i !== -1) { add(i, i + name.length, 'NAME'); i = text.indexOf(name, i + name.length); }
  }
  return spans.sort((a, b) => a.start - b.start);
}

/** Replaces each span with its type token, e.g. [NAME]. */
export function mask(text: string, spans: Span[]): string {
  let out = '';
  let at = 0;
  for (const s of spans) { out += text.slice(at, s.start) + `[${s.type}]`; at = s.end; }
  return out + text.slice(at);
}

/** Splits on sentence ends and packs sentences into chunks of at most `max` characters. */
export function chunk(text: string, max = 140): string[] {
  // split only after . ! ? followed by whitespace, so decimals like 7.1% stay intact and no text is skipped
  const sentences = text.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);
  const chunks: string[] = [];
  let cur = '';
  for (const s of sentences) {
    if (cur && cur.length + 1 + s.length > max) { chunks.push(cur); cur = s; }
    else cur = cur ? `${cur} ${s}` : s;
  }
  if (cur) chunks.push(cur);
  return chunks;
}

/** Not a real embedding: a stable hash-based vector in [-1, 1], so the bars look the same every visit. */
export function fakeEmbed(text: string, dims = 12): number[] {
  let h = 2166136261;
  const out: number[] = [];
  for (let d = 0; d < dims; d++) {
    for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i) + d; h = Math.imul(h, 16777619); }
    out.push(Math.round((((h >>> 0) % 2001) / 1000 - 1) * 100) / 100);
  }
  return out;
}

export type RedactStage = 'raw' | 'detect' | 'mask' | 'embed';
export const REDACT_STAGES: RedactStage[] = ['raw', 'detect', 'mask', 'embed'];

export const STAGE_LABEL: Record<RedactStage, string> = {
  raw: 'Raw note',
  detect: 'Detect PHI',
  mask: 'Mask',
  embed: 'Chunk & embed',
};

export function stageWhy(text = NOTE): Record<RedactStage, string> {
  const spans = detectPhi(text);
  const chunks = chunk(mask(text, spans));
  const kinds = [...new Set(spans.map((s) => s.type))].join(', ');
  return {
    raw: 'A clinical note as it arrives. Useful for retrieval, and full of protected health information.',
    detect: `Found ${spans.length} PHI spans (${kinds}). Dates and record numbers come from patterns; names, in a real pipeline, from an NER model.`,
    mask: 'Each span is replaced with its type. The clinical meaning survives; the person doesn’t.',
    embed: `${chunks.length} masked chunks become vectors. What isn’t in the index can’t leak in a retrieval answer.`,
  };
}
