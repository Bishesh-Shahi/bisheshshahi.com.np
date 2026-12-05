# Phase 0: Scaffold Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A deployable Astro skeleton with design tokens, fonts, layout, theme toggle, ⌘K shell, deploy workflow and a phone-number guard, verified in a browser.

**Architecture:** Astro 7 static output; tokens in one `src/styles/tokens.css`; React islands only for ⌘K (theme toggle is a tiny inline script). Playwright drives all verification.

**Tech Stack:** Astro 7.4, TypeScript strict, React 19, @astrojs/mdx, @astrojs/sitemap, Fontsource, Playwright 1.65, @axe-core/playwright.

**Spec:** `PLAN.md` (§4 tokens, §5 principles, §6 motion, §11 guardrails, §12 stack, §14 phase 0).

## Global Constraints
- Colour tokens exactly as PLAN.md §4.2; type steps exactly as §4.1; motion tokens exactly as §6.
- Interactive targets ≥ 44×44px; visible focus ring `2px solid var(--accent)`, offset 2px.
- Nav = Work · Projects · Writing · Research · Contact (+ ⌘K, theme).
- No phone number in any built file; `private/` never committed.
- `site: 'https://www.bisheshshahi.com.np'`; `public/CNAME` = `www.bisheshshahi.com.np`.

## Review Focus
1. Theme stored as `system` + OS switches dark↔light at runtime → page follows without reload.
2. First paint in dark mode with stored `dark` → no white flash (inline head script runs before CSS paint).
3. ⌘K opened with keyboard → focus moves into the input; Esc closes and focus returns to the trigger.
4. Ctrl+K on Windows (not only ⌘K on Mac) opens the menu; the shortcut never fires while typing in another input.
5. Sticky header never hides the focused element (`scroll-padding-top`).

---

### Task 1: Project scaffold + tokens + fonts + BaseLayout
**Files:** `package.json`, `astro.config.mjs`, `tsconfig.json`, `src/styles/{tokens,global}.css`, `src/config/site.ts`, `src/layouts/BaseLayout.astro`, `src/components/{Header,Footer,SkipLink,SEO,ThemeToggle}.astro`, `src/pages/index.astro` (placeholder sections with ids `work, projects, writing, research, contact`), `public/CNAME`, `public/favicon.svg`.

**Interfaces — Produces:**
- `site` object from `src/config/site.ts`: `{ name, title, description, url, email, location, links: { github, linkedin, scholar, medium? }, medium: { username: string }, comments: { enabled: boolean } }`.
- `<BaseLayout title description? ogImage? canonical?>` with a default slot.
- `document.documentElement.dataset.theme` ∈ `light|dark`; `localStorage['theme']` ∈ `light|dark|system`.

- [ ] Write `tests/e2e/theme.spec.ts`: stored `dark` → `html[data-theme=dark]` at load; toggle cycles system→light→dark; emulated `colorScheme: 'dark'` with `system` → dark.
- [ ] Run → FAIL (no server).
- [ ] Implement the files above.
- [ ] Run → PASS.
- [ ] Commit `feat: scaffold Astro site with tokens, layout and theme`.

### Task 2: ⌘K command menu shell
**Files:** `src/islands/CommandMenu.tsx`, `src/islands/command-items.ts`, header trigger button.

**Interfaces — Produces:** `CommandItem = { id: string; label: string; group: 'Sections'|'Actions'|'Posts'; href?: string; run?: () => void; keywords?: string[] }`; `getStaticItems(): CommandItem[]`. Phase 6 adds Pagefind results to group `Posts`.

- [ ] Write `tests/e2e/command-menu.spec.ts`: Ctrl+K opens dialog; input focused; typing "res" filters to Research; Enter navigates to `#research`; Esc closes and focus returns to the trigger; ArrowDown moves `aria-activedescendant`.
- [ ] Run → FAIL.
- [ ] Implement with native `<dialog>`, combobox ARIA (`role=combobox`, `aria-controls`, listbox/options).
- [ ] Run → PASS. Commit `feat: command menu shell`.

### Task 3: Deploy workflow + privacy guard
**Files:** `.github/workflows/deploy.yml` (push to main + `cron: '0 6 * * *'` + manual; build with `GITHUB_TOKEN` env; deploy via `actions/deploy-pages`), `scripts/check-no-phone.mjs`, `package.json` script `postbuild`.

- [ ] Write `tests/unit/check-no-phone.test.mjs` (node:test): flags formatted fake numbers like `(214) 555-0187`, plus the private number from `private/phone.txt` in any format; ignores `2026-12-05`.
- [ ] Run → FAIL. Implement. Run → PASS.
- [ ] `npm run build` → guard prints `no phone numbers found in dist/`.
- [ ] Commit `ci: deploy workflow and phone-number guard`.

### Task 4: Verification harness
**Files:** `playwright.config.ts`, `tests/e2e/a11y.spec.ts` (axe: zero serious/critical), `tests/e2e/console.spec.ts` (zero console errors), `scripts/screenshots.mjs` (1440/1024/768/390 × light/dark → `screenshots/phase-N/`, git-ignored).
- [ ] Run all e2e on the preview build → PASS. Take screenshots, show them to the user. Commit `test: verification harness`.
