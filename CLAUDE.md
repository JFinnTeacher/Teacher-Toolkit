# Teacher Toolkit — Claude Context

## What this project is
A GitHub Pages site of browser-based tools and subject resources for classroom use.
Live at: https://www.practical-teacher.com/
Repo: https://github.com/JFinnTeacher/Teacher-Toolkit

Target users: teachers (primarily the owner). Tools must work reliably in a classroom
context — fast, offline-tolerant, no login, no cloud dependency.

## Stack
- Plain HTML + vanilla JS (ES modules) + CSS
- Tailwind CSS via CDN — no build step, no npm
- No frameworks, no bundler, no backend
- All data stays in the browser (localStorage where needed)

## Project structure
```
index.html              # Landing page
assets/
  css/base.css          # Shared design tokens — edit here to restyle everything
  data/                 # JSON data files for JS-rendered pages
  js/
    site.js             # Global helpers + nav
    timer.js
    lollypopQuestions.js
    studentList.js
    feedbackGenerator.js
    vonNeumann.js       # Simulator script for the Von Neumann content page
    turingMachine.js    # Simulator script for the Turing machine content page
    resistorColourCode.js # Simulator script for the resistor colour code page (Engineering)
    spreadsheetAnonymiser.js
    vendor/             # Vendored third-party libraries (ExcelJS, JSZip); see vendor/README.md
tools/                  # One HTML file per tool
content/
  engineering/
  computer-science/
_briefs/                # Content briefs (not served by GitHub Pages)
  assets/               # Images referenced in briefs
  done/                 # Completed briefs, archived after merge
```

## Homepage layout
`index.html` is built for both audiences, because teachers share resource links with
students. After a short intro, two side-by-side panels:
- **Subject resources** (`#resources`, left, "For students & teachers"): one collapsible
  group per subject (Computer Science, Engineering)
- **Teacher tools** (`#tools`, right, "For teachers"): collapsible Classroom and Admin
  groups, plus the data-stays-in-browser note, the class-lists button (`#class-lists`) and the saved count
  (`#classlist-count`, filled in by `site.js`)

Each group is a `<details class="tt-collapse">`, **closed by default**. Inside: **at most 3
featured items**, then a "View all … →" link to the subject index or tool hub page, which
holds the full list. This keeps the homepage the same size as content grows. When adding a
resource or tool, always add it to its subject index or hub page; only put it on the homepage
if it should replace one of the 3 featured items (default: newest replaces oldest).

Keep the `#resources`, `#tools` and `#class-lists` anchors: other pages link to them.

## Existing tools
- **Countdown Timer** — presets, custom durations, progress ring, chime, localStorage
- **Lollypop Questions** — random responder/questioner pairs, refusal tracking
- **Student Questioning List** — roster upload, cold-call randomiser, history log
- **Feedback Generator** — CSV upload (students + comment bank), generates comments, download as CSV
- **Spreadsheet Anonymiser** (Admin, also linked from the CS index under General for students)
  — replaces names and personal details in .xlsx/.xlsm/.csv files, consistently across files;
  numbered labels or made-up names; optional key file. Stores nothing: data is wiped on
  `pagehide`. Uses the vendored ExcelJS and JSZip in `assets/js/vendor/`; page CSS scoped under `.sa`

## Computer Science content
`content/computer-science/index.html` is the full list. It uses the same collapsible
`<details class="tt-collapse">` groups as the homepage, one per topic, closed by default,
each listing **every** resource in that topic as a row (no 3-item limit here). Current
topics: **Computer Systems**, **Algorithms**, **General**. A new topic = a new `<details>`
group; no filter buttons or JS to update.
- **Useful Links** (`useful-links.html`, topic General) — JSON-driven link library (see below)
- **Von Neumann Architecture Simulator** (`von-neumann-architecture.html`, topic
  Computer Systems) — interactive CPU simulator (fetch-decode-execute, bus animation, editable
  16-cell memory, sample programs) plus revision notes and exam-style questions. Script in
  `assets/js/vonNeumann.js`; page-specific CSS in a `<style>` block scoped under `.vn`,
  using only `base.css` tokens so light/dark both work
- **Turing Machine Simulator** (`turing-machine.html`, topic Computer Systems) — tape +
  read/write head, state transition diagram builder and table (kept in sync), step through
  read/write/move/update, plus revision notes and exam-style questions. Script in
  `assets/js/turingMachine.js`; page CSS scoped under `.tm` (same pattern as `.vn`)
