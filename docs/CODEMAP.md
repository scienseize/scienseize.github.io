# CODEMAP

A map of this repository as of commit `2df5eb7`. It is a static personal portfolio site
(billalcantara.me) built with Astro 7 and deployed to GitHub Pages. Every claim cites a file.

## 1. Install, run, test

Needs Node `>=22.23.4` (`package.json` → `engines`). Verified locally with Node 22.23.5 / npm 10.9.9.

| Task | Command | Source |
|---|---|---|
| Install | `npm install` (CI uses `npm ci`) | `README.md`, `.github/workflows/deploy.yml` |
| Dev server | `npm run dev` (→ `astro dev`) | `package.json` |
| Dev server, backgrounded (for agents) | `npx astro dev --background`, then `astro dev stop / status / logs` | `AGENTS.md` |
| Build | `npm run build` (→ `astro build`, writes `dist/`) — **verified: 12 pages built in ~0.7 s** | `package.json` |
| Preview the build | `npm run preview` | `package.json` |
| Debug in VS Code | "Development server" launch config | `.vscode/launch.json` |
| Deploy | push to `main` (or run the workflow by hand) | `.github/workflows/deploy.yml` |

**Tests: there are none.** No test runner, linter, formatter or typechecker is installed
(`package.json` has only `astro` as a dependency; `node_modules/.bin` has no tsc/eslint/vitest/playwright).
The only automated check is that `npm run build` succeeds, which also validates content frontmatter
against the Zod schemas in `src/content.config.ts`.

