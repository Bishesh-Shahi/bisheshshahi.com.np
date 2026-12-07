# bisheshshahi.com.np

Personal site of Bishesh Shahi. Astro, static output, deployed to GitHub Pages.

```sh
npm install
npm run dev            # http://localhost:4321, drafts included
npm run build          # production build into dist/ (drafts excluded), then Pagefind indexes it
npm run preview        # serve dist/
```

Needs Node 24. To see it on your phone, run `npm run build`, then
`HOST=0.0.0.0 node scripts/serve-static.mjs dist 4330` (PowerShell: `$env:HOST='0.0.0.0'; node scripts/serve-static.mjs dist 4330`)
and open `http://<this PC's Wi-Fi IP>:4330` on a phone on the same Wi-Fi. Windows may ask you to allow Node through the firewall.

## Edit your content

Everything you'd want to change lives in data files. You never need to touch a component.

| What | File | Notes |
| --- | --- | --- |
| Name, email, links, headline, availability | `src/config/site.ts` | Also the résumé summary and the nav |
| Impact numbers (count-up strip) | `src/data/impact.yaml` | Each needs a `source`: the résumé line it comes from |
| Work history (timeline **and** /resume) | `src/data/experience.yaml` | Newest first. `**bold**` works; `tech` lists show under each bullet |
| Toolbox | `src/data/skills.yaml` | Groups, in display order |
| Case studies | `src/content/projects/*.md` | Frontmatter holds metrics, stack and the diagram (`flow`); the body is the write-up. A new file becomes `/projects/<file-name>` |
| Publications | `src/data/publications.json` | See [Publications](#publications) |
| Blog posts | `src/content/blog/*.mdx` | See [Blog](#blog) |
| Open-source repos | `src/config/github.ts` | See below |
| Résumé PDF | not published | The PDF contains your phone number, so it stays in `private/`. `/resume` is an HTML page with a "Save as PDF" button |

Rules the build enforces: a typo in any frontmatter or data file stops the build with a message naming the field, and
`scripts/check-no-phone.mjs` fails the build if your phone number appears anywhere in the output.

### Pin GitHub repos

Open `src/config/github.ts`:

```ts
pinned: ['claims-lakehouse-demo', 'phi-redactor'],  // order here = order on the page
hide: [],               // never shown, even with showUnpinned
showUnpinned: false,    // true lists your other recent public repos too
```

Each pinned repo gets a card (language, stars, last push, topics, README image if there is one) and its own page at
`/projects/oss/<repo>`, generated from its README. Repos are fetched from the GitHub API at build time. Locally, set the
`GITHUB_TOKEN` environment variable in your shell for a higher rate limit (optional; never put it in a committed file). Visitors' browsers refresh stars and
last-pushed if the build is over a day old.

## Deploy (GitHub Pages)

Live at https://www.bisheshshahi.com.np from the `Bishesh-Shahi/bisheshshahi.com.np` repo (set up on 2026-12-05; DNS goes through Cloudflare). The steps below are for reference if you ever set it up again.

`.github/workflows/deploy.yml` builds and deploys on every push to `main`, daily at 06:00 UTC (so repo data stays
current) and on demand from the Actions tab. One-time setup:

1. Create a GitHub repository and push this folder to `main`. `private/`, `.env` and build output are git-ignored.
2. In the repository: **Settings → Pages → Source: GitHub Actions**.
3. Optional: **Settings → Secrets → Actions →** add `PRIVATE_PHONE` with your number, so the build guard catches it in any format.
4. Custom domain: `public/CNAME` already holds `www.bisheshshahi.com.np`. At your DNS provider, add a `CNAME` record
   `www` → `<your-github-username>.github.io`. Then in **Settings → Pages**, enter the domain and tick **Enforce HTTPS** once the certificate is issued.

The workflow's own `GITHUB_TOKEN` is provided by GitHub; there's nothing to create.

## Blog

Posts live in `src/content/blog/` as `.mdx` (or `.md`) files. The file name becomes the URL:
`src/content/blog/my-post.mdx` is published at `/blog/my-post`.

### Write a new post

1. Create `src/content/blog/my-post.mdx`:

   ```mdx
   ---
   title: My post title
   description: One or two sentences. Shown in the archive, feeds, search results and share cards.
   date: 2027-01-15
   tags: [Lakehouse, Spark]
   series: Pipeline Notes     # optional
   draft: true                # remove (or set false) to publish
   ---

   The first paragraph.

   ## A section heading
   ```

2. Run `npm run dev` and open `/blog/my-post`. Drafts show there with a "Draft" flag.
3. When it's ready, delete `draft: true` and commit. The daily rebuild (or your next push) publishes it.

All frontmatter fields:

| Field | Required | Notes |
| --- | --- | --- |
| `title` | yes | Up to 110 characters |
| `description` | yes | Up to 240 characters |
| `date` | yes | `YYYY-MM-DD` |
| `updated` | no | Shows "Updated …" on the post |
| `tags` | no | A list. Tags that differ only in case or spacing are merged |
| `series` | no | Posts with the same series name are grouped at `/blog/series/<name>`, oldest first |
| `cover` | no | Path to an image next to the post, e.g. `./images/cover.png`. Also set `coverAlt` |
| `draft` | no | `true` keeps it out of production builds, feeds, search and the sitemap |
| `canonicalUrl` | no | For a cross-post: the original URL (Medium, LinkedIn). Search engines credit that page |
| `externalUrl` | no | Link-only entry for a post that lives elsewhere (Medium). The list links straight to it, no page is built here, and the file needs no body |

A typo in frontmatter stops the build with a message naming the field.

### What you can use inside a post

- **Code blocks** with a language get light and dark highlighting and a copy button: ` ```sql `, ` ```python ` (PySpark), ` ```scala `, ` ```yaml `, ` ```hcl ` (Terraform), and more.
- **Callouts** (in `.mdx` posts), no import needed:
  ```mdx
  <Callout type="tip" title="Optional title">Text, **markdown** works.</Callout>
  ```
  `type` is `note` (grey), `tip` (gold) or `warning` (bronze).
- **Diagrams**: a ` ```mermaid ` code block is drawn as a diagram in the browser (the source shows if JavaScript is off).
- **Images**: `![Alt text that describes it](./images/diagram.png)`. Put images in `src/content/blog/images/`. Readers can click to enlarge.
- **Footnotes**: `Text.[^1]` and later `[^1]: The note.`
- **Tables**, links, lists: normal Markdown.

Every `##` and `###` heading appears in the post's table of contents and gets a link anchor.

### Tags and series

There is nothing to set up: use a tag or series name in a post's frontmatter and its page appears at
`/blog/tags/<tag>` or `/blog/series/<series>` on the next build. To rename one, change it in every post that uses it.

### Preview drafts like production

```sh
npm run preview:drafts   # builds dist-drafts/ with drafts included, serves http://localhost:4322
```

`dist-drafts/` is ignored by git and never deployed.

### Feeds, search, share images

Generated on every build, nothing to maintain:

- `/rss.xml` and `/feed.json` (JSON Feed 1.1), published posts only
- `/sitemap-index.xml`
- A share image per post at `/og/blog/<post>.png`, and `/og/default.png` for other pages
- Search: Ctrl/⌘ K searches site sections plus the full text of posts and case studies (Pagefind, built after `npm run build`; in `npm run dev` only sections are searchable)

### Comments (off)

Giscus comments (GitHub Discussions) are built in but off. To turn them on, follow the steps at the top of `src/config/blog.ts`.

## Publications

`src/data/publications.json` holds the Research section. To refresh citation counts, copy your Google Scholar profile page into `scripts/publications/paste.txt` and run `npm run pubs:import` (add `--dry-run` to preview). Details are at the top of `scripts/publications/import.mjs`.

## Tests and checks

```sh
npx astro check            # types
npm run test:unit
npm run test:e2e           # builds the drafts site too; runs post tests against it
node scripts/screenshots.mjs <label> / /blog   # 1440/1024/768/390 × light/dark into screenshots/<label>/
node scripts/lighthouse.mjs / /blog            # fails below 95 in any category
```

Run the last two with `npm run preview` going. In Git Bash, prefix them with `MSYS_NO_PATHCONV=1`, or the `/paths` get rewritten.

## The 3D hero

The hero is a miniature data refinery: raw blocks pour from a hopper, duplicates dissolve at the dedupe beam, the
schema press squares the rest into cubes, and the PHI gate turns them gold (or frosted, when a field was masked).
The data on the hover rows is illustrative. The design is in `docs/superpowers/specs/2026-12-05-refinery-hero-design.md`.

It plays live in WebGL only when the device can take it: no reduced-motion setting, no Data Saver, more than 4 cores
and 4 GB, WebGL2, and above about 25 fps once it's running. Everyone else gets the still image, which is the same
scene rendered in Blender. If you don't see it move on your own computer, check Windows **Settings → Accessibility →
Visual effects → Animation effects** (off means reduced motion). `/?hero=force` skips the speed checks, for testing.
Hold the pointer on it, or focus it and hold Space, to speed it up.

| File | What it is |
| --- | --- |
| `src/components/home/Hero.astro` | Layers (still, back plate, canvas, fore plate), controls and the start-up checks |
| `src/scripts/hero/refinery-sim.ts` | The moving blocks: a seeded simulation with no rendering, unit-tested |
| `src/scripts/hero/RefineryScene.ts` | Three.js renderer: Blender's camera, instanced blocks shaded with baked matcaps |
| `public/hero/refinery.json` | Camera, belt and station positions exported from Blender |
| `public/hero/refinery-{light,dark}-*` | Back/fore plates, stills and matcap atlases, per theme |
| `scripts/refinery/export.py`, `encode.mjs` | Re-render and re-encode all of the above |

**Changing the scene.** The `.blend` is kept privately (`private/refinery.blend`, not committed). Edit it in
Blender 4.x, save, then run `blender -b private/refinery.blend -P scripts/refinery/export.py -- --out C:/tmp/refinery-out`
(Cycles renders take a few minutes on a GPU). Then run `node scripts/refinery/encode.mjs C:/tmp/refinery-out` and
`npm run test:unit`: `tests/unit/refinery-assets.test.mjs` checks the JSON and the size budgets. If you move a
station in Blender, the simulation picks up the new positions from `refinery.json`.

## What's left

- **Medium posts**: a scheduled Claude task (Tue and Thu, 10:00 Central, runs on your PC while the Claude app is open) checks your Medium feed and adds new posts as link-only entries: `src/content/blog/medium-<slug>.md` with `title`, `description`, `date` and `externalUrl`. You can add one by hand the same way.
- **Pin repos**: `pinned` in `src/config/github.ts` is empty, so Open source shows a placeholder.
- **Blog**: the two posts are `draft: true` seeds written from your résumé topics. Rewrite them in your own words and experience, then publish.
- **Comments** (optional): Giscus is built but off. Steps are in `src/config/blog.ts`.
- **Old site**: the previous portfolio is still in the `portfolioWebsite` repo (domain removed, Pages still on at its github.io address). Archive it or turn its Pages off when you like.
- **Real-device check**: the live 3D hero was tested with software rendering in headless Chrome and in the desktop app. Check it on a real GPU and a real phone.
- **Flaky test**: "hold to promote" in the craft demo failed once when the whole suite ran under load, then passed on reruns.
- Lighthouse SEO is 66 on draft posts and the 404 page. That's expected: both are deliberately `noindex`.
