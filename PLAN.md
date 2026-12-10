# bisheshshahi.com.np — Redesign Plan

Status: **draft, waiting for your OK.** Nothing gets built until you approve this.

---

## 1. Intent

A personal site for a data engineer with 6 years in healthcare, insurance and banking. It should do three jobs:

1. **Hiring managers / recruiters** get proof in 30 seconds: what you've built, at what scale, with numbers that come straight from your resume.
2. **Engineers** get substance: case studies with architecture, interactive demos that teach, and a blog worth subscribing to.
3. **You** get a site that's cheap to keep alive: content in plain files, posts in MDX, Medium posts flowing in automatically, a daily rebuild.

The feel combines rmoff's clarity and substance with deckerj's craft and delight. It should be restrained and premium. It must not look like a template or "AI-made".

### Goals
- Content first. Every claim and number traces back to the resume (source of truth: `private/Bishesh_Shahi_Resume.pdf`).
- One signature moment: **your portrait assembling itself out of data blocks**, flowing Bronze → Silver → Gold.
- A blog that's a first-class citizen (rmoff-style archive, feeds, search, OG images).
- You can edit everything without touching components.
- Lighthouse ≥ 95 on all four categories, WCAG 2.2 AA, and zero console errors.

### Non-goals
- No CMS or server; static output only (GitHub Pages).
- No analytics or tracking scripts.
- No smooth-scroll hijacking (Lenis). See §6.
- No invented metrics, papers, posts or projects.

### Anti-goals (a failure even if it "works")
- Gradient blobs, glassmorphism everywhere, emoji-as-icons, "passionate about data" copy, logo walls.
- The 3D hero hurting load time or making a laptop fan spin.
- Anything decorative that moves without a reason, or can't be turned off.
- **Publishing your phone number.** The resume PDF contains it, so it is never committed (see §11).

---

## 2. Decisions so far

| Topic | Decision | Whose call |
|---|---|---|
| Prototype | Lost. Rebuild its ideas (pipeline hero, git-log experience, hold-to-promote, ⌘K) from scratch | You |
| Folder | The project folder on this PC | You |
| Hero | Your portrait assembled from data particles; Blender for assets + static fallback | You (concept), me (execution) |
| Photo | Kept in `private/` (git-ignored). Cropped at the neck. Only derived point data is published | Me |
| Publications | Your pasted list → `src/data/publications.json` | You |
| GitHub repos | Section + config built, **nothing pinned yet**. Shows an "in progress" note | You |
| Email | `bisheshshahi921@gmail.com`, with a copy button | You |
| Tone | rmoff-plain; wit only in micro-copy (demo labels, empty states, 404) | You delegated → me |
| Medium | **Hybrid**: auto-listed as links, plus a pull request per post for optional full import | You |

---

## 3. Approaches considered

### 3a. Framework
| Option | Trade-off | Verdict |
|---|---|---|
| **Astro + TS + React islands** | Ships zero JS by default; Content Collections fit the blog; islands only where needed | **Picked** |
| Next.js static export | Heavier runtime for a mostly-static site; no Content Collections; View Transitions need extra work | Rejected: no strong reason |
| Plain HTML/Vite (like the old site) | Fastest to start; no typed content, no MDX, no build-time fetching | Rejected: hard to maintain |

### 3b. 3D hero
| Option | Trade-off | Verdict |
|---|---|---|
| Realistic 3D head sculpted in Blender | Uncanny "almost you" via code-only modelling; big file | Rejected |
| Dithered/ASCII portrait (deckerj-style) | Cheap, but it's deckerj's signature, not yours, and has nothing to do with data | Rejected |
| **Portrait made of data blocks** (Three.js instanced mesh, Blender block + gates + static render) | Unique, on-message, small (~60 KB points + ~150 KB three.js core), degrades to a static image | **Picked** |

React Three Fiber vs vanilla Three.js: **vanilla**. The hero is one self-contained scene. R3F would add React reconciliation cost to the most performance-sensitive element, for no benefit.