UNSURE: `npx astro check` (type-checking `.astro` files under `tsconfig.json`'s `astro/tsconfigs/strict`)
would need `@astrojs/check` and `typescript`, which are not installed; I did not install them, so I do not
know whether the code currently type-checks cleanly.

## 2. Entry points and main modules

Routes (file-based, `src/pages/`):

- `src/pages/index.astro` — home page; just `<Base><Home /></Base>`.
- `src/pages/projects/index.astro` — `/projects/`; `Home` with `section="projects"`.
- `src/pages/projects/[slug].astro` — `/projects/<slug>/`; one static page per project, renders the Projects page and the script opens that project's sheet.
- `src/pages/photos.astro` — `/photos/`; `Home` with `section="photos"`.
- `src/pages/writing/index.astro` — `/writing/`; non-draft posts grouped by year via `PostList`.
- `src/pages/writing/[slug].astro` — `/writing/<slug>/`; one page per non-draft post via `Article`.
- `src/pages/about.astro` — `/about/`; portrait card, `src/about.md` prose, timeline, case-file dialogs (557 lines incl. its own script and styles).
- `src/pages/sitemap.xml.ts` — `GET` endpoint building `sitemap.xml` from the collections.
- `src/pages/llms.txt.ts` — `GET` endpoint building `llms.txt` (plain Markdown summary for LLMs).

Modules:

- `src/layouts/Base.astro` — HTML shell: SEO/OG/JSON-LD head, header nav, footer, contact rail, theme toggle, flashlight cursor, global CSS tokens.
- `src/components/Home.astro` — home page and section pages: intro, train, projects, photos, posts, library shelf, "In the Bag", project sheet dialogs and lightbox (1182 lines).
- `src/components/TrainBanner.astro` — canvas halftone animation of a train in the home-page hero, phase by Manila time of day.
- `src/components/Terminus.astro` — canvas halftone footer scene (train at a station) with a clock.
- `src/components/PostList.astro` — "timetable" list of posts plus a slide-up dialog per post.
- `src/components/Article.astro` — renders one writing post as a newspaper article (also used inside PostList dialogs).
- `src/components/Signature.astro` — SVG handwritten signature, animated on the About page.
- `src/site.ts` — all non-post content as typed constants: `site`, `about`, `timeline`, `library`, `bag`, `photos`.
- `src/content.config.ts` — Zod schemas for the `writing` and `projects` content collections.
- `src/content/projects/*.md` — one Markdown file per project (frontmatter + write-up).
- `src/content/writing/*.md` — blog posts (`draft: true` hides one).
- `src/about.md` — About page prose, imported as a component (`import { Content } from '../about.md'` in `src/pages/about.astro`).
- `src/motion.ts` — Web Animations helpers to open/close `<dialog>`s (`show`, `hide`, `closeOnEsc`, keyframe sets).
- `src/noise.ts` — integer hash + value noise used by both canvas scenes.
- `public/` — static assets served as-is (images, `resume.pdf`, `favicon.svg`, `robots.txt`, Google verification file).

## 3. Data flow (most important paths)

### 3a. A project: Markdown → card → sheet → shareable URL

1. Author writes `src/content/projects/<slug>.md`; frontmatter is validated by the `projects` schema (`src/content.config.ts:17-37`). A bad field fails the build.
2. `Home.astro` loads, sorts by `order`, and pre-renders each body: `getCollection('projects')` → `render(p)` (`src/components/Home.astro:36-40`).
3. Each card is an `<a class="exhibit" href="/projects/<id>/" data-project=<id>>` (`src/components/Home.astro:147`); each project also gets a hidden `<dialog class="sheet">` with the rendered body (`src/components/Home.astro:266-312`).
4. Client script intercepts card clicks (unless a modifier key is held), opens the dialog with the `turnIn` animation from `src/motion.ts`, and `history.pushState`s `/projects/<slug>/` (`src/components/Home.astro:596-610`).
5. Close/Back: the `close` event restores the URL (`history.back()` or `replaceState` to `data-base`); `popstate` reopens/closes to match the URL (`src/components/Home.astro:619-631`).
6. Direct load of `/projects/<slug>/`: `getStaticPaths` emits a page per project (`src/pages/projects/[slug].astro:6-8`); on load, the script reads the slug from `location.pathname` and opens the sheet (`src/components/Home.astro:633-634`).
7. The same collection feeds `sitemap.xml` (`src/pages/sitemap.xml.ts:8,13`), `llms.txt` (`src/pages/llms.txt.ts:10,29`) and the About page's Recognition case files via `timeline[].project` (`src/pages/about.astro:11-19`, `src/site.ts` `timeline`).

### 3b. A writing post: Markdown → list → bulletin dialog / own page

1. `src/content/writing/<slug>.md`, validated by the `writing` schema (`src/content.config.ts:6-14`); `draft` defaults to `false`.
2. Every consumer filters drafts with `getCollection('writing', (p) => !p.data.draft)`: `src/components/Home.astro:33`, `src/pages/writing/index.astro:6`, `src/pages/writing/[slug].astro:7`, `src/pages/sitemap.xml.ts:9`, `src/pages/llms.txt.ts:11`.
3. `PostList.astro` renders the list rows plus one `<dialog class="post-sheet">` per post containing `<Article>`; its script opens the dialog with `slideUp` and pushes `/writing/<slug>/` (header comment and script in `src/components/PostList.astro`).
4. `Article.astro` renders the body via `render(post)` and computes reading time at 230 words/min (`src/components/Article.astro`, top of frontmatter).
5. `[slug].astro` gives every post a real page with `published` set, which makes `Base.astro` emit `og:type=article` and `article:published_time` (`src/layouts/Base.astro`, `<meta property="og:type">` lines).

### 3c. Site-wide content: `src/site.ts` → every page

`site` (name, role, description, email, socials, timeZone, OG image) is imported by `Base.astro` for
`<title>`, meta tags, the schema.org `Person` JSON-LD, footer and contact rail (`src/layouts/Base.astro:3-46`).
`library`, `bag` and `photos` feed `Home.astro` (`src/components/Home.astro:6`); `bag` items additionally
have their pixel dimensions read **at build time** from the WebP files on disk with `readFileSync`
(`src/components/Home.astro:59-62`), so a bag image path in `src/site.ts` that does not exist in `public/`
breaks the build. `timeline`, `about` and `photos` feed `src/pages/about.astro`. `site.timeZone` drives the
footer clock (`Base.astro`), the train's dawn/day/dusk/night phase (`src/components/TrainBanner.astro:43-48`)
and the Terminus clock (`src/components/Terminus.astro`).

## 4. External services, config, env vars

- **Env vars: none.** No `import.meta.env` or `process.env` anywhere in `src/` or `astro.config.mjs` (grep). `.gitignore` lists `.env` only as a default.
- **Astro config:** only `site: 'https://billalcantara.me'` (`astro.config.mjs`), used for canonical/OG/sitemap URLs via `Astro.site`.
- **GitHub Pages + Actions:** build job (`npm ci`, `npm run build`, upload `dist`) then a separate deploy job; needs Pages enabled with `pages: write` and `id-token: write` (`.github/workflows/deploy.yml`).
- **Custom domain:** `CNAME` → `billalcantara.me`.
- **Google Fonts** (runtime, from the browser): Caveat, Fira Code, Fira Sans, Inter Tight, Limelight, Lora, Literata, Special Elite (`src/layouts/Base.astro`, `<link rel="stylesheet" href="https://fonts.googleapis.com/...">`).
- **Google Search Console:** `public/google9a65cb020fd4f2ce.html`; a commit message says removing it unverifies the site (git log: "Google Search Console verification file (keep it...)").
- **Browser storage:** `localStorage['theme']` (`src/layouts/Base.astro`, inline head script and theme button handler).
- **Debug query param:** `?dawn|day|dusk|night` forces the train's phase (`src/components/TrainBanner.astro:44`).
- **Share card caching:** `site.image` (`/og-v2.jpg`) must be renamed when changed, because link previews cache by URL (`src/site.ts:12-14`).

## 5. Conventions

**Naming.** Components and layouts are PascalCase `.astro` (`src/components/PostList.astro`); routes are
lowercase, with `[slug]` for dynamic routes and `name.ext.ts` for non-HTML endpoints
(`src/pages/sitemap.xml.ts`); content files are kebab-case slugs that become the URL id
(`src/content/projects/energy-anatomy.md` → `/projects/energy-anatomy/`). Code identifiers are short
camelCase words, often domain metaphors (`turnIn`, `develop`, `lift` in `src/motion.ts`). CSS classes are
plain lowercase words, scoped per component (`.sheet`, `.exhibit`, `.timetable`). Example — `src/motion.ts`:

```ts
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
...
export const turnIn: Motion = { frames: [...], options: { duration: 750, easing: 'cubic-bezier(0.3, 0.8, 0.3, 1)' } };
```

**Comments.** Every file opens with a plain-English comment saying what it is and why, often
referencing the detective/train theme; non-obvious lines get an inline "why". Example — `src/pages/sitemap.xml.ts:1-2`:
"The sitemap: every page, built from the same collections as the pages themselves, so new projects and posts are listed without editing this file."

**Error handling.** Minimal and deliberate: validation happens at build time through Zod schemas
(`src/content.config.ts`); at runtime, failures that don't matter are swallowed explicitly, and DOM
lookups use non-null `!` assertions on elements the same component rendered. Example — `src/layouts/Base.astro`
(inline theme script):

```js
try {
  const saved = localStorage.getItem('theme');
  ...
} catch {}
```

and `src/pages/about.astro:155`: `cardVideo.play().catch(() => {}); // a blocked autoplay just leaves the still`.
Optional sections guard with `if (teamLink) { ... }` because one script serves several pages (`src/components/Home.astro:322-323`).

**Logging.** None. There is no `console.*` call anywhere in `src/` (grep). Build-time output is Astro's own.

**Test style.** No tests exist (see §1). The closest thing is the build's schema validation and the
`?night`-style query param for eyeballing the train scenes (`src/components/TrainBanner.astro:44`).

**Accessibility / motion.** Every animation checks `prefers-reduced-motion` (`calm()` in `src/motion.ts:6`,
`@media (prefers-reduced-motion: reduce)` blocks throughout `src/pages/about.astro` styles); decorative
canvases are `aria-hidden` (`src/components/Terminus.astro:9`).

**Folder layout.** Standard Astro: `src/pages` (routes), `src/layouts`, `src/components`, `src/content`
(collections), `public` (static files, grouped by section: `public/bag/`, `public/library/`,
`public/projects/`, `public/photos/`, `public/about/`). Content that isn't a post or project lives in one
TS file, `src/site.ts`; `README.md` documents which file to edit for what.

**Styling.** Plain scoped `<style>` blocks per component, global tokens as CSS custom properties with a
`[data-theme='dark']` override (`src/layouts/Base.astro`, `<style is:global>` `:root`). No CSS framework.
Client JS lives in `<script>` blocks in the same `.astro` file (bundled by Astro); `is:inline` is used only
for code that must run before paint (`src/layouts/Base.astro` theme script, `src/pages/about.astro:46-52`).

**Commits.** `Area: what changed, in a sentence` — e.g. `Contact: add the X link and its icon after LinkedIn`
(git log). Note this differs from the `feat:`/`fix:` prefixes in the global agent instructions.

## 6. Risky zones

- **No tests at all** (§1). Everything below is untested; the only guard is a successful build.
- **`src/components/Home.astro` — 1182 lines**, ~250 lines of client script and ~500 of CSS in one file, serving three page types (`/`, `/projects/`, `/photos/`) plus every `/projects/<slug>/`. The script assumes elements exist per page and guards some but not all: e.g. `document.querySelector<HTMLElement>('[data-base]')!` (`src/components/Home.astro:591`) is always rendered, but any refactor that drops a section risks a runtime null error with no test to catch it.
- **History/URL logic for sheets** is duplicated in two places with the same shape: projects (`src/components/Home.astro:586-634`) and posts (`src/components/PostList.astro` script). Back/Forward, direct-link and modifier-click paths are easy to break and only manually testable.
- **Canvas scenes** — `src/components/TrainBanner.astro` (581 lines) and `src/components/Terminus.astro` (291 lines) — are long hand-tuned procedural drawing code with many magic numbers, sharing only `src/noise.ts`.
- **`src/pages/about.astro` — 557 lines**: word-by-word typing, a timed "booking" reveal coordinated between an inline script and a module script via a CSS class and a custom `booked` event, SVG string drawing with `ResizeObserver` (`src/pages/about.astro:197-290`). Timing constants (26 ms/word) are duplicated between JS and CSS (`src/pages/about.astro:288` and the `.typed .w` rule).
- **Build-time file reads**: `readFileSync('public' + src)` in `src/components/Home.astro:60` couples `src/site.ts` paths to files on disk and to the WebP VP8X header layout; a non-VP8X image silently gets no size.
- **Cross-file string coupling** with no type link: `timeline[].project` in `src/site.ts` must equal a project file name; `timeline[].photos` must match `photos[].image`; About's `fileOf` silently drops a missing project (`src/pages/about.astro:13-19`). `llms.txt` finds awards by the literal heading `'Recognition'` (`src/pages/llms.txt.ts:13`).
- **Hard-coded duplicates**: the page list appears in `src/layouts/Base.astro` (`links`) and again in `src/pages/sitemap.xml.ts:11`; the portrait path is in `src/site.ts` (`about.photo`) and hard-coded again in Base.astro's JSON-LD (`/about/portrait.webp`).
- **Dependency tangles** are small: the graph is shallow (pages → `Base`/`Home`/`PostList` → `site.ts`, `motion.ts`, `noise.ts`). The one cycle-ish coupling is `PostList` ⇄ `Article` (PostList embeds Article; both are also used directly by pages).

## 7. UNSURE

- UNSURE: whether the code passes `astro check` / strict TS — not runnable without installing `@astrojs/check` + `typescript` (§1).
- UNSURE: CI uses `node-version: 22` (`.github/workflows/deploy.yml`) while `package.json` requires `>=22.23.4`. `setup-node` should resolve the latest 22.x, which satisfies it, but I did not confirm what CI actually resolves.
- UNSURE: `src/site.ts` has `TODO(Bill): the notes are first guesses; correct them.` above `bag` — content accuracy, not code, but unresolved.
- UNSURE: `.claude/launch.json` exists locally but is gitignored (`.gitignore`: `.claude/`); I did not inspect it as part of the repo.
- UNSURE: line numbers cited for `.astro` files are from the files at `2df5eb7`; the larger files (Home, TrainBanner, about) were read in parts, so a few ranges are approximate to within a few lines.
