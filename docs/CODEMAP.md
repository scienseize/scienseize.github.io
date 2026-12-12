# CODEMAP

A map of this repository as of commit `2df5eb7`. It is a static personal portfolio site
(billalcantara.me) built with Astro 7 and deployed to GitHub Pages. Claims cite a file wherever one
exists; claims from running commands say so. Line numbers were checked against the source and corrected
after a second, independent audit (branch `scienseize/verify-codemap-claims`).

## 1. Install, run, test

Needs Node `>=22.23.4` (`package.json` → `engines`). A local run with Node 22.23.5 / npm 10.9.9 worked.

| Task | Command | Source |
|---|---|---|
| Install | `npm install` (CI uses `npm ci`) | `README.md`, `.github/workflows/deploy.yml` |
| Dev server | `npm run dev` (→ `astro dev`) | `package.json` |
| Dev server, backgrounded (for agents) | `npx astro dev --background`, then `astro dev stop / status / logs` | `AGENTS.md` |
| Build | `npm run build` (→ `astro build`, writes `dist/`): ran locally, 12 HTML pages plus the two endpoints in under a second | `package.json` |
| Preview the build | `npm run preview` | `package.json` |
| Debug in VS Code | "Development server" launch config | `.vscode/launch.json` |
| Deploy | push to `main` (or run the workflow by hand) | `.github/workflows/deploy.yml` |

**Tests: there are none.** No test runner, linter, formatter or typechecker is installed or scripted
(`package.json` has only `astro` as a dependency and only the `dev`/`build`/`preview`/`astro` scripts).
The only automated check is that `npm run build` succeeds, which also validates content frontmatter
against the Zod schemas in `src/content.config.ts:5-36`.

**Type-checking** is not set up, and does not currently pass. An isolated run of `astro check` (Astro
7.4.13, `@astrojs/check` 0.9.12, TypeScript 6.0.3), reported in the audit, gave **1 error, 0 warnings,
2 hints** across 22 files:
- error: TypeScript cannot resolve `node:fs` in `src/components/Home.astro:2` under the checked-in `tsconfig.json` (no Node types);
- hints: deprecated Zod `.url()` calls in `src/content.config.ts` (the `href` fields of the `projects` schema).

To run it yourself without changing `package.json`, install the two packages in a scratch copy;
`npx astro check` in this checkout will prompt to add them.

## 2. Entry points and main modules

Routes (file-based, `src/pages/`):

- `src/pages/index.astro` — home page; just `<Base><Home /></Base>`.
- `src/pages/projects/index.astro` — `/projects/`; `Home` with `section="projects"`.
- `src/pages/projects/[slug].astro` — `/projects/<slug>/`; one static page per project (`getStaticPaths` at lines 7-9). It renders the Projects page; the client script then opens that project's sheet.
- `src/pages/photos.astro` — `/photos/`; `Home` with `section="photos"`.
- `src/pages/writing/index.astro` — `/writing/`; non-draft posts grouped by year via `PostList`.
- `src/pages/writing/[slug].astro` — `/writing/<slug>/`; one page per non-draft post via `Article`.
- `src/pages/about.astro` — `/about/`; portrait card, `src/about.md` prose, timeline, case-file dialogs, photo/video peeks (557 lines incl. its own script and styles).
- `src/pages/sitemap.xml.ts` — `GET` endpoint building `sitemap.xml` from the collections.
- `src/pages/llms.txt.ts` — `GET` endpoint building `llms.txt` (plain Markdown summary for LLMs).

Modules:

