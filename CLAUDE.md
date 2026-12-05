You are redesigning my personal portfolio website. Take your time, plan before coding, and verify everything in a real browser before telling me it's done.

## Who I am
Bishesh Shahi, Data Engineer (6 yrs) – lakehouse, streaming and AI-ready data platforms in healthcare, insurance and banking (Innovaccer, Travelers, Bank OZK, Cedar Gate). B.S. Computer Science, Winona State University. Fort Worth, TX.
- Resume: ./assets/Bishesh_Shahi_Resume.pdf. Read it fully; it's the source of truth for every claim and number. Never invent metrics.
- GitHub: Bishesh-Shahi · LinkedIn: linkedin.com/in/bisheshshahi
- Google Scholar: https://scholar.google.com/citations?user=lRLBzpkAAAAJ
- Domain: www.bisheshshahi.com.np (keep the CNAME, deploy to GitHub Pages)
- Existing starting point: ./portfolio (a static prototype). Reuse its content, its ideas (pipeline hero, git-log experience, hold-to-promote medallion demo, ⌘K menu) and anything else that works. Rebuild the rest properly.

## References (study both in a browser before designing; screenshot them)
- https://rmoff.net – content-first engineering blog: ⌘K search, light/dark/system theme, dense dated archive, honest voice.
- https://www.deckerj.com – playful interactive "demo" sections (PR card, hold-to-ship, draggable items), Blender 3D renders, spring micro-interactions, witty copy.
Goal: rmoff's clarity and substance + deckerj's craft and delight. Clean, restrained, premium. Not a template, not "AI-looking".

## Design principles (apply them concretely, explain each choice in the plan)
Apple HIG: clarity, deference (content first, UI recedes), depth (layering and motion that explain hierarchy), consistency, direct manipulation, feedback, user control.
HCI: Nielsen's 10 heuristics, Fitts's law (targets ≥44px), Hick's law (short nav), progressive disclosure, recognition over recall.
Accessibility: WCAG 2.2 AA – contrast ≥4.5:1, full keyboard path with visible focus, semantic landmarks, alt text, aria-live for dynamic content, and every animation honours prefers-reduced-motion with a static equivalent.

## Motion (Apple-level, purposeful, never decorative noise)
- Spring physics for interactions (Motion / Framer Motion); scroll-linked storytelling with GSAP ScrollTrigger or CSS scroll-driven animations; Lenis smooth scroll only if it doesn't hurt accessibility.
- View Transitions API between project list and project detail pages.
- One signature 3D moment: a hero scene that visualises data flowing Bronze → Silver → Gold (React Three Fiber or vanilla Three.js). If Blender MCP is available, model the assets in Blender (glass/metal "data blocks", a pipeline), export glTF/Draco, keep it <1.5 MB, lazy-load it, and fall back to a static render on low-power devices and reduced motion.
- Durations 150–600ms, consistent easing tokens, 60fps, no layout shift. Pause off-screen animation.

## Sections
1. Hero – name, one-line positioning, the 3D/pipeline moment, CTAs (Projects, Résumé).
2. Impact – 4–5 resume numbers with count-up.
3. Experience – interactive timeline (git-log style), expandable details.
4. Craft – 1–2 interactive demos that teach what I do (medallion promotion, streaming backpressure, PHI masking). Clearly labelled as illustrative data.
5. Projects (most important):
   - Featured case studies from my professional work (problem → architecture diagram → my role → result).
   - Live GitHub section: fetch my repos at BUILD time via GitHub REST (GITHUB_TOKEN from env, never committed), with a client-side refresh fallback. Support a `pinned` list and `hide` list in a config file, language filters, stars, last pushed, topics, and README preview image if present. Each pinned repo gets its own detail page generated from its README.
   - Add a GitHub Action that rebuilds the site daily so the projects stay current.
6. Research – publications from Google Scholar. Scholar has no API and blocks scraping, so read from data/publications.json (title, authors, venue, year, citations, url). Provide a small optional script to refresh it, and show a "View on Google Scholar" link. If you can't read my profile, ask me to paste the list – do not make papers up.
7. Toolbox – skills grouped, not a logo wall.
8. Blog (rmoff.net-style, a first-class section, not optional)
   - Posts written in MDX in src/content/blog/, using Astro Content Collections with a typed schema: title, date, updated, description, tags, series, cover image, draft, canonicalUrl.
   - /blog index: reverse-chronological archive grouped by year. Each entry shows its date, title, a one-line excerpt, tag chips and an optional small thumbnail. Dense and scannable like rmoff, not big cards.
   - Tag pages (/blog/tags/[tag]) and series pages (for example a recurring "Pipeline Notes" or "Interesting Links" series, which rmoff runs too).
   - Post page:
     - readable measure (~68ch)
     - reading time and a table of contents that highlights the current heading as you scroll
     - heading anchor links
     - syntax highlighting with Shiki in light and dark themes (SQL, PySpark, Scala, YAML, Terraform), plus a copy button on code blocks
     - callout/admonition component
     - Mermaid diagrams for architecture
     - image zoom
     - footnotes
     - previous/next post links and related posts by tag
   - Search: put posts into the existing ⌘K menu using Pagefind (static, no server), so ⌘K searches both sections and post content.
   - RSS (/rss.xml) and a JSON feed, a sitemap, and per-post Open Graph images generated at build time (satori/@vercel/og-style).
   - SEO: canonical URLs (for cross-posts from Medium or LinkedIn), BlogPosting JSON-LD.
   - Show the 3 latest posts on the homepage between Projects and Research, with a "All posts →" link.
   - Optional: Giscus comments backed by GitHub Discussions, behind a config flag (off by default).
   - Seed it with 2 example posts marked draft: true, written from my resume topics (e.g. "Medallion architecture in practice" and "Redacting PHI before embedding for RAG"). Mark them clearly as drafts for me to rewrite. Never publish made-up experiences as real posts.
   - README: how to write a new post, add a tag or series, and preview drafts.
9. Contact – email with copy button, links. Do NOT publish my phone number.

## Tech
Astro + TypeScript + React islands (or Next.js static export if you have a strong reason – justify it). Tailwind or CSS variables with design tokens. Content in typed data files/MDX so I can edit without touching components. Static output for GitHub Pages.

## Tools/skills to use if available
Impeccable (`npx impeccable install`), taste-skill (https://github.com/Leonxlnx/taste-skill) for motion/polish rules – adapt them, since mine is a personal portfolio not a company site. Blender MCP for 3D. Playwright for verification.

## Process
1. Ask me any questions that change the design (max 5) before building.
2. Write PLAN.md: design direction, type scale, colour tokens (light + dark), motion spec, section wireframes, component list. Wait for my OK.
3. Build in phases, committing after each.
4. Verify every phase: Playwright screenshots at 1440, 1024, 768, 390 in light and dark; zero console errors; Lighthouse ≥95 for Performance, Accessibility, Best Practices, SEO; axe-core with no serious issues; keyboard-only walkthrough; reduced-motion check. Show me the screenshots.
5. Finish with README (how to edit content, add pinned repos, update publications, deploy) and a short list of what's left.

Be honest: if something didn't work or wasn't tested, say so.