### 3c. Medium sync
| Option | Trade-off | Verdict |
|---|---|---|
| Links only | Zero effort; post text not searchable on your site | |
| Full auto-copy | Searchable, but messy auto-conversion committed without review | |
| **Hybrid** | Links appear automatically; a reviewable PR imports the ones you want | **Picked by you** |

### 3d. Scroll animation
GSAP ScrollTrigger (~70 KB) vs **CSS scroll-driven animations** (`animation-timeline: view()`, 0 KB) with a tiny IntersectionObserver fallback for Firefox. **Picked: CSS.** Same effect, no library, and it pauses automatically off-screen.

---

## 4. Design direction: "Graphite & metals" (revised 2026-12-05)

> Replaces the original "Ledger" direction (warm cream paper, clay accent, all-caps mono labels), which you
> rightly said read as AI-made. Checked against the common tells of generated pages, Ledger had five of them.

**Idea.** The UI is graphite on cool paper with **no brand accent colour at all**. The only colour on the site
is the three medallion metals, and they appear only where data moves: the portrait, the demos, the diagrams.
The colour means something (data quality tier), so it never decorates.

**The one bold thing** is the portrait. Everything around it stays quiet. The type does the rest: Mona Sans has
a width axis, so the name is set wide and heavy, and figures are set condensed, like a dense table column.

### 4.1 Typography
Self-hosted via Fontsource (OFL), latin subset, `font-display: swap`, metric-matched fallback.

| Role | Font | Setting |
|---|---|---|
| Everything (UI, headings, body) | **Mona Sans** variable (GitHub, by Degarism) | weight 200–900, width 75–125% |
| Blog post body only | **Newsreader** variable | optical sizes; serif for long reading |
| Code, commit hashes | **JetBrains Mono** | only where the content is literally code |

| Token | Size / setting | Use |
|---|---|---|
| `--step--1` | 14px, 450 | meta, dates (sentence case, never all caps) |
| `--step-0` | 17px / 1.6, 400 | body |
| `--step-1` | 21px, 400 | lead |
| `--step-2` | 26px, 620, width 108 | h3 |
| `--step-3` | 34px, 650, width 112, −0.02em | h2 |
| `--step-4` | clamp(36–56px), 700, width 115 | page titles |
| display | clamp(48–104px), 780, width 120, −0.04em, line-height 0.92 | your name |
| figures | width 78, 560, tabular | impact numbers, metrics |

### 4.2 Colour tokens (contrast measured, WCAG AA)

| Token | Light | Dark | On bg / surface (L) | On bg / surface (D) |
|---|---|---|---|---|
| `--bg` (cool paper) | `#F1F2F3` | `#131416` | — | — |
| `--surface` (raised sheet) | `#FFFFFF` | `#1C1E21` | — | — |
| `--text` / `--ink` (links, focus, primary button) | `#111315` | `#ECEDEE` | 16.6 / 18.6 | 15.7 / 14.3 |
| `--muted` | `#555B62` | `#A2A7AD` | 6.1 / 6.9 | 7.6 / 6.9 |
| `--bronze` | `#8C5523` | `#D9925A` | 5.5 / 6.1 | 7.2 / 6.5 |
| `--silver` | `#5E6670` | `#B4BCC6` | 5.2 / 5.8 | 9.6 / 8.7 |
| `--gold` | `#7A5A06` | `#E5C25A` | 5.7 / 6.4 | 10.7 / 9.7 |
| `--line` (decorative hairlines only) | `#C9CDD2` | `#3A3E43` | — | — |

Links are ink with an underline (no colour needed to find them). The focus ring is ink, 2px + 2px offset.

### 4.3 Structure rules (what makes it not a template)
- **No eyebrow labels** above headings, no all-caps labels anywhere, no `A · B · C` meta strings, no `→` glued
  onto link text. A heading plus one plain sentence says what a section is.