- `src/layouts/Base.astro` — HTML shell: SEO/OG/JSON-LD head, header nav, footer, contact rail, theme toggle, footer clock, flashlight cursor, global CSS tokens.
- `src/components/Home.astro` — home page and section pages: intro, train, projects, photos, posts, library shelf, "In the Bag", project sheet dialogs and lightbox (1182 lines).
- `src/components/TrainBanner.astro` — canvas halftone animation of a train in the home-page hero, phase by Manila time of day.
- `src/components/Terminus.astro` — canvas halftone footer scene (train at a station) with a clock.
- `src/components/PostList.astro` — "timetable" list of posts plus a slide-up dialog per post.
- `src/components/Article.astro` — renders one writing post as a newspaper article (also used inside PostList dialogs).
- `src/components/Signature.astro` — SVG handwritten signature, animated on the About page.
- `src/site.ts` — typed constants for most non-Markdown content: `site`, `about`, `timeline`, `library`, `bag`, `photos`. Not everything: the home intro text and the Lakad team data live in `src/components/Home.astro:20-31`.
- `src/content.config.ts` — Zod schemas for the `writing` (lines 5-13) and `projects` (lines 16-36) collections.
- `src/content/projects/*.md` — one Markdown file per project (frontmatter + write-up).
- `src/content/writing/*.md` — blog posts (`draft: true` hides one).
- `src/about.md` — About page prose, imported as a component (`src/pages/about.astro:4`). Its links carry `class="peek"` / `data-*` attributes that the About page script turns into photo and video previews.
- `src/motion.ts` — Web Animations helpers to open/close `<dialog>`s (`show`, `hide`, `closeOnEsc`, keyframe sets).
- `src/noise.ts` — integer hash + value noise used by both canvas scenes.
- `public/` — static assets served as-is (images, `resume.pdf`, `favicon.svg`, `robots.txt`, Google verification file).

## 3. Data flow (most important paths)

### 3a. A project: Markdown → card → sheet → shareable URL

1. Author writes `src/content/projects/<slug>.md`; frontmatter is validated by the `projects` schema (`src/content.config.ts:16-36`). A bad field fails the build.
2. `Home.astro` loads, sorts by `order`, and pre-renders each body: `getCollection('projects')` → `render(p)` (`src/components/Home.astro:36-40`). The home page shows at most six cards (`cap`, `src/components/Home.astro:15,146`); `/projects/` shows all.
3. Each card is an `<a class="exhibit" href="/projects/<id>/" data-project=<id>>` (`src/components/Home.astro:147`); each project also gets a closed `<dialog class="sheet">` with the rendered body (`src/components/Home.astro:265-312`).
4. Client script intercepts card clicks (unless a modifier key is held), opens the dialog with the `turnIn` animation from `src/motion.ts`, and `history.pushState`s `/projects/<slug>/` (`src/components/Home.astro:596-610`).
5. Close/Back: the `close` event restores the URL (`history.back()` or `replaceState` to `data-base`); `popstate` reopens/closes to match the URL (`src/components/Home.astro:619-631`).
6. Direct load of `/projects/<slug>/`: `getStaticPaths` emits a page per project (`src/pages/projects/[slug].astro:7-9`); on load, the script reads the slug from `location.pathname` and opens the sheet (`src/components/Home.astro:633-634`). **The write-up is only visible with JavaScript**: the static HTML holds it in a closed dialog. Writing posts, by contrast, render directly on their own page (§3b).
7. The same collection feeds `sitemap.xml` (`src/pages/sitemap.xml.ts:7,11`), `llms.txt` (`src/pages/llms.txt.ts:9,28`) and the About page's Recognition case files via `timeline[].entries[].project` (`src/pages/about.astro:11-19`).

### 3b. A writing post: Markdown → list → bulletin dialog / own page

1. `src/content/writing/<slug>.md`, validated by the `writing` schema (`src/content.config.ts:5-13`); `draft` defaults to `false`.
2. Every consumer filters drafts with `getCollection('writing', (p) => !p.data.draft)`: `src/components/Home.astro:33`, `src/pages/writing/index.astro:6`, `src/pages/writing/[slug].astro:7`, `src/pages/sitemap.xml.ts:8`, `src/pages/llms.txt.ts:10`. The home page shows the newest six (`src/components/Home.astro:35`).
3. `PostList.astro` renders the list rows plus one `<dialog class="post-sheet">` per post containing `<Article>`; its script (`src/components/PostList.astro:33-108`) opens the dialog with `slideUp` and pushes `/writing/<slug>/`.
4. `Article.astro` renders the body via `render(post)` and computes reading time at 230 words/min, minimum one minute (`src/components/Article.astro:10-12`).
5. `src/pages/writing/[slug].astro` gives every post a real page with `published` set, which makes `Base.astro` emit `og:type=article` and `article:published_time` (`src/layouts/Base.astro`, `<meta property="og:type">` lines).

