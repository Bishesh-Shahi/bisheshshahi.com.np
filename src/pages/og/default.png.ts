import { renderOg } from '../../lib/og';

/** Site-wide share image, used by every page without its own */
export async function GET() {
  const png = await renderOg({
    title: 'Lakehouse, streaming and AI-ready data platforms',
    kicker: 'Data engineer',
    footer: 'Healthcare, insurance and banking. Fort Worth, Texas.',
  });
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
}