- **Cards only for things you open** (case studies, repos). Demos sit on a white sheet; lists stay lists.
- Radius: 4px controls, 8px sheets. No pills except toggle buttons. Shadows only on overlays (⌘K).
- **Left-aligned** everything, on one grid; generous left column, dense where content is dense (git log, toolbox).
- **Motion:** the portrait is the one orchestrated moment. No scroll-reveal on sections. Motion otherwise only
  answers something you did (hold, expand, toggle).

## 5. Design principles → concrete choices

| Principle | Where it shows up |
|---|---|
| **Clarity** (HIG) | One idea per section; sentence-case headings that say what's there; numbers with units and context ("~5M records/day", not "5M+") |
| **Deference** | Neutral ink UI; tier colours reserved for data; the 3D sits behind the text column, never on top of it |
| **Depth** | Three elevation layers; ⌘K and zoom animate in from their trigger so you can see where they came from |
| **Consistency** | One token file; one easing set; every interactive element shares hover/press/focus states |
| **Direct manipulation** | Hold-to-promote; drag the PHI redaction slider; your portrait reacts to the pointer |
| **Feedback** | Press scale 0.97 on every button; "Copied ✓" with `aria-live`; demo state changes announced |
| **User control** | Theme toggle; every demo has a "Reset" and a click-to-step alternative to holding; a "pause motion" toggle on the hero |
| Nielsen #1 visibility of status | ⌘K shows "Searching…/No results"; GitHub shows "updated 3h ago" |
| Nielsen #3 control & freedom | Esc closes every overlay; demos reset |
| Nielsen #6 recognition over recall | ⌘K lists sections and actions before you type; the nav is always visible |
| Nielsen #8 minimalist design | Short nav, no logo wall, progressive disclosure in experience and case studies |
| **Fitts's law** | Every target ≥ 44×44px (chips get padding hit-areas); CTAs large and near the content they act on |
| **Hick's law** | Nav = 5 items: Work · Projects · Writing · Research · Contact (plus ⌘K and theme) |
| **Progressive disclosure** | Git-log commits expand; case-study cards → detail pages; the TOC collapses on mobile |
| Accessibility (WCAG 2.2 AA) | Landmarks (`header/nav/main/footer`), skip link, a single `h1` per page, `aria-expanded` disclosures, combobox ARIA for ⌘K, alt text everywhere, `aria-live` for counters/copy/demos, focus never obscured by the sticky header (`scroll-padding-top`) |

---

## 6. Motion spec

**Rule:** motion explains a change (where something came from, what it became). If it doesn't, it doesn't move.

### Tokens
| Token | Value | Use |
|---|---|---|
| `--dur-1` | 150ms | hover, press, colour changes |
| `--dur-2` | 240ms | toggles, chips, small state changes |
| `--dur-3` | 400ms | disclosures, overlays open/close |
| `--dur-4` | 600ms | section reveals, count-ups (cap) |
| `--ease-out` | `cubic-bezier(.2,.8,.2,1)` | entrances |
| `--ease-in-out` | `cubic-bezier(.65,0,.35,1)` | moves within the page |
| `--ease-in` | `cubic-bezier(.4,0,1,1)` | exits (always shorter than entrances) |
| Spring `snappy` | stiffness 500, damping 32 | press, toggles, drag release |
| Spring `gentle` | stiffness 260, damping 26 | cards, portrait particles returning |

Library: **Motion** (`motion/react` inside islands; ~18 KB, loaded only with an island).

### Scroll
- Native scroll. **No Lenis**: it breaks find-in-page, anchor links, keyboard paging and assistive tech in subtle ways, which costs more than it adds.
- Section reveals: CSS scroll-driven `view()` timeline, 12px rise + fade, `--dur-4`. Content is visible by default; animation only applies inside `@supports` and `prefers-reduced-motion: no-preference`, so nothing can get stuck invisible.
- Only `transform` and `opacity` animate → no layout shift and 60fps.