### 3c. Site-wide content: `src/site.ts` → every page

`site` (name, role, description, email, socials, timeZone, OG image) is imported by `Base.astro` for
`<title>`, meta tags, the schema.org `Person` JSON-LD, footer and contact rail (`src/layouts/Base.astro:3-46`).
`library`, `bag` and `photos` feed `Home.astro` (`src/components/Home.astro:6`).

`bag` items have their pixel dimensions read **at build time** from the WebP files on disk with
`readFileSync` (`src/components/Home.astro:59-62`). Home's frontmatter does this — and loads posts and
renders every project body — before deciding which sections to show, so a bag image path in
`src/site.ts` that is missing from `public/` breaks the build of **every** page that uses `Home`,
including `/photos/` and `/projects/`.

`timeline`, `about` and `photos` feed `src/pages/about.astro`. `site.timeZone` drives the footer clock
(`src/layouts/Base.astro`, the `<time id="clock">` element and its `is:inline` script), the train's
dawn/day/dusk/night phase (`src/components/TrainBanner.astro:43-48`) and the Terminus clock
(`src/components/Terminus.astro:9`).

## 4. External services, config, env vars

- **Env vars: none.** No `import.meta.env` or `process.env` anywhere in `src/` or `astro.config.mjs` (grep). `.gitignore` lists `.env` only as a default.
- **Astro config:** only `site: 'https://billalcantara.me'` (`astro.config.mjs`). Pages read it as `Astro.site` (`src/layouts/Base.astro`); endpoints receive it as `site` in their context (`src/pages/sitemap.xml.ts:6`, `src/pages/llms.txt.ts:7`).
- **GitHub Pages + Actions:** build job (`npm ci`, `npm run build`, upload `dist`) then a separate deploy job; needs Pages enabled with `pages: write` and `id-token: write` (`.github/workflows/deploy.yml`).
- **CI Node version:** the workflow asks for `node-version: 22`. `actions/setup-node` uses a cached 22.x if the runner has one rather than always fetching the newest patch; the audited CI run got 22.23.5, which satisfies `engines`. Pin `22.23.4` or set `check-latest: true` if that ever matters.
- **Custom domain:** `CNAME` → `billalcantara.me`.
- **Google Fonts** (runtime, from the browser): Caveat, Fira Code, Fira Sans, Inter Tight, Limelight, Lora, Literata, Special Elite (`src/layouts/Base.astro`, `<link rel="stylesheet" href="https://fonts.googleapis.com/...">`).
- **Google Search Console:** `public/google9a65cb020fd4f2ce.html`; the commit that added it says removing it unverifies the site (git log: "Google Search Console verification file (keep it...)").
- **Browser storage:** `localStorage['theme']` (`src/layouts/Base.astro:81-88` read, `:158-162` write).
- **Debug query param:** `?dawn|day|dusk|night` forces the train's phase (`src/components/TrainBanner.astro:44`).
- **Share card caching:** `site.image` (`/og-v2.jpg`) must be renamed when changed, because link previews cache by URL (`src/site.ts:11-13`).

## 5. Conventions

These are the usual patterns, not rules every file follows.

