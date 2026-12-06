# Refinery hero: design

Status: draft for Bishesh's approval · 2026-12-05

## Why

The current hero is a portrait of Bishesh assembled from ~9k gold blocks. He doesn't like it, and the critique agreed:
it reads as a floating, expressionless head; the mid-resolution mosaic sits in the uncanny valley; the
bronze → silver → gold story passes in a two-second blur inside rings that look like a loading spinner; and it shows
his face (already named in huge type beside it) instead of his work.

The replacement shows **what he does**: a miniature data refinery. Raw data pours in, each pipeline step visibly does
its job, and clean "gold" data stacks up at the end. It should feel like a beautifully lit desk model you can play
with (deckerj's craft), stay restrained and premium, and teach the medallion idea at a glance.

The look was approved from a Blender sketch: `private/refinery-sketch-light.png`, `private/refinery-sketch-dark.png`,
scene `Refinery` in `private/refinery-sketch.blend`.

## Goals

1. **Blender-quality look in the browser.** Glass, metal and gold as in the Cycles sketch, in both themes.
2. **Each step visibly does its job**, continuously, as blocks travel down the belt:
   - **Intake**: irregular, tarnished raw blocks tumble out of the glass hopper onto the belt.
   - **Dedupe beam**: blocks flagged as duplicates turn to glass and shrink away as they cross the beam; their twin carries on.
   - **Schema press**: irregular blocks are pressed into identical cubes (bronze → silver).
   - **PHI gate**: passing the frosted panel, most cubes turn gold; flagged ones turn frosted glass (masked).
   - **Gold**: cubes reach the end of the belt and join the gold stack.
3. **Interaction** (direct manipulation, feedback):
   - **Hold to speed up**: pressing and holding on the scene (pointer), or holding Space while the scene has focus, eases the belt to ~4× speed; letting go eases back. Spring-like easing, no jumps.
   - **Inspect a block**: hovering a moving block shows a small tooltip with a made-up row for it, e.g.
     `claim C-10432 · payer Northwind · duplicate → dropped`. Tooltips are labelled as illustrative data.
   - **Live counters** in the caption tick up as blocks pass stages: `raw N → deduped N → gold N`, plus
     `✓ dedupe ✓ schema ✓ PHI masked`. They **start at 0 and count blocks since the page was opened** (a small,
     obviously-a-toy number, never a throughput claim: "never invent metrics"). They don't reset on rest or theme
     change. The still's caption shows the stage labels without numbers: `raw → deduped → gold · ✓ dedupe ✓ schema
     ✓ PHI masked`; when the live scene starts, the numbers appear in place.
4. **Fallback = the same picture.** Reduced motion, Data Saver, low-power devices, no WebGL2, or a slow first frame get a
   full Cycles still of the same scene and framing (blocks frozen mid-flow), in the current theme. When the live
   version takes over, it **cross-fades** from the still (~400 ms), which hides the small shading differences between
   Cycles blocks and matcap blocks; falling back fades the still back in. (Builder's call, recorded: a full-quality
   still beats a pixel-identical but flatter one.)
5. **Budgets** (PLAN.md §12): live-hero download (three.js + images + data) ≤ 350 KB, lazy-loaded after the page is
   interactive; CLS 0; 60 fps on a mid-range laptop; Lighthouse ≥ 95 everywhere.

## Non-goals

- No camera movement, orbit or zoom. One fixed view.
- No physics engine. Motion is authored (deterministic paths and easing).
- No real data. Every row in a tooltip is invented and says so.
- No change to the hero's text column, CTAs, or the page below it.

## Anti-goals (failure even if it "works")

- Looking like a toy or candy conveyor (rounded blobs, saturated colours, bouncing).
- Text baked into images. Labels and counts are HTML, so they theme, translate and read aloud.
- Motion that never rests: an endlessly busy hero drains batteries and distracts from the name and pitch.
- The live version looking visibly worse than the still.

## Constraints

- Static site, Astro, vanilla Three.js (as today). No new runtime dependencies.
- WCAG 2.2 AA: a visible pause control for the motion (2.2.2); reduced motion gets the still; everything that conveys
  meaning has a text equivalent; targets ≥ 44 px.
- Privacy: the portrait photo stays in `private/`. Nothing personal is in the refinery assets.
- The hero media box keeps its current size and aspect (960 × 1056), so the layout and the impact strip don't move.

## Approaches considered

| | How | Trade-off |
| --- | --- | --- |
| A. Video loop | Render the animation in Blender, play a looping video; hold = faster playback | Best fidelity, but not interactive (no inspect), 1–3 MB per theme |
| B. Full real-time | Export the model as glTF, draw everything live | Fully interactive, but glass/gold look clearly flatter than the sketch |
| **C. Hybrid (chosen)** | Static parts are a Cycles image; only moving blocks are live, drawn over it with a matching orthographic camera | Sketch fidelity, interactive, light (~300–500 KB). Fixed camera; careful asset pipeline |

Bishesh picked **C**.

## Design

### Layers

Three stacked layers inside `.hero-media`, all the same size, with an orthographic camera so they line up exactly.
The approved sketch already uses an orthographic camera (`RefCam`, ortho scale 14.8, aimed at `CamTarget`), so the
framing carries over unchanged:

1. **Backplate** (image): everything static: plinth, belt, rails, back posts, the raw pile, the gold stack, and the
   hopper's back half. Rendered in Cycles, per theme.
2. **Live blocks** (WebGL canvas, transparent background): the moving blocks.
3. **Foreplate** (image with alpha): the parts that sit in front of moving blocks: gate beams, front posts, the PHI
   panel, the press head and ram, and the hopper's front glass. Rendered in Cycles with everything else held out.

The fallback still is a fourth render: backplate + blocks frozen mid-flow + foreplate, as one image.

### Lighting match

Moving blocks are shaded with **matcaps baked in Blender**: for each block look (raw, raw-dark, bronze, silver,
gold, glass, frost) and theme, render a sphere of that material from the scene camera's direction under the scene
lights. Because the camera is orthographic and fixed, a matcap gives exactly the scene's lighting for every normal.
One small atlas per theme (~20–40 KB). Glass and frost use the matcap plus alpha.

Contact shadows under moving blocks: a soft blob shadow quad drawn under each block (cheap, believable on the belt).

### Data exported from Blender

A JSON file (`public/hero/refinery.json`, a few KB) with:
- camera: orthographic scale, position, rotation, aspect (converted from Blender's Z-up to Three's Y-up);
- belt: lane centres, belt top height, and the x position of each station (hopper, dedupe, press, PHI, gold end);
- block size and the bevelled block mesh (or its dimensions, if the mesh is rebuilt in code).

### Simulation

A pure, deterministic module (seeded PRNG) that advances blocks along the belt and owns the rules, so it can be
unit-tested without WebGL:
- Spawn at the hopper on a schedule; tumble down to the belt; join a lane.
- Belt moves at a base speed; the hold-to-speed multiplier eases between 1× and ~4×.
- A share of blocks are flagged duplicate (≈ 15–20%, matching the caption ratio); at the dedupe x they fade to glass
  and shrink out over ~300 ms and stop counting.
- At the press x, scale and rotation ease to a perfect cube and the look changes bronze → silver.
- At the PHI x, the look changes to gold, or frost for flagged blocks (≈ 1 in 4).
- At the gold end, blocks are removed (they "join" the static stack) and the gold counter increments.
- Counters: `raw` (spawned), `deduped` (survived dedupe), `gold` (reached the end). Invariant:
  gold ≤ deduped ≤ raw, and duplicates never reach gold.

Roughly 60–120 blocks are alive at once, so per-frame CPU updates of one `InstancedMesh` are fine.

### Motion and rest

- On first view the belt starts moving; blocks are already distributed along it (it doesn't start empty).
- After ~30 s with no interaction the belt eases to a stop, blocks freeze in place, and the render loop stops (battery).
  Hovering, pressing, or scrolling the hero back into view resumes it.
- The loop also stops off-screen or in a hidden tab (as today).
- Pause button (existing, top right of the scene) stops and resumes the flow; its label becomes
  "Pause refinery animation" / "Play refinery animation".

### Accessibility

- `<img>` alt for the still and the backplate: "A miniature data refinery: raw blocks pour in, pass a dedupe beam, a
  schema press and a PHI masking gate, and stack up as gold bars."
- The canvas is `aria-hidden`; the caption carries the meaning in text.
- Keyboard: the scene container is focusable (`tabindex="0"`, visible focus ring) with an accessible name explaining
  "Hold Space to speed up". Block tooltips are a pointer-only enhancement; the caption's text equivalent covers what
  they show (documented decision: the rows are illustrative, not content).
- Reduced motion: the still only, no canvas, no pause button (as today).

### Theme

Load the current theme's backplate, foreplate and matcap atlas. On theme change, load the other set and cross-fade
(≤ 300 ms, no flash). The still uses the same per-theme switch.

### Files

- New: `src/scripts/hero/RefineryScene.ts` (renderer, layers, input), `src/scripts/hero/refinery-sim.ts` (pure
  simulation), `public/hero/refinery.json`, per-theme images under `public/hero/` (backplate, foreplate, still at
  480 and 960 in AVIF + WebP, matcap atlas), `private/refinery.blend` (the source scene, git-ignored), and a
  Blender script that renders and exports all assets in one go (`scripts/refinery/export.py`, run through the
  Blender MCP or `blender -b`).
- Changed: `src/components/home/Hero.astro` (layers, alt text, caption labels), `src/scripts/hero/caption.ts`,
  `tests/e2e/hero.spec.ts`, `scripts/screenshots.mjs` (wait condition), README "The 3D hero".
- Removed: `HeroScene.ts`, `points.ts`, `portrait.bin`, `blocks.glb`, the portrait stills, `hero-counts.json`,
  `scripts/portrait/build_points.py`, `tests/unit/hero-points.test.mjs`, and the portrait-specific CSS in
  `global.css`. `private/portrait-source.jpg` stays where it is.

### Tests

- Unit (sim): deterministic for a seed; invariants above; duplicates never reach gold; every gold-zone block is a cube
  with look gold or frost; speed multiplier eases and is bounded.
- E2E: reduced motion → still, no canvas, caption shows labels without numbers; low-power → still; no WebGL2 → still;
  capable (`?hero=force`) → live, counters start small and tick up over time with gold ≤ deduped ≤ raw, pause toggles with the new labels, holding Space on the focused scene raises the speed
  (exposed via a `data-speed` attribute for testing), hovering a block shows a tooltip, zero console errors.
- Visual: screenshots at 1440/1024/768/390 × light/dark; Lighthouse ≥ 95 on `/`.

## Decided by Bishesh

- Direction: the refinery (over the river or a fixed portrait).
- Approach: C, hybrid.
- Look: as in the approved sketch.

## Builder's calls (from the review)

- Counters count since page load from 0; the still shows labels only (keeps "never invent metrics").
- Still = full Cycles render; live cross-fades over it rather than matching it pixel for pixel.
- Camera: the sketch's orthographic camera, unchanged.

## Left to the builder

- Exact counts, speeds, spawn rate, colours and easing curves within the look of the sketch.
- Whether the block mesh ships in `refinery.json` or is rebuilt in code.
- Image formats and sizes, within the budget.
- How the still for the inactive theme is kept from loading until needed.
