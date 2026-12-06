/**
 * Open Graph images (1200×630 PNG), generated at build time with satori + resvg.
 * Same graphite look as the site: name, title, a short line, and the bronze → silver → gold rule.
 */
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const font = (w: number) => readFileSync(require.resolve(`@fontsource/mona-sans/files/mona-sans-latin-${w}-normal.woff`));
let fonts: { name: string; data: Buffer; weight: 400 | 600 | 700; style: 'normal' }[] | undefined;
const getFonts = () =>
  (fonts ??= [
    { name: 'Mona Sans', data: font(400), weight: 400, style: 'normal' },
    { name: 'Mona Sans', data: font(600), weight: 600, style: 'normal' },
    { name: 'Mona Sans', data: font(700), weight: 700, style: 'normal' },
  ]);

type Node = { type: string; props: Record<string, unknown> };
const el = (type: string, style: Record<string, unknown>, children?: unknown): Node => ({ type, props: { style, children } });

export interface OgInput {
  title: string;
  kicker: string; // e.g. "Blog" or "Data engineer"
  footer: string; // e.g. "5 Dec 2026  ·  6 min read"
}

export async function renderOg({ title, kicker, footer }: OgInput): Promise<Buffer> {
  const size = title.length > 70 ? 58 : title.length > 40 ? 68 : 80;
  // satori sizes boxes without their padding: 1040×502 + padding = 1200×630
  const tree = el(
    'div',
    { width: 1040, height: 502, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '64px 80px', background: '#F1F2F3', color: '#111315', fontFamily: 'Mona Sans' },
    [
      el('div', { display: 'flex', alignItems: 'center', gap: 20, fontSize: 30, fontWeight: 600 }, [
        el('div', { display: 'flex', alignItems: 'center', justifyContent: 'center', width: 56, height: 56, borderRadius: 8, background: '#111315', color: '#FFFFFF', fontSize: 26, fontWeight: 700 }, 'BS'),
        el('div', { display: 'flex' }, 'Bishesh Shahi'),
        el('div', { display: 'flex', color: '#555B62', fontWeight: 400 }, kicker),
      ]),
      el('div', { display: 'flex', fontSize: size, fontWeight: 700, lineHeight: 1.05, letterSpacing: '-0.03em', maxWidth: 1000 }, title),
      el('div', { display: 'flex', flexDirection: 'column', gap: 22 }, [
        el('div', { display: 'flex', height: 8, width: 1040 }, [
          el('div', { display: 'flex', flexGrow: 1, height: 8, background: '#8C5523' }),
          el('div', { display: 'flex', flexGrow: 1, height: 8, background: '#5E6670' }),
          el('div', { display: 'flex', flexGrow: 1, height: 8, background: '#7A5A06' }),
        ]),
        el('div', { display: 'flex', fontSize: 28, color: '#555B62' }, footer),
      ]),
    ],
  );
  const svg = await satori(tree as never, { width: 1200, height: 630, fonts: getFonts() });
  return new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
}
