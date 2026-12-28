# Styleframe documentation site

This directory contains the Styleframe documentation site, styleframe.dev. It runs on the same setup as the Open Components site: [Docus](https://docus.dev) renders the Markdown in `content/docs/`, on top of the `@uxfront/layer-ui` and `@uxfront/layer-docs` layers. An AI agent working here should understand the site's structure, formatting conventions and content patterns, so the pages it writes or changes are indistinguishable from the existing ones.

## How the site is built

- **Docus only on the docs and the changelog.** `app/app.vue` mounts Docus's shell (header, sidebar, search) on `/docs/**` and `/changelog/**`. Every other page brings its own layout, built from the UXFront kit (`@uxfront/ui`, `@uxfront/scene`).
- **URLs come from `app/constants/sections.ts`.** `content.config.ts` replaces Docus's `docs` collection with one source per folder, so `03.design-tokens/06.colors.md` is served at `/docs/theme/design-tokens/colors`. Keep the collection name `docs`: Docus's pages, `server/lib/docs.ts` and the sitemap query it. `modules/nonRouteCategories.ts` gives each page a `stem` from its file with its section in front (`docsStem()`), since Nuxt Content orders the sidebar and the previous and next links by stem.
- **Category folders aren't in the URL.** A folder whose `.navigation.yml` sets `route: false`, like `04.elements/02.base/`, is a sidebar group only: `modules/nonRouteCategories.ts` drops it from its pages' paths, and `app/utils/foldNonRouteCategories.ts` groups the sidebar by it again.
- **Sections are tabs below the header.** `useDocsSections()` turns the navigation into Getting Started, API Reference and Theme's three sub-sections (Design Tokens, Elements, Utilities), and the overrides of Docus's `AppHeaderBottom`, `AppHeaderBody` (the header's menu on smaller screens), `DocsAsideLeftBody` and `DocsAsideMobileBar` show them.
- **The docs page is Docus's, with one change.** `app/pages/[[lang]]/[...slug].vue` builds "Edit this page" from the page's file (`docsSourceStem()`), not its section-prefixed `stem`.
- **The header and page menu are ours.** `docsTheme.headerLinks` in `app/app.config.ts` lists the Docs and Changelog links, which `@uxfront/layer-docs` shows in the header (`AppHeaderLinks`), and `DocsPageHeaderLinks.vue` leaves out Docus's MCP items, since the static site serves no MCP server. Shared URLs live in `app/data/site.ts`.
- **The framework switcher comes from `@uxfront/layer-docs`.** `docsTheme.frameworks` in `app/app.config.ts` lists React, Vanilla (`other`) and Vue, which are the slot names `::framework-switcher` blocks use.
- **The product and legal pages** (`/pro`, `/pricing`, `/scanner`, `/figma`, `/license`, `/privacy`, `/terms`, `/cookies`) are Vue pages in `app/pages/`, built from the UXFront kit and the site's header, footer and sections in `app/components/site/`. The legal pages render their Markdown from `content/legal/` word for word. `app/components/app/AppFooterLeft.vue` gives the docs footer the same legal links and credit.
- **The homepage** (`app/pages/index.vue`) keeps main's homepage in the UXFront style: one chapter per section. The hero and the finale draw formations from the catalog: `tokens`, with a button that re-themes it, and `corridor`. The scene needs one formation per section. A chapter with a code sample, an image or a video holds the catalog's `outline`, with `lines: true` for code, `device()`, from `app/lib/formations/`, holds the fluid section, and the catalog's `empty()` every other section. `outline` gathers the particles around the chapter's code panel or medium (its `[data-outline]` element) as it scrolls in, and the code or medium fades in once the engine has moved every particle in, over the start of the section's hold. The formation writes the gather on the element as `data-gather` and the fade as `--ux-reveal`, which `UxSplit` applies once the scene is drawing with motion on. `UxSplit` holds its formation from an inner stage (`data-stage`) that starts 15vh above the section, so the code is in by the time the section's top is 30% down the screen. The particles keep to the element by the page's own scroll, so the outline's position never lags it. `device()` draws a device that grows from a phone to a desktop as the fluid section scrolls by, and `empty()` draws nothing. The product pages do the same. A chapter with a code sample or a picture is a `UxSplit`, which shows it beside the copy (its `aside` slot), and stacks them on the screens the scene stacks (`STACKED_QUERY`). The config section's features are `SiteFeatures`, below the split and outside any stage. The fluid section is a `UxSplit` with `align="center"`, and nothing beside it. Its code samples live in `content/home/`, a data collection, so Nuxt Content highlights them when the site is built and the page ships no highlighter. The AI chapter's waitlist (`SiteWaitlist.vue`) signs people up to the Loops group `ai`, at most once a minute per browser.
- **Unknown routes** get the UXFront error page, `app/error.vue`, which replaces Docus's.
- **The first paint.** The UXFront pages inline every style they render, and `@uxfront/layer-ui` loads the entry stylesheet, and the chunk stylesheets the docs make the build write, after their first paint. It loads the web fonts then too, from `/_nuxt/fonts/`, where `@nuxt/fonts` 1.x writes them. So the docs depend on the `@nuxt/fonts` range layer-ui names themselves, in `catalogs.docs`, and `test/fonts.build.test.ts` checks that no web font is left in the head.
- **The changelog** is `content/changelog/<version>.md`, rendered by `app/pages/changelog/`. `nuxt.config.ts` lists every entry for prerendering, since the crawler skips links like `/changelog/3.9.0`.
- **Agents and SEO.** Docus writes `llms.txt`, `llms-full.txt` and the social cards, and `server/middleware/raw-markdown.ts` serves each page's source at `/raw/<path>.md`. The homepage and the product pages are Vue pages, so their text for agents lives in `content/landing/`, one Markdown file per page that says what the page says: change both together. With the legal pages they make the `landing` collection, which `llms.txt` lists under "Landing", as on main. `server/routes/sitemap.xml.get.ts` lists the site's own pages from `server/lib/pages.ts`, then the docs and the changelog.
- **The head of every page.** The homepage and the product and legal pages call `useSiteHead()` (`app/composables/useSiteHead.ts`), in place of the layer's `useUxHead()`. It sets what `useUxHead()` sets, plus the Twitter title and description, and their structured data from `app/utils/structuredData.ts`: on the homepage, one graph with the `WebSite`, the `Organization` that publishes it (UXFront is its parent) and the `SoftwareSourceCode`. Every other page is a `WebPage` of the site. The docs and changelog pages call `useDocsHead()` in place of Docus's `useSeo()`, for a `TechArticle` and a `BreadcrumbList` whose items are all pages. Don't add a `SoftwareApplication`: Google's Rich Results Test reports it as an error without `offers` or `aggregateRating`.
- **Dates come from Git.** `modules/gitDates.ts` reads the last commit that changed each file in `content/` and `app/pages/` when the site is built. The sitemap's `<lastmod>` and a docs page's `dateModified` use them. A new product page lists its files in `server/lib/pages.ts`. A shallow clone has no history to read, so the build warns and leaves the dates out: fetch the whole history before it builds (`git fetch --unshallow`).
- **Crawlers.** `robots` in `nuxt.config.ts` names the AI crawlers, each allowed in, beside Docus's group for every crawler. Nothing is disallowed: a crawler that may not fetch a page can't read its `noindex`, and can still index it from links. Pages that stay out of search results send `X-Robots-Tag: noindex` instead. The `/raw/` copies do (`routeRules`), and so does every host of the Worker but production. `modules/workersRedirects.ts` puts host rules at the start of the Cloudflare build's `_headers`, since `routeRules` match paths only. Every `workers.dev` host gets `noindex`, and so does every custom-domain Preview, like `<branch>.styleframe.dev`, which Cloudflare leaves indexable. Then `www.styleframe.dev` and the apex are detached again. Cloudflare applies the rules in file order, so keep the detaches after the rules they undo, and the whole block before the path rules. A new production host on this Worker needs a detach of its own. Storybook and the playground send `noindex` from their own `public/_headers`.
- **Styling.** Docus's pages use Tailwind and Nuxt UI, with the brand teal in `app/app.css`. The site's UXFront pages use scoped CSS on the kit's `--ux-*` tokens: that's the owner's exception to "All apps must use Styleframe for styling" (`.claude/rules/apps.md`), until UXFront itself moves to Styleframe. One unscoped rule, in `app/app.vue`, removes the arrow from the kit's `UxTraits` cards.

### Commands

Run them from `apps/docs/`:

- `pnpm build` runs `nuxt generate` and writes the static site to `.output/public`.
- `pnpm test` runs the unit tests, and `pnpm test:build` checks the built site: every prerendered page has a 1200 × 630 social card, and the product and legal pages keep main's titles, links and Markdown copies (`test/pages.build.test.ts`).
- `pnpm check:seo` reads the built site as a crawler does, with the shared `@uxfront/site-checks` checker and the rules in `site-checks.config.mjs`. It checks that the sitemap lists exactly the indexable pages, each with a `<lastmod>`, and each page has the title, description, canonical URL, one `<h1>`, Open Graph and Twitter tags and structured data that search needs. It checks `robots.txt` and `llms.txt` too. It prints each rule it ran with the problems it found, then how many pages it checked, and exits 1 on any problem. CI runs it after `test:build`.
- `pnpm typecheck` checks the app's types. It leaves out errors inside Docus's own files, as Open Components does.
- `pnpm lighthouse` runs Lighthouse on the built homepage (`lighthouserc.mjs`, which takes its thresholds from the `@uxfront/site-checks` preset) and fails below 0.95 in any category. It slows the CPU by Lighthouse's default 4x, so a fast machine scores higher than GitHub's runners do. The nightly `Lighthouse` workflow (`.github/workflows/lighthouse.yml`) runs `node scripts/lighthouse-ci.mjs` on the docs build instead, when `main` changed since its last audit. The script reads the machine's CPU benchmark first and sets the slowdown from it, so GitHub's runners all emulate about the same phone. That holds across GitHub's runners only. Another kind of CPU, like a Mac's Apple Silicon, still scores much higher at the same multiplier, so only the nightly workflow's score counts.
- If a build fails with 500s on `/raw/…` pages after a change to how pages are parsed (like the stems in `modules/nonRouteCategories.ts`), delete `.data/`. Nuxt Content caches parsed pages there by their content, so the cache keeps the old stems.
- After a change to the site's app, beyond its content, compare the built site with `main`'s: the same URLs, `llms.txt` and the `/raw/*.md` copies included, a width and height on every image, and the same order in the sidebar and the previous and next links. Each of these broke before.

## Directory structure

```
content/docs/
├── 01.getting-started/     # Introduction, installation, guides, comparisons, licensing
├── 02.api/                 # Core API reference (variables, selectors, utilities, recipes, etc.)
├── 03.design-tokens/       # Color, spacing, typography, scale, breakpoint tokens
├── 04.elements/            # HTML element base styles, in category folders (base, typography, …)
├── 06.utilities/           # Utility categories (spacing, layout, typography, etc.)
├── 07.modifiers/           # Pseudo-state, form-state, aria, structural, etc.
├── 08.tooling/             # CLI, scanner and agents
├── 09.integrations/        # DTCG, Figma plugin, Storybook
└── 10.migration/           # Migrating from other tools
content/changelog/          # One release per file, at /changelog/<version>
content/legal/              # The legal pages, at /license, /privacy, /terms and /cookies
content/landing/            # The homepage and product pages in Markdown, for llms.txt and /raw/<page>.md
content/home/               # The homepage's code samples, highlighted at build time
```

**Navigation sections:** The docs site groups these folders into three top-level navigation sections (see `apps/docs/app/constants/sections.ts`):

- **Getting Started:** `01.getting-started/`, with `08.tooling/`, `09.integrations/` and `10.migration/` below it
- **API Reference:** `02.api/`
- **Theme:** `03.design-tokens/`, `04.elements/`, `06.utilities/` and `07.modifiers/`, shown as three tabs: Design Tokens, Elements and Utilities (with Modifiers)

The component recipe pages, once `05.components/`, moved to Inkline's docs with `@inkline/theme` in `@styleframe/theme` 4.0.0. The `routeRules` in `nuxt.config.ts` redirect each former page, `/docs/theme/components/<slug>`, to its page at `https://inkline.io/docs/react/recipes/<slug>` with its own 301, and `test/component-redirects.build.test.ts` checks them.

**Numbering convention:** Directories and files use `NN.` prefixes for ordering, like `01.introduction.md` and `06.colors.md`. Index files use `00.index.md`. Subdirectories follow the same pattern.

---

## Frontmatter format

Every page starts with YAML frontmatter:

```yaml
---
title: Page Title
description: A brief description of the page content.
navigation:
    icon: i-lucide-icon-name
---
```

- `title`: the page's title (required). The page renders it as its H1, so don't put an H1 in the body.
- `description`: a brief description (required). Used for SEO and page previews. Keep it between 70 and 160 characters and unique across the site, since `pnpm check:seo` fails the gate on a description that's shorter, longer or shared with another page. A page that sets `seo.description` is checked on that instead.
- `navigation.icon`: a Lucide icon identifier (optional). Format: `i-lucide-<icon-name>`.

---

## Page types

Every page follows the outline for its page type in [`DOCS.md`](https://github.com/uxfront-com/.github/blob/main/DOCS.md), the docs structure every UXFront site shares. It gives each page type how it opens and its `##` headings, in order, and one name for each section the sites share. So a page opens with a paragraph that says what the feature lets you do. It has no Overview, "Why use…?" or "Best practices" section, and each of their points goes in the section it's about.

This table gives each page its type. The first row that matches a page's path, from the repository's root, decides it, and the structure check reads it:

| Path | Page type | Note |
| --- | --- | --- |
| `apps/docs/content/docs/01.getting-started/01.introduction.md` | Introduction | |
| `apps/docs/content/docs/01.getting-started/02.installation.md` | Installation | |
| `apps/docs/content/docs/01.getting-started/02.installation/**` | Installation | |
| `apps/docs/content/docs/01.getting-started/03.guides.md` | Index | |
| `apps/docs/content/docs/01.getting-started/03.guides/**` | Guide | |
| `apps/docs/content/docs/01.getting-started/06.comparisons.md` | Index | |
| `apps/docs/content/docs/01.getting-started/**` | Concept | The comparisons and licensing |
| `apps/docs/content/docs/02.api/**` | Concept | |
| `apps/docs/content/docs/{03.design-tokens,04.elements,06.utilities,07.modifiers}/00.index.md` | Concept | Each section's first page |
| `apps/docs/content/docs/03.design-tokens/09.fluid-design/**` | Concept | |
| `apps/docs/content/docs/{03.design-tokens,04.elements,06.utilities,07.modifiers}/**` | Reference | |
| `apps/docs/content/docs/08.tooling/01.cli.md` | Reference | |
| `apps/docs/content/docs/{08.tooling,09.integrations}/**` | Concept | |
| `apps/docs/content/docs/10.migration/**` | Guide | |
| `apps/docs/content/changelog/*.md` | Changelog entry | |
| `apps/docs/content/{home,landing,legal}/**` | skip | The homepage's code, the landing pages' Markdown copies and the legal text |
| `README.md` | skip | Opens with a centered HTML logo and title, which the structure check can't read yet |
| `engine/styleframe/README.md` | skip | Opens with a centered HTML logo and title, which the structure check can't read yet |
| `{engine/*,theme,tooling/*}/README.md` | README | The published packages |

Headings are in sentence case. These names keep their capitals in a heading, beside the ones `DOCS.md` lists:

| Proper noun |
| --- |
| Styleframe Pro |
| Styleframe Community |
| MIT License |
| Figma |
| Storybook |
| Tailwind CSS |
| Tailwind |
| Vanilla Extract |

### Heading levels

- **H1 (`#`):** never in the page's body. The title comes from the front matter.
- **H2 (`##`):** the outline's sections, and the page's topics, like a composable's name (`` ## `useColorDesignTokens` ``).
- **H3 (`###`):** the parts of an H2 section, like "Default values" or "Creating custom tokens".
- **H4 (`####`):** rare. `::steps{level="4"}` blocks use it.

---

## Code examples

### Tabbed code blocks

The primary pattern for code examples uses tabs with Code, Output and, optionally, Usage:

```markdown
::tabs
:::tabs-item{icon="i-lucide-code" label="Code"}

\`\`\`ts [styleframe.config.ts]
import { styleframe } from "styleframe";
// code here
export default s;
\`\`\`

:::
:::tabs-item{icon="i-lucide-file-input" label="Output"}

\`\`\`css [styleframe/index.css]
:root {
    --color--primary: #006cff;
}
\`\`\`

:::
:::tabs-item{icon="i-lucide-layout" label="Usage"}

\`\`\`html
<div class="_background-color:primary">Content</div>
\`\`\`

:::
::
```

**Key rules:**
- Code blocks include file path labels in square brackets: `` ```ts [styleframe.config.ts] ```, `` ```css [styleframe/index.css] ```.
- The Code tab shows TypeScript (the Styleframe config). The Output tab shows the generated CSS. The Usage tab shows HTML with utility classes.
- Use `"styleframe"` for core imports and `"@styleframe/theme"` for theme composables.
- Always end config files with `export default s;`.
- Use 4-space indentation inside CSS output blocks.

### Inline code

- Use backticks for: variable names (`` `colorPrimary` ``), CSS properties (`` `--color--primary` ``), function names (`` `useColorDesignTokens()` ``), class names (`` `_margin:md` ``), values (`` `'1rem'` ``).

---

## Special components

### Tips

```markdown
::tip
**Pro tip:** Description of helpful advice here.
::
```

### Notes

```markdown
::note
**Good to know:** Informational content here.
::
```

### Steps

```markdown
::steps{level="4"}

#### Step Title
Step content here.

#### Another Step
More content.

::
```

### Story previews (Storybook demos)

```markdown
::story-preview
---
story: theme-elements-body--default
panel: true
---
::
```

### Inkline examples (component demos)

```markdown
::inkline-example
---
example: src/components/button/examples/ButtonVariantSolid
title: Solid button
controls: true
---
::
```

Embeds one example from its target's own Inkline preview, `https://<target>.preview.inkline.io`, by its URL alone. The frame exchanges its height and color mode with that origin only. The docs take no package dependency on Inkline. Its props:

- `example`: the full Inkline example id.
- `title`: the frame's accessible name. Required.
- `controls`: draws the example's controls below it. Defaults to `false`.
- `target`: the framework the preview renders. Defaults to `vue`.
- `height`: a fixed height in pixels. Without it, the frame takes the height of its content.

The frame loads when it comes near the viewport, starts in the page's color mode and follows later mode changes without reloading. No page uses it since the component pages moved to Inkline's docs, and the element pages keep `::story-preview`.

### Accordion (FAQ)

```markdown
::accordion

:::accordion-item{label="Question text here?" icon="i-lucide-circle-help"}
Answer text here.
:::

:::accordion-item{label="Another question?" icon="i-lucide-circle-help"}
Another answer.
:::

::
```

---

## Content patterns by section type

### API pages (`02.api/`)

Document core Styleframe methods. Each method gets an H2 heading with the function signature. Show tabbed Code/Output examples for each. Include a "Naming convention" or similar subsection when the method has naming rules.

### Design token pages (`03.design-tokens/`)

Document `@styleframe/theme` composables. Each composable, like `useColorDesignTokens` or `useColorLevelDesignTokens`, gets its own H2 section. Show:
1. Default usage with tabbed Code/Output
2. Custom values variant
3. Extending defaults variant

Include default value tables and tips about `as const` usage.

### Utility pages (`06.utilities/`)

Document utility composables. Show:
1. Basic usage with the utility creator function
2. Directional variants, like those for spacing and borders, in a reference table
3. Modifier integration, like hover and focus
4. HTML Usage tab with class name examples

Class name format: `_property-name:value`, like `_margin:sm`, with modifier prefix: `_hover:margin:sm`.

### Modifier pages (`07.modifiers/`)

Document modifier composables. Each modifier gets its own H2 with tabbed Code/Output/Usage. Include:
1. Individual modifier functions, like `useHoverModifier`
2. The batch function, like `usePseudoStateModifiers`
3. CSS selector mapping table
4. Combined modifier examples

---

## Cross-references

Use relative paths starting with `/docs/`:

```markdown
[Learn more about variables](/docs/api/variables)
[See the recipes API](/docs/api/recipes)
```

Do NOT invent cross-references. Only link to pages that exist in the directory structure.

---

## What every example needs

Each page's outline comes from [Page types](#page-types), and its sentences from the `writing-voice` skill. These rules are only Styleframe's, for the examples a page shows:

1. **Every code example is syntactically correct** and uses real Styleframe APIs.
2. **Show the code and its output.** Pair the TypeScript config with the CSS it generates.
3. **Use `as const`** on value objects in every composable example.
4. **Include the full import chain.** Show every import a code block needs at its top.
5. **Keep descriptions grounded in the source code.** Don't invent behaviors, parameters or return values.
6. **Use semantic color and token names** in examples, like `primary` and `secondary`, not `blue` or `gray`.
7. **Keep `export default s;`** at the end of every `styleframe.config.ts` example.
8. **Use 4-space indentation** in CSS output blocks, to match the existing pages.