- **Searches & Ordering in Python** (`searches-ordering-python.html`, topic Algorithms)
  — placeholder page, intro only; its CS index row carries an "In development" pill. Remove that
  pill once real content is added

### Adding a user-supplied interactive page
When the owner provides a finished single-file HTML resource, they drop it in
`_briefs/assets/`. Restyle it into the site shell (sheet frame, nav, title block, cookie
banner, shared `tailwind.config`), move its JS to `assets/js/<name>.js`, scope its CSS under
a page class, replace hardcoded colours with `base.css` tokens, add a row to its topic on the CS index (and the homepage if featured), then
delete the original from `_briefs/assets/`.

### Simulator version records
Simulators come from the owner's Simulators repo (github.com/JFinnTeacher/Simulators). Each
source file starts with a `SIMULATOR VERSION RECORD` comment. Keep that comment at the top of
the site page (after `<!doctype html>`), and put the version and date in the title block's Rev
cell (e.g. `1.0 · 9 Dec 2026`) instead of the source's version footer. When a newer version
arrives in `_briefs/assets/`, compare its Version with the site page's comment, apply every
change listed since then (diffing against the previous source in git history is the quickest
way to find them), copy the Version, Last updated and history lines across, then delete the
source file from `_briefs/assets/`. Restyling does not change the version number.