**Naming.** Components and layouts are PascalCase `.astro` (`src/components/PostList.astro`); routes are
lowercase, with `[slug]` for dynamic routes and `name.ext.ts` for non-HTML endpoints
(`src/pages/sitemap.xml.ts`); content files are kebab-case slugs that become the URL id
(`src/content/projects/energy-anatomy.md` → `/projects/energy-anatomy/`). Code identifiers are mostly short
camelCase words, often domain metaphors (`turnIn`, `develop`, `lift` in `src/motion.ts`); tuning
constants in the canvas scenes are UPPER_CASE (`CELL`, `CHASE` in `src/components/TrainBanner.astro`).
CSS classes are plain lowercase words, scoped per component (`.sheet`, `.exhibit`, `.timetable`), with
site-wide styles in one `<style is:global>` block in `src/layouts/Base.astro`. Example — `src/motion.ts`:

```ts
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
...
export const turnIn: Motion = { frames: [...], options: { duration: 750, easing: 'cubic-bezier(0.3, 0.8, 0.3, 1)' } };
```

**Comments.** Most files open with a plain-English comment saying what the file is and why, often
referencing the detective/train theme (`src/motion.ts`, `src/pages/sitemap.xml.ts`,
`src/components/TrainBanner.astro`); some open straight into imports with the comment just below
(`src/components/Home.astro`). Non-obvious lines get an inline "why". Example — `src/pages/sitemap.xml.ts:1-2`:
"The sitemap: every page, built from the same collections as the pages themselves, so new projects and posts are listed without editing this file."

**Error handling.** Minimal and deliberate: validation happens at build time through Zod schemas
(`src/content.config.ts`); at runtime, failures that don't matter are swallowed explicitly, and DOM
lookups use non-null `!` assertions on elements the same component rendered. Example — `src/layouts/Base.astro:81-88`
(inline theme script):

```js
try {
  const saved = localStorage.getItem('theme');
  ...
} catch {}
```

and `src/pages/about.astro:155`: `cardVideo.play().catch(() => {}); // a blocked autoplay just leaves the still`.
Optional sections guard with `if (teamLink) { ... }` because one script serves several pages (`src/components/Home.astro:322-323`).

**Logging.** None in the code: there is no `console.*` call anywhere in `src/` (grep). The only log
output is Astro's and Vite's during builds.

**Test style.** No tests exist (see §1). The closest thing is the build's schema validation and the
`?night`-style query param for eyeballing the train scenes (`src/components/TrainBanner.astro:44`).

**Accessibility / motion.** Most motion checks `prefers-reduced-motion`: `calm()` in `src/motion.ts:6`,
the `calm` flag in `src/components/TrainBanner.astro:35`, and `@media (prefers-reduced-motion: reduce)`
blocks throughout `src/pages/about.astro` styles. Not all of it: the banner's "Pull the whistle" hint
still transitions opacity and color (`src/components/TrainBanner.astro:575`). Decorative canvases are
`aria-hidden` (`src/components/Terminus.astro:9`, the banner canvas in `src/components/TrainBanner.astro`).

**Folder layout.** Standard Astro: `src/pages` (routes), `src/layouts`, `src/components`, `src/content`
(collections), `public` (static files, grouped by section: `public/bag/`, `public/library/`,
`public/projects/`, `public/photos/`, `public/about/`). Content is split between `src/site.ts` (short
facts and lists), Markdown (`src/content/projects/`, `src/content/writing/`, `src/about.md`) and a little
inline in `src/components/Home.astro` (intro, Lakad team). `README.md` documents where to edit most of it,
but its table says projects live in `src/site.ts`; they live in `src/content/projects/*.md`.

**Styling and scripts.** Plain scoped `<style>` blocks per component, global tokens as CSS custom
properties with a `[data-theme='dark']` override (`src/layouts/Base.astro`, `<style is:global>` `:root`). No
CSS framework. Client JS lives in `<script>` blocks in the same `.astro` file (bundled by Astro).
`is:inline` scripts are used where code must run before paint (`src/layouts/Base.astro:81` theme,
`src/pages/about.astro:46-52` booking reveal) and also for Base's end-of-body script that runs the footer
clock, contact rail, theme button and flashlight (`src/layouts/Base.astro:142`).

