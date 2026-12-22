# Styleframe

Styleframe is a type-safe, composable CSS-in-TypeScript framework for building design systems. It compiles design tokens, utility classes, component recipes, and themes into CSS, TypeScript runtime code, and type declarations.

Read the [UXFront vision](https://raw.githubusercontent.com/uxfront-com/.github/main/VISION.md) before you plan, build or write docs here. It says how Styleframe, Open Components, Unframework and Inkline fit together, and why anything that names a component, like a component recipe, belongs to Inkline rather than Styleframe.

This file is the entry point for any agent or new contributor. Read it first, then the `AGENTS.md` nearest the code you're changing, which holds what's only about that package.

## Layout

The workspace globs are `config/**`, `apps/**`, `engine/**`, `theme`, `testing/**` and `tooling/**` ([`pnpm-workspace.yaml`](./pnpm-workspace.yaml)). Every published package but the two configs ships only `dist/`, so its build writes there. The configs ship their source files and have no build.

| Path | Package | What it is | Published | Build writes to |
| --- | --- | --- | --- | --- |
| `engine/core` | `@styleframe/core` | The token AST and its factories | Yes | `dist/` |
| `engine/transpiler` | `@styleframe/transpiler` | Turns the AST into CSS, TypeScript and `.d.ts` | Yes | `dist/` |
| `engine/loader` | `@styleframe/loader` | Config and module loading, and the build | Yes | `dist/` |
| `engine/runtime` | `@styleframe/runtime` | The browser runtime that turns recipe options into class names | Yes | `dist/` |
| `engine/scanner` | `@styleframe/scanner` | Finds utility classes in content files | Yes | `dist/` |
| `engine/styleframe` | `styleframe` | The barrel: re-exports the engine and the plugin adapters, and ships the `styleframe` binary | Yes | `dist/` |
| `theme` | `@styleframe/theme` | Token composables, modifiers, utilities and presets | Yes | `dist/` |
| `tooling/cli` | `@styleframe/cli` | The CLI: `init`, `build`, `check`, `inspect`, `dtcg` and `figma` | Yes | `dist/` |
| `tooling/plugin` | `@styleframe/plugin` | The unplugin build integration, one adapter per bundler | Yes | `dist/` |
| `tooling/figma` | `@styleframe/figma` | Figma variable sync through DTCG | Yes | `dist/` |
| `tooling/dtcg` | `@styleframe/dtcg` | W3C DTCG parsing, classification and output | Yes | `dist/` |
| `config/typescript`, `config/vite` | `@styleframe/config-typescript`, `@styleframe/config-vite` | Shared build configs | Yes | Nothing |
| `apps/docs` | `@styleframe/docs` | The docs site, styleframe.dev (Docus on the UXFront layers) | No | `apps/docs/.output/public` |
| `apps/app` | `@styleframe/app` | The customer dashboard (Nuxt and Supabase) | No | `apps/app/.output` |
| `apps/shared` | `@styleframe/app-shared` | A shared Nuxt layer | No | Nothing |
| `apps/playground` | `@styleframe/playground` | The in-browser Styleframe editor | No | `apps/playground/dist` |
| `apps/storybook` | `@styleframe/storybook` | Storybook 10 with Vue 3 | No | `apps/storybook/storybook-static` |
| `tooling/plugin/playground` | `@styleframe/plugin-playground` | A playground for the plugin | No | Nothing |
| `testing/integration` | `@styleframe/testing-integration` | Packs the packages, builds six frameworks' starters after `styleframe init`, then checks the styles of a Vite app in three browsers with Playwright | No | Nothing |
| `testing/benchmark` | `@styleframe/testing-benchmark` | Utility output measured against Tailwind | No | Nothing |

Outside the workspace: `.changeset/` holds the pending changesets, `.github/` the workflows and templates, and `.claude/` the area rules, the API references and the contributor guides listed in [Where to look next](#where-to-look-next).

## Commands

Run every command from the repository's root. Node 22 or later is required (`engines`, and `.node-version` pins 24), and pnpm switches to the version in `packageManager`. Turbo runs `build`, `test` and `typecheck` in every package, and oxlint and oxfmt run from the root.

```bash
pnpm install --frozen-lockfile   # also sets up the pre-commit hook
NODE_ENV=production pnpm build && pnpm --filter @styleframe/testing-integration check:types && pnpm --filter @styleframe/docs test:build && pnpm --filter @styleframe/docs check:seo && pnpm lint && pnpm format:check && pnpm typecheck && pnpm test   # the gate
```

The gate is every job [`ci.yml`](./.github/workflows/ci.yml) runs on a pull request that your machine can run, in CI's order. It builds first, because typecheck and tests resolve the packages through their `dist/`. A few things stay with CI:

- **Integration Tests** runs `pnpm test:integration` on a pull request only when `engine/` or `tooling/` changed. It exits 1 when a framework's starter doesn't build after `styleframe init`. For the rest, its exit code is no evidence today: the suite exits 0 even when its fixture app fails to build or Playwright times out, so read its log ([`testing/integration/AGENTS.md`](./testing/integration/AGENTS.md)).
- **Unit Tests** uploads coverage to Codecov, which doesn't fail the job.
- **Cloudflare Workers Builds** builds the docs (`styleframe`), the playground and Storybook for every pull request, each as a check of its own.
- **Lighthouse** ([`lighthouse.yml`](./.github/workflows/lighthouse.yml)) audits the docs each night, and on pull requests only when that workflow changes.
- CI runs on pull requests to `main` and pushes to `main`, so a pull request to any other branch gets no CI, and the gate is the only check it has.

While you work, run the part you need:

```bash
pnpm build:nodocs                                               # engine, theme and tooling: enough before typecheck or tests
pnpm --filter @styleframe/theme test                            # one package's tests
pnpm --filter @styleframe/theme exec vitest run src/utilities   # a few files, or one after a hand mutation
pnpm exec oxlint <files> && pnpm exec oxfmt --check <files>     # the files you touched
pnpm format                                                     # rewrites the formatting in place
pnpm build --force                                              # a cold build, when Turbo's cache would replay one
pnpm --filter @styleframe/testing-integration check:types       # the published types, after a build
pnpm lint:actions                                               # actionlint, after a workflow change
```

These never exit, so start them only in a terminal of their own: `pnpm dev`, `pnpm dev:docs`, `pnpm dev:playground` and `pnpm storybook`.

What catches people out:

- **The pre-commit hook** (husky and lint-staged) runs `oxfmt --write` and `oxlint --fix` on staged files and `actionlint` on staged workflows, so read the diff after each commit. `actionlint` isn't an npm dependency: install it once (`brew install actionlint` on macOS, or see [its install guide](https://github.com/rhysd/actionlint/blob/main/docs/install.md)), or a commit that touches a workflow fails. CI doesn't run it.
- **Markdown isn't formatted.** `oxfmt.config.mts` leaves out `**/*.md`, since the docs are MDC, which oxfmt would rewrite.
- **A type check that passes may have checked nothing** in Storybook and the playground ([`apps/storybook/AGENTS.md`](./apps/storybook/AGENTS.md)).

## Rules

### Instance Creation

ALWAYS create a Styleframe instance and destructure the methods:

```ts
import { styleframe } from 'styleframe';

const s = styleframe();
const { variable, ref, selector, utility, modifier, recipe, theme, atRule, keyframes, media, css } = s;

export default s;
```

### Variable Naming Convention

- Use dot notation: `color.primary` becomes CSS `--color--primary`
- ALWAYS use `ref()` to reference variables in declarations
- For string references, use the `@` prefix syntax: `"@spacing.md"`, `"@color.primary"`, `"@font-size.sm"`
- Use `{ default: true }` for variables in reusable composables
- NEVER hardcode values that should be tokens

### Utility Class Format

- Generated format: `_property-name:value` (e.g., `_margin:md`)
- Modifier prefix format: `_modifier:property:value` (e.g., `_hover:background:primary`)
- Boolean true omits value: `_display`
- Multiple modifiers chain: `_dark:hover:background:primary`

### Theme Selector

- Default: `[data-theme="name"]`
- Apply themes via `data-theme` attribute on HTML elements

### File Conventions

- `styleframe.config.ts` — Global config at project root. MUST export instance as default.
- `*.styleframe.ts` — Extension files that extend the global instance. Import from `virtual:styleframe`.
- `.styleframe/` — Auto-generated type declarations directory. Add to `.gitignore`.

### Common anti-patterns

1. **NEVER hardcode colors, spacing, or sizes** — Use variables and `ref()`
2. **NEVER use `ref()` without destructuring it from the instance**
3. **NEVER forget `{ default: true }` in composable variables**
4. **NEVER define utilities without calling the creator function** — `utility()` returns a function
5. **NEVER use arbitrary CSS values without `css` template literal** for complex expressions
6. **NEVER forget to export the Styleframe instance as default**
7. **NEVER use appearance-based names** — Use semantic names (`color.primary` not `color.blue`)
8. **NEVER use named exports in index files** — Use `export *` for all re-exports
9. **NEVER import from `virtual:styleframe` in non-`*.styleframe.ts` files** expecting the global instance — only extension files get the extension face
10. **NEVER import from `@styleframe/*` sub-packages** — Import from `'styleframe'` barrel package

**Import rule:** Import from `'styleframe'` (the barrel package), not `@styleframe/*` sub-packages. Use `'styleframe/plugin/vite'` for plugins, `'styleframe/loader'` for loader, `'styleframe/transpiler'` for transpiler.

### Also

- **Never change, remove or bypass the licence watermark** (`engine/transpiler/src/license.ts`). It's how the paid licence works, and `@styleframe/license` is a peer dependency of the engine packages.
- **Apps style themselves with Styleframe**, since they're its first users. Tailwind and Nuxt UI usage in them is legacy and doesn't grow. The docs site has one exception, in [`.claude/rules/apps.md`](./.claude/rules/apps.md).
- **No inline `style=""`** in Storybook, docs or app code: utility classes exist, with `_prop:[value]` for arbitrary values.
- **Recipe CSS keys use modifier-registry names**, like `&:after`, never `&::after`.
- **Formatting is tabs and double quotes**, with a print width of 100 (oxfmt, with `@uxfront/oxfmt-config`).
- **Never hand-edit generated files**, since the command that writes them overwrites the edit, and never commit them:

  | Generated | Written by |
  | --- | --- |
  | `dist/` in every published package | `pnpm build` or `pnpm build:nodocs` |
  | `.styleframe/` | the plugin, when an app builds or runs |
  | `apps/*/.output`, `apps/playground/dist`, `apps/storybook/storybook-static` | `pnpm build` |
  | `testing/integration/.app/`, `testing/integration/tmp/` | the integration suite |
  | `CHANGELOG.md` | the versions PR |

## Things that change together

Each of these changes in one PR, and two PRs that touch the same one collide:

- **The `export *` barrels:** two changes that add exports to the same index file.
- **A plugin adapter:** a new bundler goes in `tooling/plugin/src/` and `engine/styleframe/src/plugin/`, with an export in both `package.json` files, or `styleframe/plugin/<bundler>` doesn't resolve. `bun` is in the plugin only.
- **Engine APIs and their callers:** an engine change updates the theme and tooling code that uses it, or lands before them.
- **The numbered docs folders** under `apps/docs/content/docs/`, with their `.navigation.yml`.
- **Dependencies:** the `pnpm-workspace.yaml` catalogs, `turbo.json` and `pnpm-lock.yaml`.
- **The integration fixture:** `testing/integration/src/fixtures/`, its pages and `router.ts`.
- **`.changeset/`:** one file per change, named after the branch.
- **The guides:** a change that makes an `AGENTS.md`, a `.claude/` guide or `CONTRIBUTING.md` untrue fixes it in the same PR.

## Releases

A push to `main` runs [`changesets.yml`](./.github/workflows/changesets.yml), which calls the shared release workflow in `uxfront-com/.github`. While changesets are pending, it opens or updates the "chore: update versions" PR, from `changeset-release/main`. Merging that PR publishes to npm (`pnpm ci:publish`: `build:nodocs`, then `changeset publish`).

- **Never rename `changesets.yml`.** npm trusted publishing names the file, so a renamed one fails the publish with a misleading E404.
- **A behaviour change** in `engine/*` (the `styleframe` barrel included), `theme`, `tooling/*` or `config/*` carries a changeset in the same PR. Write `.changeset/<branch>.md` by hand, keyed by package name (`"styleframe"` for the barrel, `"@styleframe/<package>"` for the rest) with `patch` or `minor`, then one paragraph for the people who install it, naming the exported functions in backticks.
- **The apps and the tests need none.** `.changeset/config.json` ignores `@styleframe/docs`, `app`, `app-shared`, `storybook`, `plugin-playground` and `testing-integration`.
- **The published packages are at 1.x to 4.x, so semver is real.** A `major` is the maintainer's call, and so is every release: only they merge the versions PR.
- **Inkline and Unframework consume** `styleframe`, `@styleframe/theme` and `@styleframe/runtime`, so a breaking change there reaches them.

## Commits and pull requests

- **Conventional Commits with a scope:** the package name without `@styleframe/`, like `theme`, `core`, `transpiler`, `loader`, `runtime`, `scanner`, `cli`, `plugin`, `figma`, `dtcg`, `docs`, `storybook`, `playground`, `app` or `app-shared`, or `deps`, `ci` and `deploy`. For example `feat(theme): add the fluid spacing tokens`.
- **PRs merge by squash**, so the PR title becomes the commit.
- **The PR body follows [the template](./.github/PULL_REQUEST_TEMPLATE.md):** Description, Related issue, Type of change, Checklist and Notes.
- **`main` requires `CI Success`** and one code owner's approval, given after the last push.
- **Change `pnpm-lock.yaml` only as far as your change needs.**

## Where to look next

Read the `AGENTS.md` nearest the code you're changing:

| Guide | When to read it |
| --- | --- |
| [`engine/core/AGENTS.md`](./engine/core/AGENTS.md) | The token AST, the factories and their types |
| [`engine/transpiler/AGENTS.md`](./engine/transpiler/AGENTS.md) | The CSS, TypeScript and `.d.ts` output |
| [`engine/loader/AGENTS.md`](./engine/loader/AGENTS.md) | Config loading and the build |
| [`engine/runtime/AGENTS.md`](./engine/runtime/AGENTS.md) | The recipe runtime, whose size is a feature |
| [`engine/scanner/AGENTS.md`](./engine/scanner/AGENTS.md) | Utility-class scanning |
| [`engine/styleframe/AGENTS.md`](./engine/styleframe/AGENTS.md) | The barrel and its subpaths |
| [`theme/AGENTS.md`](./theme/AGENTS.md) | Token composables, modifiers, utilities and presets |
| [`tooling/plugin/AGENTS.md`](./tooling/plugin/AGENTS.md) | The bundler adapters, the virtual modules and HMR |
| [`tooling/cli/AGENTS.md`](./tooling/cli/AGENTS.md) | The CLI's commands |
| [`tooling/figma/AGENTS.md`](./tooling/figma/AGENTS.md) and [`tooling/dtcg/AGENTS.md`](./tooling/dtcg/AGENTS.md) | Figma sync and the DTCG format |
| [`config/AGENTS.md`](./config/AGENTS.md) | The shared TypeScript and Vite configs |
| [`apps/docs/AGENTS.md`](./apps/docs/AGENTS.md) | The docs site: how it's built, its checks and its writing |
| [`apps/storybook/AGENTS.md`](./apps/storybook/AGENTS.md) | Stories and the Storybook build |
| [`apps/playground/AGENTS.md`](./apps/playground/AGENTS.md) | The in-browser editor |
| [`apps/app/AGENTS.md`](./apps/app/AGENTS.md) and [`apps/shared/AGENTS.md`](./apps/shared/AGENTS.md) | The customer dashboard and the shared Nuxt layer |
| [`testing/integration/AGENTS.md`](./testing/integration/AGENTS.md) | The integration suite, and CSS from a scratch config |

Then the guide for the area or topic:

| Guide | When to read it |
| --- | --- |
| [`.claude/rules/engine.md`](./.claude/rules/engine.md), [`.claude/rules/theme.md`](./.claude/rules/theme.md), [`.claude/rules/tooling.md`](./.claude/rules/tooling.md), [`.claude/rules/apps.md`](./.claude/rules/apps.md) | The rules for `engine/`, `theme/`, `tooling/` and `apps/` |
| [`.claude/styleframe-api.md`](./.claude/styleframe-api.md) | Every instance method, with its parameters and examples |
| [`.claude/styleframe-tokens.md`](./.claude/styleframe-tokens.md) | The token composables, presets, modifiers and utility categories |
| [`.claude/styleframe-patterns.md`](./.claude/styleframe-patterns.md) | Composable, responsive, theme and merge patterns |
| [`.claude/styleframe-recipes.md`](./.claude/styleframe-recipes.md) | Writing recipes: variants, defaults and compound variants |
| [`.claude/skills/engine-craft/SKILL.md`](./.claude/skills/engine-craft/SKILL.md) | Before any `engine/` change: invariants, a new token type, packaging traps |
| [`.claude/skills/integration-craft/SKILL.md`](./.claude/skills/integration-craft/SKILL.md) | Before a `tooling/`, `config/`, `.github/` or release change |
| [`.claude/skills/dogfood-and-report/SKILL.md`](./.claude/skills/dogfood-and-report/SKILL.md) | Before an `apps/app`, `apps/playground` or `apps/shared` change |
| [`.claude/skills/styleframe-verification/SKILL.md`](./.claude/skills/styleframe-verification/SKILL.md) | Before you verify a change |
| [`.claude/skills/adversarial-review/SKILL.md`](./.claude/skills/adversarial-review/SKILL.md) | Before you review a change |
| [`.claude/skills/rfc-method/SKILL.md`](./.claude/skills/rfc-method/SKILL.md) | Before research, an RFC or a competitive analysis |
| [`CONTRIBUTING.md`](./CONTRIBUTING.md) | The contribution flow, and the code guidelines: how to approach a change before you write it |

## Architecture

```
styleframe.config.ts        → Global Styleframe instance (single source of truth)
*.styleframe.ts files       → Extend the global instance (tokens, recipes, utilities)
@styleframe/plugin          → Build tool integration (Vite, Webpack, Nuxt, Astro, etc.)
@styleframe/transpiler      → Compiles AST to CSS + TypeScript + .d.ts
@styleframe/runtime         → Lightweight browser runtime for recipe class generation (~1.4KB)
virtual:styleframe          → Auto-generated TypeScript with recipe functions and selectors
virtual:styleframe.css      → Auto-generated CSS with all styles
```

### Single-Instance Model

All `*.styleframe.ts` extension files share one `Styleframe` instance from `styleframe.config.ts`. Extension files import the instance from `virtual:styleframe`, add tokens/recipes/utilities, and export it as default. Application code imports compiled recipe functions and selectors from `virtual:styleframe`.

## Code Intelligence

Prefer LSP over Grep/Glob/Read for code navigation:
- `goToDefinition` / `goToImplementation` to jump to source
- `findReferences` to see all usages across the codebase
- `workspaceSymbol` to find where something is defined
- `documentSymbol` to list all symbols in a file
- `hover` for type info without reading the file
- `incomingCalls` / `outgoingCalls` for call hierarchy

Before renaming or changing a function signature, use `findReferences` to find all call sites first. Use Grep/Glob only for text/pattern searches where LSP does not help. After writing or editing code, check LSP diagnostics before moving on.
