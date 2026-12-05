const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2025-01" → "Jan 2025"; "present" → "Present" */
export function formatMonth(ym: string): string {
  if (ym === 'present') return 'Present';
  const [y, m] = ym.split('-').map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

export function formatRange(start: string, end: string): string {
  return start === end ? formatMonth(start) : `${formatMonth(start)} – ${formatMonth(end)}`;
}

/** Stable, real-looking 7-char hex "commit hash" derived from an id (FNV-1a). */
export function commitHash(id: string): string {
  let h = 0x811c9dc5;
  for (const ch of id) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0').slice(0, 7);
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Escapes text, then turns **bold** into <strong>. Safe for set:html. */
export function inlineBold(text: string): string {
  return escapeHtml(text).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
}

/** Strip **bold** markers for plain-text contexts (meta tags, JSON-LD). */
export function plain(text: string): string {
  return text.replace(/\*\*(.+?)\*\*/g, '$1');
}
