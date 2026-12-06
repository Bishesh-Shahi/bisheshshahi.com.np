/**
 * Turn the PNGs from scripts/refinery/export.py into web formats in public/hero/.
 *   node scripts/refinery/encode.mjs <export dir>
 * Plates → WebP (alpha kept); stills → AVIF + WebP at 480 and 960 px wide; matcap atlases are copied as PNG
 * (palette-quantised) and refinery.json as is.
 */
import sharp from 'sharp';
import { copyFileSync, mkdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const src = process.argv[2];
if (!src) {
  console.error('usage: node scripts/refinery/encode.mjs <export dir>');
  process.exit(1);
}
const out = new URL('../../public/hero/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
mkdirSync(out, { recursive: true });

const written = [];
const done = (name) => written.push(`${name} ${(statSync(join(out, name)).size / 1024).toFixed(0)} KB`);

for (const theme of ['light', 'dark']) {
  for (const layer of ['back', 'fore']) {
    const name = `refinery-${theme}-${layer}.webp`;
    await sharp(join(src, `refinery-${theme}-${layer}.png`)).webp({ quality: 72, alphaQuality: 85, effort: 6 }).toFile(join(out, name));
    done(name);
  }
  for (const w of [480, 960]) {
    const base = sharp(join(src, `refinery-${theme}-still.png`)).resize({ width: w });
    await base.clone().avif({ quality: 55, effort: 6 }).toFile(join(out, `refinery-${theme}-still-${w}.avif`));
    await base.clone().webp({ quality: 78, alphaQuality: 90, effort: 6 }).toFile(join(out, `refinery-${theme}-still-${w}.webp`));
    done(`refinery-${theme}-still-${w}.avif`);
    done(`refinery-${theme}-still-${w}.webp`);
  }
  const atlas = `refinery-${theme}-matcaps.png`;
  await sharp(join(src, atlas)).png({ palette: true, quality: 90, effort: 10 }).toFile(join(out, atlas));
  done(atlas);
}
copyFileSync(join(src, 'refinery.json'), join(out, 'refinery.json'));
done('refinery.json');
console.log(written.join('\n'));