**Commits.** `Area: what changed, in a sentence` — e.g. `Contact: add the X link and its icon after LinkedIn`
(git log). Note this differs from the `feat:`/`fix:` prefixes in the global agent instructions.

## 6. Risky zones

- **No tests at all** (§1), and the type check fails with one error (§1). Everything below is guarded only by a successful build.
- **`src/components/Home.astro` — 1182 lines**: a 359-line client script (lines 315-673) and ~500 lines of CSS in one file, serving three page types (`/`, `/projects/`, `/photos/`) plus every `/projects/<slug>/`. The script assumes elements exist per page and guards some but not all: e.g. `document.querySelector<HTMLElement>('[data-base]')!` (`src/components/Home.astro:591`) relies on the marker always rendered at line 82; a refactor that drops a section risks a runtime null error with no test to catch it.
- **History/URL logic for sheets** is written twice with the same shape: projects (`src/components/Home.astro:586-634`) and posts (`src/components/PostList.astro:33-108`). Back/Forward, direct-link and modifier-click paths are easy to break and have no automated tests; a browser test suite (e.g. Playwright) could cover them.
- **Project deep links need JavaScript** to show the write-up (§3a step 6), which matters for no-JS readers and some crawlers.
- **Canvas scenes** — `src/components/TrainBanner.astro` (581 lines) and `src/components/Terminus.astro` (291 lines) — are long hand-tuned procedural drawing code with many magic numbers. Both import `src/noise.ts` and `site` (for the time zone) and nothing else.
- **`src/pages/about.astro` — 557 lines**: word-by-word typing, a timed "booking" reveal coordinated between an inline script and a module script via a CSS class and a custom `booked` event, SVG string drawing with `ResizeObserver` (`src/pages/about.astro:197-290`). The 26 ms-per-word timing is duplicated between JS (`src/pages/about.astro:288`) and CSS (`src/pages/about.astro:456`).
- **Build-time file reads**: `readFileSync('public' + src)` in `src/components/Home.astro:60` couples `src/site.ts` paths to files on disk and to the WebP VP8X header layout; a missing file fails every `Home` page's build, and a non-VP8X image silently gets no size.
- **Cross-file string coupling** with no type link: `timeline[].entries[].project` in `src/site.ts` must equal a project file name. If it doesn't, About's `fileOf` silently drops the project details, and the case file disappears entirely only if the entry has no event photos either (`src/pages/about.astro:13-19`). Event photos are used by path directly; a photo missing from `photos[]` still shows, just with an empty caption. `llms.txt` finds awards by the literal heading `'Recognition'` (`src/pages/llms.txt.ts:12`).
- **Hard-coded duplicates**: the page list appears in `src/layouts/Base.astro` (`links`, which also has Resume) and again in `src/pages/sitemap.xml.ts:10` (which also has `/`); the portrait path is in `src/site.ts:62` (`about.photo`) and hard-coded again in Base.astro's JSON-LD (`/about/portrait.webp`).
- **Dependencies** are shallow, with no cycles: pages → `Base` / `Home` / `PostList` / `Article` → `site.ts`, `motion.ts`, `noise.ts`. `PostList` imports `Article` (`src/components/PostList.astro:6`), one way; `src/pages/writing/index.astro` uses `PostList` and `src/pages/writing/[slug].astro` uses `Article` directly.

## 7. UNSURE

- UNSURE: `src/site.ts:169` has `TODO(Bill): the notes are first guesses; correct them.` above `bag`. Whether the notes are accurate can't be checked from the repo.
- UNSURE: `.claude/launch.json` is local-only (`.gitignore`: `.claude/`), so it is not part of the repo and won't exist in a fresh clone or worktree. Not inspected.
- UNSURE: the `astro check` result in §1 comes from the audit's isolated run; it was not re-run in this checkout because that needs packages this repo doesn't install.
- UNSURE: line numbers are for `2df5eb7` and were re-checked with grep, but ranges in the largest files (Home, TrainBanner, about) can drift by a line or two after any edit.