### Page transitions
Native cross-document **View Transitions** (`@view-transition { navigation: auto }`). Project card → detail page morphs the title and diagram via a shared `view-transition-name`. No JS router. Browsers without support get a normal navigation.

### Reduced motion
`prefers-reduced-motion: reduce` gives a static equivalent for everything:

| Element | Static equivalent |
|---|---|
| Hero | Blender-rendered still of the finished gold portrait (AVIF/WebP) |
| Count-ups | Final numbers shown immediately |
| Reveals | None; content just present |
| Demos | Step buttons instead of hold; state changes instant with text labels |
| View transitions | Disabled (instant navigation) |

### Off-screen
The hero render loop stops when the canvas is outside the viewport (IntersectionObserver) or the tab is hidden (`visibilitychange`). Demos only animate while visible.

---

## 7. The hero: "assembled from data"

> **Superseded (Dec 2026):** the portrait hero was replaced by the data refinery. See `docs/superpowers/specs/2026-12-05-refinery-hero-design.md`. This section is kept as history.

### Story (≈2.4s, once per visit)
1. **Bronze**: ~6,000 small rounded blocks drift in from the left as raw noise, bronze-tinted, scattered and unevenly sized (messy raw data).
2. **Silver**: they pass through a thin silver gate; duplicates merge (count drops), sizes normalise, and they align to a grid.
3. **Gold**: they pass the gold gate and spring into place as your portrait: position from your photo, brightness → block size + tint, and a gentle relief for depth.
4. **Idle**: a slow "breathing" shimmer. The pointer pushes nearby blocks away and they spring back (`gentle`). Touch: a tap ripples.

A small caption under the canvas, in mono: `bronze 6,214 → silver 4,980 → gold 4,980 · ✓ dedupe · ✓ schema`. Witty, and it teaches the medallion idea in one line. A "pause" button sits beside it.

### Pipeline
1. **Photo → points** (`scripts/portrait/build-points.mjs`, run once locally):
   crop at the neck (no shoulders), remove the background with a local segmentation model (MediaPipe selfie segmentation / rembg, run on your machine), sample on a jittered grid weighted by face detail, and write `public/hero/portrait.bin` (Float16 x,y,z,luma; ~60 KB). **The photo itself never leaves `private/`.**
2. **Blender (via MCP)**:
   - Model the data block (beveled cube; glass/metal shaders in the three tiers) and the Bronze/Silver/Gold gates.
   - Export `public/hero/blocks.glb` (Draco-compressed, target < 200 KB; hard cap 1.5 MB).
   - Import `portrait.bin` as instanced blocks inside Blender and render the **static fallback** (light + dark, AVIF/WebP, ~120 KB each) and the default **OG image background**. That keeps the still and the live version visually identical.
3. **Runtime** (`src/islands/hero/HeroScene.ts`, vanilla Three.js):
   - One `InstancedMesh`; animation in a vertex shader (positions interpolate between noise → grid → portrait targets), so the CPU stays idle.
   - Loaded **after** the page is interactive (`requestIdleCallback` + in viewport). The `<h1>` and CTAs are plain HTML, so LCP isn't the canvas.
   - **Falls back to the static render** when any of these hold: reduced motion, `saveData`, `deviceMemory ≤ 4` or `hardwareConcurrency ≤ 4`, no WebGL2, or a first-frame time > 50ms.

### Layout
```
┌──────────────────────────────────────────────────────────────┐
│ BS   Work  Projects  Writing  Research  Contact   ⌘K  ◐      │
├──────────────────────────────────────────────────────────────┤
│                                    ░░▒▒▓▓█ portrait █▓▓▒▒░░  │
│ Bishesh Shahi                    ░▒▓  (data blocks)    ▓▒░   │
│ Data engineer. I build           ▒▓                     ▓▒   │
│ lakehouse, streaming and         ▓   ·· bronze → silver → gold│
│ AI-ready data platforms for          ··  gates on the left    │
│ healthcare, insurance, banking.                               │
│                                                               │
│ [ See projects ]  [ Résumé ]     bronze 6,214 → gold 4,980 ⏸  │
└──────────────────────────────────────────────────────────────┘
```
Mobile (390): text first, portrait below at ~70vw, gates hidden; static image by default on low-power phones.

