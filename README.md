# bisheshshahi.com.np

Personal site of Bishesh Shahi. Astro, static output, deployed to GitHub Pages.

```sh
npm install
npm run dev            # http://localhost:4321, drafts included
npm run build          # production build into dist/ (drafts excluded), then Pagefind indexes it
npm run preview        # serve dist/
```

The full guide (editing content, pinned repos, deploying) arrives in the final phase. The blog and publications guides are below.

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

## Tests

```sh
npm run test:unit
npm run test:e2e        # builds the drafts site too; runs post tests against it
```
