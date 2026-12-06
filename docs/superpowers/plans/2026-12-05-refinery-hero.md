# Refinery Hero Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the portrait hero with the refinery: a Cycles backplate and foreplate with live, matcap-shaded blocks flowing between them.

**Architecture:** Blender (via MCP or `blender -b`) renders per-theme plates, stills and matcap atlases and writes the camera and belt geometry as JSON. A pure, seeded simulation moves blocks along the belt. A small Three.js renderer draws them with an orthographic camera that matches Blender's. `Hero.astro` stacks the layers and wires up the input, the caption and the fallbacks.

**Tech Stack:** Blender 5.3 (Cycles, OptiX), Python, Node 24 + sharp (already installed through Astro) for encoding, Three.js (already a dependency), Astro, node:test, Playwright + axe.

**Spec:** `docs/superpowers/specs/2026-12-05-refinery-hero-design.md`

## Global Constraints

- The hero media box stays 960 × 1056 (`aspect-ratio: 960 / 1056`); layout and CLS unchanged (CLS 0).
- Live-hero download ≤ 350 KB total (three.js chunk + plates + matcaps + JSON), lazy, after `load` + idle.
- Fallback rules unchanged: reduced motion, `saveData`, `deviceMemory ≤ 4`, `hardwareConcurrency ≤ 4`, no WebGL2, or an average frame time > 40 ms after warm-up → still. `?hero=force` skips the speed checks.
- Counters start at 0 at page load, count since then, and never reset. The still's caption shows labels only: `raw → deduped → gold`, plus `✓ dedupe ✓ schema ✓ PHI masked`.
- Tooltip rows are invented and labelled "Illustrative data".
- Accessibility:
  - Alt text: "A miniature data refinery: raw blocks pour in, pass a dedupe beam, a schema press and a PHI masking gate, and stack up as gold bars."
  - Pause labels: "Pause refinery animation" / "Play refinery animation".
  - Every target ≥ 44 px, with a visible focus ring.
- Motion:
  - Durations 150–600 ms using the existing easing tokens.
  - After 30 s without interaction, the belt eases to a stop and the loop stops.
  - The loop also stops off-screen and in hidden tabs.
- No text baked into images. No phone number or personal data in any asset. `private/` is never committed.
- Before each commit: `sh private/precommit-check.sh` prints "clean" (it greps the index for the phone number and private email, and checks nothing from `private/`, `.env`, `dist*` is staged; the patterns live only in that git-ignored file). Commit trailer: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Theme toggled while the scene is live.** The backplate, foreplate and matcap atlas swap together. No frame shows light blocks on a dark plate.
2. **Hero box resized across the 860 px breakpoint.** Blocks stay aligned with the plates. The camera frustum follows the box, and the box's aspect is fixed.
3. **Tab hidden for minutes, then shown.** `dt` is clamped, so there's no burst of spawns or jump in the counters.
4. **Space pressed while focus is elsewhere** (for example typing in ⌘K). The speed doesn't change. Space on the focused scene doesn't scroll the page.
5. **Hover or tap while the belt is resting.** The tooltip still works and the belt resumes. A touch tap never leaves a tooltip stuck on screen.

---

### Task 1: Blender assets and the export script

**Files:**
- Create: `scripts/refinery/export.py`, `scripts/refinery/encode.mjs`, `public/hero/refinery.json`, `public/hero/refinery-{light,dark}-back.webp`, `public/hero/refinery-{light,dark}-fore.webp`, `public/hero/refinery-{light,dark}-still-{480,960}.{avif,webp}`, `public/hero/refinery-{light,dark}-matcaps.png`
- Source: `private/refinery.blend` (start from the `Refinery` scene in `private/refinery-sketch.blend`, git-ignored)
- Test: `tests/unit/refinery-assets.test.mjs`

**Interfaces:**
- Produces `public/hero/refinery.json`, converted to Three.js Y-up (Blender `(x, y, z)` → `(x, z, -y)`):
  ```json
  {
    "camera": { "orthoScale": 14.8, "aspect": 0.90909, "position": [x,y,z], "quaternion": [x,y,z,w] },
    "belt": { "topY": 0.0, "lanes": [-0.6, 0, 0.6], "startX": -6.9, "endX": 5.9 },
    "stations": { "hopper": [x,y,z], "dedupeX": -3.15, "pressX": 0.35, "phiX": 3.75 },
    "block": 0.34,
    "looks": ["raw","rawDark","bronze","silver","gold","glass","frost"],
    "matcapCell": 128
  }
  ```
  `lanes` are the Three.js z values. `looks` sets the order of cells in the matcap atlas: a row of 7 cells, each `matcapCell` px square.