---

## 8. Sections (home page, in order)

### 8.1 Hero (above)

### 8.2 Impact: 5 numbers, count-up once
```
  6 yrs          ~5M/day          30+ → ~40%        ~35%             300+
  building data  claims records   legacy ETL jobs   fewer prod       HIPAA-governed
  platforms      through the      migrated to       incidents        tables
                 lakehouse        Spark, faster     (dbt + GE)
```
All from the resume. Mono numerals, tabular figures. The real number is in the DOM; the counting copy is `aria-hidden`. Reduced motion shows the final values.

### 8.3 Experience: `git log --graph`
```
* 7f3c2a1 (HEAD -> healthcare-platform) Data Engineer · Jan 2025 – now · Remote
│   Claims lakehouse: Bronze→Silver→Gold on DLT, 15+ pipelines, ~5M rec/day
│   [ + show 7 more changes ]                               +15 pipelines
│
* 3b91e04 (insurance-carrier) Data Engineer · Sep 2023 – Dec 2024
│   Migrated 30+ legacy ETL workflows to Spark (Glue/EMR), ~40% faster
│
* e0a4d77 (regional-bank) Data Engineer · Feb 2022 – Aug 2023
│
* 1c55f09 (healthcare-analytics) Data Engineer · Dec 2020 – Dec 2021
│
* 0000001 (education) B.S. Computer Science · Winona State · Dec 2025
```
Each commit is a disclosure button (`aria-expanded`); the body shows every resume bullet with tech chips. Hashes are deterministic (derived from the company name), so they look real but stay stable.

### 8.4 Craft: two interactive demos, labelled **"Illustrative · synthetic data"**
1. **Hold to promote** (medallion). Six fake claim rows with a duplicate, a bad date and a null. Hold the button (or press "Step" / hold Space) to promote Bronze → Silver (dedupe, types fixed, null flagged) → Gold (aggregated by payer). Each stage says what changed. Releasing early rolls back, with a spring.
2. **Redact before you embed** (PHI → RAG). A synthetic clinical note. Drag the slider to run the stages: detect PHI spans → mask `[NAME] [DOB] [MRN]` → chunk → "embed" (chunks turn into small vector bars). A side panel says why: "what isn't in the index can't leak in a retrieval answer."
(Streaming backpressure is a possible third demo later; not in v1.)

### 8.5 Projects (the most important section)
**A. Featured case studies.** Four, all from your resume, written as *problem → architecture → my role → result*:
1. **Claims lakehouse on Delta Live Tables** (healthcare)
2. **Retrieval layer for an internal RAG assistant, with PHI redaction** (healthcare)
3. **Moving 30+ legacy ETL workflows to Spark with zero reporting outages** (insurance)
4. **Sub-5-minute event streaming on Kafka + Spark** (insurance)

Each one has a detail page `/projects/[slug]` with an architecture diagram (an SVG I draw, using the tier colours), your role, and the results. Only resume facts; no confidential internals or employer-internal names. A card → page morph uses View Transitions.

```
┌─────────────────────────────┐ ┌─────────────────────────────┐
│ CLAIMS LAKEHOUSE · healthcare│ │ RAG RETRIEVAL LAYER          │
│ [mini architecture sketch]   │ │ [mini architecture sketch]   │
│ ~5M rec/day · 15+ pipelines  │ │ PHI redacted before embedding│
│ Databricks · DLT · Unity Cat.│ │ Vector Search · MLflow       │
└─────────────────────────────┘ └─────────────────────────────┘
```