## Engineering content
`content/engineering/index.html` uses the same collapsible topic groups as the CS index.
Current topics: **Electronics**.
- **Resistor Colour Code Simulator** (`resistor-colour-code.html`, topic Electronics, JC) —
  4-band and 5-band resistors both ways (colours → value, value → colours), one band per Step,
  colour code table, tolerance, preferred values, revision notes and exam-style questions.
  Script in `assets/js/resistorColourCode.js`; page CSS scoped under `.rc`. Band, body and lead
  colours stay as real-world colours (it's a physical component); all UI uses `base.css` tokens

## Design conventions
Visual direction: **"drawing sheet"** — a technical/blueprint aesthetic. Light theme
is a pale "whiteprint" (blue-tinted paper, blue linework); dark theme is a true
blueprint (deep blue ground, white/cyan linework). Accent is a single "redline" red,
used the way an engineer's red pencil marks up a drawing — sparingly, for
links/CTAs/tags. Don't reintroduce the old blue/orange or `rounded-full` pill look.

- **Typography has three roles, not one face:**
  - Mono (`font-mono`, Cascadia Code/Consolas) — nav, buttons, tags, labels, footer metadata
  - Serif (`font-serif`, Cambria) — page-level H1s and content/lesson headlines only
  - Sans (Inter, default body) — everything else: paragraphs, form labels, tool UI text
- **Colors are CSS variables, not hardcoded hex.** `assets/css/base.css` defines
  `--tt-primary-rgb`, `--tt-ink-rgb`, and `--tt-slate-{50..900}-rgb` as
  space-separated RGB triples (light values in `:root`, dark values under
  `@media (prefers-color-scheme: dark)` and `[data-theme="dark"]`). Every page's
  `tailwind.config` maps `primary`/`accent`/`dark`/`slate` to
  `rgb(var(--tt-...-rgb) / <alpha-value>)`. **Keep the RGB triples space-separated**
  (`183 64 42`, not `183, 64, 42`) — commas silently break Tailwind's
  opacity-modifier syntax and colors fall back to inherited text color with no error.
- **Radius and shadow are centralized too**, via `borderRadius` (`full`, `2xl`,
  `3xl`) and `boxShadow.glow` overrides in the same `tailwind.config` block, so
  `rounded-full` / `shadow-glow` render as the small-radius, flat-shadow look
  sitewide without per-element edits.
- **Shared component classes** in `base.css`: `.tt-surface` (flat bordered panel),
  `.tt-pill` (mono tag chip), `.tt-nav-link` (hairline-underlined link),
  `.tt-frame-corners` (accent corner brackets on hero panels),
  `.tt-section-heading` (mono eyebrow label), `.tt-sheet` / `.tt-ruler-top` /
  `.tt-ruler-left` / `.tt-sheet-corner` / `.tt-sheet-content` (the coordinate-ruler
  page frame), `.tt-title-block` (engineering-drawing-style footer metadata table),
  `.tt-collapse` / `.tt-collapse-icon` (collapsible group on a `<details>`, +/− toggle box).
- **Every page needs the same `tailwind.config` block** (colors, fontFamily,
  borderRadius, boxShadow) in its `<head>` — copy it from an existing page (e.g.
  `tools/timer.html`) rather than writing it from scratch.
- **Every page wraps `<body>` content in the sheet frame** (`.tt-sheet` >
  `.tt-sheet-corner` + `.tt-ruler-top` + `.tt-ruler-left` + `.tt-sheet-content`) and
  ends with a `.tt-title-block` footer. Copy this shell from an existing page rather
  than reconstructing it.
- **Privacy & cookies popup is built by `site.js`** (`initPrivacy`), not per-page markup.
  It opens on first visit as a modal, adds a "Privacy & cookies" link under every
  `.tt-title-block`, and any `[data-privacy-open]` element reopens it. Choices are stored in
  `teacherToolkit:consent`; bump `CONSENT_VERSION` when the notice text changes, so everyone
  is asked again. **Do not add Google Fonts `<link>` tags to pages.** Inter loads only after
  "Accept all" (it sends IP addresses to Google); otherwise the system font is used. Any new
  third-party service or localStorage key must be added to the notice. Don't mention GDPR or call the
  tools "GDPR compliant" (the owner is not a registered data controller): just say that data
  stays in the browser and is never uploaded.
- All pages load Tailwind from CDN + `assets/css/base.css`
- New tools go in `tools/`, new content under `content/<subject>/`
- Use relative paths everywhere (site must work from repo root on GitHub Pages)

## What to preserve
- No build step — keep it zero-config
- No external JS dependencies beyond Tailwind CDN. The one exception is libraries a tool
  cannot work without (ExcelJS, JSZip): these are saved into `assets/js/vendor/`, never
  loaded from a CDN, so no data or IP address goes to a third party
- All processing in the browser — no data leaves the user's machine
- Consistent nav and visual style across all pages

## What to avoid
- Do not introduce npm, a bundler, or a framework
- Do not add cloud sync, accounts, or server-side logic
- Do not break the relative path structure
- Do not use `innerHTML` with unsanitised user input

## Git workflow
- **Working branch is `site-updates`** — all edits go here, never directly to `main`
- Write files to `C:\Users\J Finn\Documents\GitHub\Teacher-Toolkit` (the main repo working directory)
- Do not create Claude worktrees or Claude branches — they are invisible to GitHub Desktop
- Push and merge to `main` are handled by the user via GitHub Desktop
- Never attempt `git push` or `gh pr create` via CLI

## JSON-driven content pages
JSON-driven pages are the exception — only use this pattern when explicitly requested.

The default for all content pages is to generate static HTML directly from the Markdown brief. Do not introduce a JSON data file unless the user specifically asks for one.

When JSON is requested:
- Data file: `assets/data/<page-name>.json`
- Page fetches the JSON via `fetch()` and renders cards/sections with vanilla JS
- The JSON includes `_note`, `_link_schema`, and `_badges` keys as inline documentation — these are ignored by the rendering JS
- These pages require HTTP to run (GitHub Pages serves them correctly; use `python -m http.server 8000` for local testing)

Current JSON-driven pages:
- `content/computer-science/useful-links.html` → `assets/data/useful-links.json`

## Current focus / known gaps
- `content/engineering/` has only one resource so far (resistor colour code) — needs more content
- Class list management currently lives only on the landing page modal
- Header/footer markup is duplicated per page (no build step means no
  shared partial) — copy drift is possible; keep pages in sync by hand when editing
  shared chrome

## Content brief workflow
New content pages are commissioned via Markdown briefs in `_briefs/`.

1. Read the brief file fully before writing any code
2. Generate the content page under `content/<subject>/` following existing page structure
3. Reference images are in `_briefs/assets/`
4. When work is complete and merged, move the brief to `_briefs/done/`

Briefs are for **content pages only** — not new tools. Tools are built interactively.

## How to add a new tool
1. Create `tools/<tool-name>.html` following the structure of an existing tool
2. Add the tool's JS module to `assets/js/<tool-name>.js`
3. Link it from its hub page (`tools/classroom.html` or `tools/admin.html`); add it to the
   homepage Teacher tools panel only as one of the 3 featured items in its group
4. Test locally with `python -m http.server 8000` before pushing
