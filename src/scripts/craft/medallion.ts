/**
 * Hold-to-promote demo: a tiny Bronze → Silver → Gold pipeline over synthetic claims.
 * Everything here is made up for illustration; payers are fictional.
 * Edit RAW_CLAIMS to change the demo data. The stage notes are built from what the
 * functions actually did, so they stay true if you change the rows.
 */

export interface RawClaim {
  claim_id: string;
  payer: string;
  service_date: string;
  paid: string | null;
}

export interface SilverClaim {
  claim_id: string;
  payer: string;
  service_date: string; // ISO yyyy-mm-dd
  paid: number | null;
  /** the date arrived in another format and was normalised */
  dateFixed: boolean;
  /** kept, but quarantined from Gold totals (missing amount) */
  flagged: boolean;
}

export interface GoldRow {
  payer: string;
  claims: number;
  paid: number;
  flagged: number;
}

export const RAW_CLAIMS: RawClaim[] = [
  { claim_id: 'C-1001', payer: 'Northwind', service_date: '2026-03-04', paid: '182.40' },
  { claim_id: 'C-1002', payer: 'Bluebird', service_date: '03/07/2026', paid: '96.00' },
  { claim_id: 'C-1003', payer: 'Northwind', service_date: '2026-03-09', paid: null },
  { claim_id: 'C-1001', payer: 'Northwind', service_date: '2026-03-04', paid: '182.40' },
  { claim_id: 'C-1004', payer: 'Summit', service_date: '2026-03-11', paid: '410.75' },
  { claim_id: 'C-1005', payer: 'Bluebird', service_date: '2026-03-12', paid: '58.20' },
];

/** Accepts ISO (yyyy-mm-dd) or US (mm/dd/yyyy); returns ISO, or null if neither. */
export function normaliseDate(s: string): string | null {
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const us = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s);
  return us ? `${us[3]}-${us[1]}-${us[2]}` : null;
}

export interface SilverResult {
  rows: SilverClaim[];
  /** claim ids dropped as exact duplicates */
  dropped: string[];
  datesFixed: number;
  flagged: number;
}

/** Dedupe on claim_id, cast types, normalise dates, flag (not drop) missing amounts. */
export function toSilver(raw: RawClaim[]): SilverResult {
  const seen = new Set<string>();
  const rows: SilverClaim[] = [];
  const dropped: string[] = [];
  for (const r of raw) {
    if (seen.has(r.claim_id)) { dropped.push(r.claim_id); continue; }
    seen.add(r.claim_id);
    const iso = normaliseDate(r.service_date);
    const paid = r.paid === null || r.paid.trim() === '' ? null : Number(r.paid);
    rows.push({
      claim_id: r.claim_id,
      payer: r.payer,
      service_date: iso ?? r.service_date,
      paid: paid !== null && Number.isFinite(paid) ? paid : null,
      dateFixed: iso !== null && iso !== r.service_date,
      flagged: paid === null || !Number.isFinite(paid) || iso === null,
    });
  }
  return {
    rows,
    dropped,
    datesFixed: rows.filter((r) => r.dateFixed).length,
    flagged: rows.filter((r) => r.flagged).length,
  };
}

/** Business-level view: paid totals per payer, flagged rows counted but not summed. */
export function toGold(silver: SilverClaim[]): GoldRow[] {
  const by = new Map<string, GoldRow>();
  for (const r of silver) {
    const g = by.get(r.payer) ?? { payer: r.payer, claims: 0, paid: 0, flagged: 0 };
    g.claims++;
    if (r.flagged) g.flagged++;
    else g.paid = Math.round((g.paid + (r.paid ?? 0)) * 100) / 100;
    by.set(r.payer, g);
  }
  return [...by.values()].sort((a, b) => b.paid - a.paid);
}

export const money = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });

export type Tier = 'bronze' | 'silver' | 'gold';
export const TIERS: Tier[] = ['bronze', 'silver', 'gold'];

/** One plain sentence per stage, describing what the step actually changed. */
export function stageNotes(raw: RawClaim[] = RAW_CLAIMS): Record<Tier, string> {
  const s = toSilver(raw);
  const g = toGold(s.rows);
  const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
  return {
    bronze: `${plural(raw.length, 'raw row')}, landed as-is: every value is a string, and nothing has been checked yet.`,
    silver: `Dropped ${plural(s.dropped.length, 'duplicate')}, cast amounts to numbers, fixed ${plural(s.datesFixed, 'date')} to ISO, and flagged ${plural(s.flagged, 'row')} with a missing amount instead of silently dropping ${s.flagged === 1 ? 'it' : 'them'}.`,
    gold: `Totals for ${plural(g.length, 'payer')}, ready for a dashboard. Flagged rows are counted but left out of the totals until someone fixes them.`,
  };
}