**B. Open source (live from GitHub).**
- Fetched at **build time** via the GitHub REST API (`GITHUB_TOKEN` from the environment, never committed).
- Config `src/config/github.ts`: `{ username, pinned: [], hide: [], showUnpinned: false }`.
- **Right now `pinned` is empty**, so the section shows: *"Working on something worth pinning. Meanwhile, everything's on GitHub →"*.
- When you add a repo name to `pinned`, it shows a card (language, stars, last pushed, topics, README preview image if present), and gets a page `/projects/oss/[repo]` generated from its README.
- Language filter chips appear once there are ≥ 2 languages.
- A client-side refresh updates stars and last-pushed if the build data is > 24h old (unauthenticated API, fails silently to the build data).
- **GitHub Action** `.github/workflows/deploy.yml`: build + deploy on push, plus a daily cron (06:00 UTC) so projects and Medium stay current.

### 8.6 Latest writing: 3 newest posts (local + Medium), "All posts →"

### 8.7 Research
From `src/data/publications.json`. Dense list: year · title (link) · authors (your name bolded) · venue · citations ("as of" date). A "View on Google Scholar" link.
- **Update script** `npm run pubs:import`: Scholar blocks scraping, so you paste your profile page text into `scripts/publications/paste.txt` and the script parses it into the JSON. Free, honest, and takes 30 seconds. It keeps any fields you edited by hand.
- ⚠ Your list has *"Emotion Detection at Lightning Speed…"* twice (different authors, 2025 vs 2026). I'll show both until you tell me whether one is a Scholar duplicate.

### 8.8 Toolbox: grouped, not a logo wall
Six groups mirroring the resume: Languages · Lakehouse & Streaming · Warehouses & Orchestration · AI/ML Data · Cloud & DevOps · Modeling & Governance. Each group is a short labelled list with one line of "where I used it" (from resume bullets). Mono chips, no logos.

### 8.9 Contact
```
Let's talk data platforms.
bisheshshahi921@gmail.com   [ Copy ]     ✓ Copied (aria-live)
GitHub ↗   LinkedIn ↗   Google Scholar ↗   RSS ↗
Fort Worth, TX · open to remote / hybrid
```
No phone number, anywhere.

---

## 9. Blog ("Writing")

Astro Content Collections, MDX in `src/content/blog/`.

**Schema (zod):** `title, date, updated?, description, tags[], series?, cover?, draft (default false), canonicalUrl?`.

**Pages**
- `/blog`: reverse-chronological archive grouped by year, with month counts like rmoff. One dense line per post: date · title · one-line excerpt · tag chips · optional small thumbnail. Medium posts appear inline with a small `Medium ↗` badge.
- `/blog/tags/[tag]`, `/blog/series/[series]` (e.g. "Pipeline Notes", "Interesting Links").
- `/blog/[slug]`: post page:
  - 68ch measure, Source Serif body
  - reading time; a sticky TOC that highlights the current heading (IntersectionObserver)
  - heading anchor links (`rehype-autolink-headings`)
  - **Shiki** dual themes (light/dark switch with the site theme): SQL, Python/PySpark, Scala, YAML, HCL/Terraform, Bash
  - copy button on every code block
  - `<Callout type="note|tip|warn|danger">` component
  - **Mermaid** rendered at build time to inline SVG (light + dark variants), so no client JS
  - image zoom (small dialog-based component, Esc to close)
  - footnotes (GFM)
  - prev/next links; up to 3 related posts by shared tags
  - optional **Giscus** comments, `comments.enabled = false` by default in `site.config.ts`

**Search:** **Pagefind** indexes posts and pages at build time. The ⌘K menu shows Sections + Actions (theme, copy email, résumé) instantly, and full-text post results from Pagefind as you type. Pagefind loads only when ⌘K first opens.