- [ ] **Step 1: Organise the scene into collections** in `private/refinery.blend`:
  - `Static`: plinth, track, rails, back posts, raw pile, gold stack, hopper back half.
  - `Fore`: gate beams, front posts (the +Y side in Blender, nearest the camera), PHI panel, press head and ram, hopper front half.
  - `Moving`: blocks on the lanes between the raw pile and the gold stack, plus the falling blocks; used for the still only.
  - `Matcap`: one sphere per look, hidden in other passes.

  To split the hopper, bisect it on the plane through its axis that faces the camera.
- [ ] **Step 2: Write `export.py`.** Run it as `blender -b private/refinery.blend -P scripts/refinery/export.py -- --out <dir>`; the same code also runs through the MCP. For each theme (world camera colour, floor colour and key energy as in the sketch's light and dark versions), it renders at 960 × 1056 with Cycles, 128 samples, denoised:
  - *back*: `Static` visible, `Fore` and `Moving` hidden;
  - *fore*: `Fore` visible, everything else set to holdout, transparent film;
  - *still*: everything visible;
  - *matcaps*: each sphere rendered alone through the scene camera with the scene lights, cropped to a 128 px cell, then the cells packed into one PNG in `looks` order.

  It also writes `refinery.json` from the camera, the lane and station objects, and the block size.
- [ ] **Step 3: Write `encode.mjs`.** It uses sharp to turn the PNGs into WebP (backplate and foreplate, quality ~80, alpha kept on the foreplate) and the stills into AVIF + WebP at 480 and 960 px wide.
- [ ] **Step 4: Write the failing asset test** `tests/unit/refinery-assets.test.mjs`:
  - `refinery.json` parses, `looks.length === 7`, `lanes.length === 3`, and the stations are ordered `hopper.x < dedupeX < pressX < phiX < belt.endX`;
  - every listed image exists;
  - each WebP plate is ≤ 90 KB and each matcap atlas ≤ 40 KB;
  - the sum of the plates for one theme plus the atlas plus the JSON is ≤ 200 KB, leaving room for three.js within 350 KB.
- [ ] **Step 5: Run it before the assets exist.** `npm run test:unit` → FAIL, files missing.
- [ ] **Step 6: Run the export and encode;** then run `npm run test:unit` → PASS.
- [ ] **Step 7: Check alignment by eye.** Composite back + fore in the browser (a scratch HTML page in the scratchpad) and compare it with the still. Gates, rails and hopper must line up exactly; only the moving blocks may differ.
- [ ] **Step 8: Commit** the scripts, `public/hero/refinery*` and the test.

### Task 2: Simulation (pure, seeded)

**Files:**
- Create: `src/scripts/hero/refinery-sim.ts`
- Test: `tests/unit/refinery-sim.test.mjs`

**Interfaces:**
- Consumes: the `refinery.json` shape (Task 1), passed in as `SimConfig`.
- Produces:
  ```ts
  export type Look = 'raw' | 'rawDark' | 'bronze' | 'silver' | 'gold' | 'glass' | 'frost';
  export interface SimBlock {
    id: number; x: number; y: number; z: number;          // Three.js world, centre of the block
    scale: [number, number, number]; rot: [number, number, number];
    look: Look; alpha: number;                            // alpha < 1 only while fading (glass/dedupe)
    dup: boolean; masked: boolean;
    phase: 'falling' | 'belt' | 'fading' | 'done';
  }
  export interface SimConfig {
    seed: number; block: number; beltTopY: number; lanes: number[];
    hopper: [number, number, number]; dedupeX: number; pressX: number; phiX: number; endX: number;
    baseSpeed?: number;   // world units/s, default 0.55
    maxSpeed?: number;    // multiplier, default 4
    spawnEvery?: number;  // ms at 1×, default 260
    dupRate?: number;     // default 0.18
    maskRate?: number;    // default 0.25
  }
  export interface Sim {
    readonly blocks: readonly SimBlock[];
    readonly counts: { raw: number; deduped: number; gold: number };
    readonly speed: number;                       // current multiplier, eased
    step(dtMs: number, holding: boolean): void;   // dt clamped to 100 ms inside
    prewarm(ms: number): void;                    // fills the belt, then zeroes the counters
    rowFor(id: number): string;                   // "claim C-10432 · payer Northwind · duplicate → dropped"
  }
  export function createSim(cfg: SimConfig): Sim;
  ```

- [ ] **Step 1: Write the failing tests** in `tests/unit/refinery-sim.test.mjs`, importing `../../src/scripts/hero/refinery-sim.ts`, with a config literal matching Task 1's JSON:
  - `same seed, same steps → identical block states and counts`;
  - `after prewarm(20000): counts are {raw:0, deduped:0, gold:0}, and blocks exist past pressX and past phiX`;
  - `over 60 s of 16 ms steps: gold ≤ deduped ≤ raw, and raw > 0`;
  - `no dup block is ever seen with x > dedupeX + block`;
  - `every block with x > pressX + block has equal scale components (±1e-6) and look silver|gold|frost`;
  - `every block with x > phiX + block has look gold or frost`;
  - `speed stays within [1, maxSpeed]; holding for 2 s reaches > 0.9·maxSpeed; releasing for 2 s returns < 1.1`;
  - `step(10 * 60_000) advances like step(100)` (the clamp);
  - `rowFor returns a string containing "dropped" for dup blocks and "masked" for masked ones`.
- [ ] **Step 2: Run them** with `npm run test:unit` → FAIL (module missing).
- [ ] **Step 3: Implement `createSim`.**
  - Use the `rng` mulberry32 approach, copied into this module because `points.ts` will be deleted.
  - Falling: from the hopper mouth, accelerate under g ≈ 9.8 world units/s² to `beltTopY + size/2`, tumbling.
  - Belt: x += baseSpeed · speed · dt.
  - Dedupe: between dedupeX ± block, dup blocks go to look glass, alpha → 0 and scale → 0 over 300 ms, then `done`.
  - Press: within pressX ± block, scale and rotation ease to cube and zero, and the look becomes silver.
  - PHI: look becomes frost if masked, gold otherwise.
  - End: at endX → `done`; gold++.
  - Counting: raw++ at spawn, deduped++ when a non-dup block passes dedupeX.
  - Speed: ease toward 1 or maxSpeed with a time constant of ~250 ms.
  - Remove `done` blocks.
- [ ] **Step 4: Run** `npm run test:unit` → PASS.
- [ ] **Step 5: Commit.**

### Task 3: Renderer

**Files:**
- Create: `src/scripts/hero/RefineryScene.ts`

**Interfaces:**
- Consumes: `createSim`, `Sim`, `SimBlock`, `Look` (Task 2); `refinery.json` and `refinery-{theme}-matcaps.png` (Task 1).
- Produces:
  ```ts
  export interface RefineryOptions {
    container: HTMLElement;                 // the .hero-media box; the canvas goes between the plates
    dark: boolean;
    onCounts?: (c: { raw: number; deduped: number; gold: number }) => void; // at most every 100 ms
    onHover?: (hit: { row: string; x: number; y: number } | null) => void;  // container-relative px
    onPerf?: (avgMs: number) => void;       // average frame interval over frames 6–25
  }
  export interface RefineryHandle {
    play(): void; pause(): void; readonly playing: boolean;
    setDark(dark: boolean): Promise<void>;  // resolves once the new atlas is loaded and in use
    setHolding(on: boolean): void;
    readonly speed: number;
    dispose(): void;
  }
  export function createRefinery(o: RefineryOptions): Promise<RefineryHandle>;
  ```

- [ ] **Step 1: Camera.** Use `OrthographicCamera` set from `camera.position`/`quaternion`. The frustum half-height is `orthoScale/2` divided by the JSON aspect, matching Blender's sensor fit "auto", where the ortho scale spans the larger dimension, here the height. Set `aspect` from the container.
- [ ] **Step 2: Blocks.** One `InstancedMesh` of a bevelled box built in code (`RoundedBoxGeometry` from three/addons, radius ≈ 0.035·size) with instance attributes `aLook` (float index) and `aAlpha`. In the `ShaderMaterial`, the fragment looks up the matcap atlas at `cell = aLook` using the view-space normal. Output is sRGB, with alpha = `aAlpha`, and glass and frost multiplied by about 0.55.
- [ ] **Step 3: Shadows.** A second `InstancedMesh` of quads on the belt top under each block, with a radial-gradient alpha texture made in code (~0.25 opacity, fading with height).
- [ ] **Step 4: Loop.**
  - Use the existing `HeroScene.ts` patterns: requestAnimationFrame, `IntersectionObserver`, `visibilitychange`, and the perf sample for frames 6–25.
  - Rest: 30 s after the last interaction, set the speed target to 0 and ease to a stop over ~600 ms, then stop the loop.
  - Any `setHolding`, hover, or the container coming back into view resumes it.
  - Call `sim.prewarm(20000)` before the first frame.
- [ ] **Step 5: Hover.** Raycast the instanced mesh on `pointermove`, at most once per frame, and call `onHover` with `sim.rowFor(id)` and the block's projected screen position. Call it with `null` on pointer leave or on a miss.
- [ ] **Step 6: Typecheck.** Run `npx astro check` → 0 errors. Behaviour is verified through Task 4's e2e tests and a browser check.
- [ ] **Step 7: Commit.**

### Task 4: Hero integration, tests, screenshots

**Files:**
- Modify: `src/components/home/Hero.astro`, `src/scripts/hero/caption.ts`, `tests/e2e/hero.spec.ts`, `scripts/screenshots.mjs`

**Interfaces:**
- Consumes: `createRefinery`, `RefineryHandle` (Task 3).
- Produces these DOM hooks for the tests:
  - `[data-hero-scene]`: the focusable box, `tabindex="0"`, `aria-label="Data refinery animation. Hold Space to speed up."`;
  - `data-speed` on it: the current multiplier, rounded to 1 decimal;
  - `[data-hero-tooltip]` (`role="tooltip"`, hidden when idle);
  - `[data-count="raw|deduped|gold"]`;
  - `[data-hero-pause]`.

- [ ] **Step 1: Rewrite the failing tests** in `tests/e2e/hero.spec.ts`. Keep the helpers:
  - `reduced motion: still image with the refinery alt text, no canvas, no pause button, caption shows labels without numbers`;
  - `low-power device (4 cores): still`;
  - `no WebGL2: falls back to the still`;
  - `capable device: live starts, counters start small and tick up with gold ≤ deduped ≤ raw, pause toggles with the refinery labels, zero console errors`;
  - `holding Space on the focused scene raises data-speed above 3; releasing returns it below 1.5; the page does not scroll`;
  - `Space pressed while the ⌘K input is focused leaves data-speed at 1`;
  - `hovering a moving block shows a tooltip with "Illustrative data"; leaving hides it`. To find a block, sample pointer positions along the belt's projected centreline until the tooltip appears, at most 40 tries;
  - `theme toggle while live swaps the plates: the back image src contains -dark-`.
- [ ] **Step 2: Run them.** `npx playwright test --project=chromium tests/e2e/hero.spec.ts` → FAIL.
- [ ] **Step 3: Update `Hero.astro`.**
  - Inside `.hero-media`, in this order:
    1. the still `<picture>` for each theme. The current theme's still gets `fetchpriority="high"`. The other theme's still gets `loading="lazy"` and is hidden by `html[data-theme]` CSS.
    2. the backplate `<img>` (`alt=""`, hidden until live);
    3. the canvas, mounted by the script;
    4. the foreplate `<img>` (`alt=""`, `aria-hidden`);
    5. the pause button and the tooltip.
  - Cross-fade: the still fades out over ~400 ms only once the backplate has decoded and the first frame has drawn. Fallback reverses it.
  - Caption: `raw <b data-count="raw"></b> → deduped … → gold …`. The numbers stay empty in the still; the labels and checks are always shown.
  - Input:
    - `pointerdown`/`pointerup`/`pointercancel` on the scene call `setHolding`;
    - `keydown`/`keyup` Space call it only when `event.target` is the scene, using `preventDefault` and ignoring repeats;
    - releasing on `blur` also clears holding.
  - `setDark` runs on `theme:change`, then the plate `src` swaps, after the new images have decoded.
- [ ] **Step 4: Trim `caption.ts`** to `formatCount` only.
- [ ] **Step 5: Run** the hero spec → PASS. Then run the full `npx playwright test --project=chromium` → PASS, with no axe regressions.
- [ ] **Step 6: Update `scripts/screenshots.mjs`.** Wait for `data-hero` to be `live` or absent and for the cross-fade to finish, replacing the old wait on the "stage done" state.
- [ ] **Step 7: Check by eye in the browser.**
  - At 1440 light and dark, with `?hero=force`, live blocks sit on the belt between the rails and pass under the beams.
  - Screenshot a live frame and compare it with the still: the plates must line up exactly.
- [ ] **Step 8: Commit.**

### Task 5: Remove the portrait, docs, full verification

**Files:**
- Delete:
  - `src/scripts/hero/HeroScene.ts`, `src/scripts/hero/points.ts`;
  - `public/hero/portrait.bin`, `public/hero/blocks.glb`, `public/hero/portrait-{480,960}.{avif,webp}`;
  - `src/data/hero-counts.json`;
  - `scripts/portrait/build_points.py`;
  - `tests/unit/hero-points.test.mjs`;
  - any `hero:counts` script in `package.json`.
- Modify: `src/styles/global.css` (the comment at line 121: "the refinery is the one orchestrated motion moment"), `README.md` ("The 3D hero" section and the file table, plus how to re-run the export), `PLAN.md` §7 (one line pointing to the new spec).

- [ ] **Step 1: Delete the files**, then check nothing still refers to them: `git grep -nE "portrait|HeroScene|points\.ts|hero-counts|blocks\.glb"` should return only the README history note, if any.
- [ ] **Step 2: Typecheck.** `npx astro check` → 0 errors.
- [ ] **Step 3: Unit tests.** `npm run test:unit` → PASS.
- [ ] **Step 4: Build and e2e.** `npm run build` → the phone guard passes; `npm run test:e2e` → all PASS, production and drafts.
- [ ] **Step 5: Screenshots and Lighthouse.** Run `MSYS_NO_PATHCONV=1 node scripts/screenshots.mjs refinery /` with `npm run preview` running → 8 images. Look at all of them. Then `MSYS_NO_PATHCONV=1 node scripts/lighthouse.mjs /` → ≥ 95 in every category, mobile and desktop.
- [ ] **Step 6: Check bundle size.** In the network panel, the hero's downloads after `load` total ≤ 350 KB transferred.
- [ ] **Step 7: Check reduced motion.** With `reducedMotion: 'reduce'`, the still shows, there's no canvas, and the caption shows labels only.
- [ ] **Step 8: Commit.** Do not push; pushing publishes the site, and Bishesh decides when.

### Task 6: Real photo in the Contact section (blocked until Bishesh sends the new photo)

**Files:**
- Source: the new photo, saved in `private/` (git-ignored). The original never leaves `private/`.
- Create: `public/me/bishesh-{320,640}.{avif,webp}` (cropped head and shoulders, 4:5).
- Modify: `src/components/home/Contact.astro`, `scripts/refinery/encode.mjs` (or a small `scripts/photo/encode.mjs`), `tests/e2e/home.spec.ts`.

- [ ] **Step 1: Write the failing e2e test** `contact shows a photo of Bishesh with alt text, sized without layout shift`. It asserts that `#contact img` has `alt` "Bishesh Shahi", `width` and `height` attributes, and `loading="lazy"`.
- [ ] **Step 2: Crop and encode** with sharp: a 4:5 crop centred on the face, metadata stripped (no EXIF or GPS), and each file ≤ 60 KB.
- [ ] **Step 3: Add the photo to `Contact.astro`.**
  - Use a `<picture>` beside the heading and email. On wide screens it sits in a two-column grid; on screens narrower than 860 px it stacks above the text.
  - Corner radius `var(--radius-2)`, no filters.
- [ ] **Step 4: Run** the e2e tests → PASS. Check that axe is clean and the screenshots at 4 widths × 2 themes look right.
- [ ] **Step 5: Commit.**