**Feeds & SEO:** `/rss.xml`, `/feed.json` (JSON Feed 1.1), `sitemap-index.xml`, per-post OG images generated at build (satori + resvg; Ledger styling with the tier accent), canonical URLs (respecting `canonicalUrl` for cross-posts), `BlogPosting` JSON-LD on posts, `Person` JSON-LD on the home page.

**Seed posts**, both `draft: true` with a banner *"DRAFT: placeholder written from resume topics; rewrite before publishing"*:
1. "Medallion architecture in practice"
2. "Redacting PHI before embedding for RAG"
Drafts show in `npm run dev` and are excluded from production builds, feeds, the sitemap and search.

### 9.1 Medium: hybrid sync
- `site.config.ts → medium.username` (empty until you send it; the feature stays off while it's empty).
- **Auto-list**: at build time a custom content loader reads `https://medium.com/feed/@<username>` and adds the posts to the archive as external links. The last good result is cached in `src/data/medium-cache.json`, so a Medium outage never breaks a build. The daily rebuild means new posts appear within 24h.
- **Import PR**: `.github/workflows/medium-import.yml` runs daily. For each feed post that isn't already imported and was never offered before, it converts the post to MDX (HTML → Markdown; code blocks and gists fixed; images downloaded to `src/assets/blog/<slug>/`), sets `canonicalUrl` to the Medium URL (no duplicate-content penalty), and opens a PR titled *"Import from Medium: <title>"*.
  - **Merge** → the post lives on your site in full (searchable, your layout), and the link entry is replaced by the local post automatically.
  - **Close** → it stays a link; the PR is never re-offered.
- Note: Medium's feed only returns your ~10 most recent posts. Older ones can be imported once with `npm run medium:import -- --url <post-url>`.
- **LinkedIn articles** have no feed: add a line to `src/content/links.yaml` (title, date, url) and they appear the same way.

---

## 10. Other pages
- `/resume`: an HTML résumé generated from the same data as Experience, with a print stylesheet so "Save as PDF" produces a clean one-page-style PDF. **No phone number.** This is what the "Résumé" CTA opens.
- `/projects/[slug]`, `/projects/oss/[repo]`.
- `/404`: "This record failed validation and was quarantined." with a search box and links home.

---

## 11. Content & editing (for future you)

```
src/
  config/site.ts          name, links, email, Medium username, feature flags
  config/github.ts        pinned / hide lists
  data/experience.yaml    roles + bullets (also feeds /resume and the git-log)
  data/impact.yaml        the 5 numbers (each with a `source:` note → resume line)
  data/skills.yaml        toolbox groups
  data/publications.json  research
  content/projects/*.mdx  case studies
  content/blog/*.mdx      posts
  content/links.yaml      LinkedIn / other external posts
```
The README covers how to write a post, add a tag or series, preview drafts, pin a repo, update publications, change the Medium username, and deploy.

**Privacy guardrails**
- `private/` is git-ignored: your source photo and the resume PDF (which has your phone number).
- A CI check fails the build if the phone number pattern appears anywhere in `dist/`.
- `GITHUB_TOKEN` lives only in GitHub Actions secrets / local `.env` (git-ignored); `.env.example` documents it.

---

## 12. Tech stack

| Concern | Choice |
|---|---|
| Framework | Astro (latest stable at build time), TypeScript `strict` |
| Islands | React 19 + Motion, `client:visible` / `client:idle` only |
| 3D | three.js (core only, tree-shaken), Draco loader, custom shader |
| Styling | CSS custom properties (one `tokens.css`) + Astro scoped styles. No Tailwind: the tokens are easier to find and edit in one file, and there are fewer dependencies |
| Content | Content Collections, MDX, zod schemas, YAML data files |
| Markdown | remark-gfm, rehype-slug, rehype-autolink-headings, Shiki (built-in), rehype-mermaid (build-time, via Playwright) |
| Search | Pagefind |
| OG images | satori + @resvg/resvg-js |
| Feeds | @astrojs/rss, custom JSON Feed endpoint, @astrojs/sitemap |
| Verification | Playwright, @axe-core/playwright, Lighthouse CI |
| Deploy | GitHub Actions → GitHub Pages, `public/CNAME` = `www.bisheshshahi.com.np` |

**Budgets**: home page JS ≤ 90 KB gzipped before the hero loads; hero (three.js + points + glb) ≤ 350 KB, lazy; fonts ≤ 120 KB; CLS 0; LCP < 1.8s on a mid-range mobile profile.

---

## 13. Components

**Layout**: `BaseLayout`, `Header` (nav + ⌘K trigger + ThemeToggle), `Footer`, `SkipLink`, `Section`, `SEO` (meta, OG, JSON-LD).
**Home**: `Hero` + `HeroScene` (island) + `HeroStatic`, `ImpactStat` (island-lite: tiny vanilla script), `GitLog` + `Commit`, `DemoFrame`, `PromoteDemo` (island), `RedactDemo` (island), `CaseStudyCard`, `RepoGrid` + `RepoCard` + `LanguageFilter` (island), `PostList`, `PublicationList`, `ToolboxGroup`, `ContactBlock` + `CopyButton` (island).
**Global**: `CommandMenu` (island; native `<dialog>` + combobox pattern), `ThemeToggle`, `Chip`, `Button`, `IconLink`.
**Blog**: `PostLayout`, `ArchiveYear`, `PostRow`, `TOC` (island), `Callout`, `CodeCopy`, `ImageZoom`, `PrevNext`, `RelatedPosts`, `SeriesNav`, `DraftBanner`, `Giscus` (flagged).
**Projects**: `CaseStudyLayout`, `ArchitectureDiagram` (SVG), `RepoReadmePage`.

---

## 14. Build phases (a git commit after each, then verification)

| # | Phase | Output |
|---|---|---|
| 0 | Scaffold | Astro + TS, tokens, fonts, BaseLayout, header/footer, theme toggle, ⌘K shell, deploy workflow, CNAME, phone-number guard |
| 1 | Content + static home | Data files from the resume; Hero (static), Impact, Experience git-log, Toolbox, Contact, /resume |
| 2 | 3D hero | Portrait points script; Blender block/gates/fallback renders; Three.js scene; fallbacks and pause |
| 3 | Craft demos | Hold-to-promote, Redact-before-embed |
| 4 | Projects | 4 case studies + detail pages + view transitions; GitHub section (empty state), daily Action |
| 5 | Research | publications.json, list, paste-import script |
| 6 | Blog | Collections, archive/tag/series/post pages, all post features, Pagefind in ⌘K, RSS/JSON/sitemap, OG images, JSON-LD, drafts, Medium loader + import workflow, links.yaml |
| 7 | Polish & verify | Full verification matrix, fixes, README, what's left |

**Verification each phase:** Playwright screenshots at 1440 / 1024 / 768 / 390 × light / dark (shown to you); zero console errors; axe-core with no serious/critical issues; keyboard-only walkthrough (Tab order, visible focus, Esc, Enter/Space); a reduced-motion check. **Lighthouse ≥ 95 ×4** is checked from phase 2 on (once there's something heavy to protect) and on the final build.

**Deploy:** the site is set up to deploy to GitHub Pages, but **I won't create a repo, push, or point your domain at it without asking you first**. Your current site at bisheshshahi.com.np keeps running until you say go.

---

## 15. Left to me while building (my calls; flag any you disagree with)
- The exact copy for section intros and micro-copy (I'll keep it plain and resume-true).
- Fake-but-realistic synthetic data for the demos.
- Diagram drawings for the 4 case studies (generic architecture, no confidential detail).
- Commit hashes, demo labels, the 404 joke.
- Which resume bullet backs each toolbox "where I used it" line.

## 16. Waiting on you
- **Medium username** (feature stays off until then).
- Whether the duplicate "Emotion Detection…" paper is a Scholar duplicate.
- Later: repos to pin.
