# @styleframe/cli

Command-line interface for initializing, building, and syncing Styleframe projects. Provides six commands: `init` for project scaffolding, `build` for compiling Styleframe configurations, `check` for finding problems in a configuration without writing files, `inspect` for listing what a configuration registers, `dtcg` for exporting Styleframe variables to and importing them from spec-conformant DTCG JSON, and `figma` for exporting and importing Figma-flavoured per-mode token files.

## Package Info

- **Name:** `@styleframe/cli`
- **Binary:** `styleframe` (shebang: `#!/usr/bin/env node`)
- **CLI framework:** `citty` for command parsing, `consola` for styled output
- **Dependencies:** `citty`, `consola`, `magicast` (AST-based config file manipulation), `jsonc-parser` (tsconfig edits that keep comments), `@styleframe/figma`
- **Peer dependency:** `@styleframe/loader` (configuration loading and transpilation)

---

## Source Structure

```
src/
├── index.ts              # Main CLI entry, command registration, run()
├── constants.ts          # Documentation URLs
├── utils.ts              # fileExists(), diagnostics formatting, resolveConfigFile()
├── extensions.ts         # Loads *.styleframe.ts files into the config's instance, for `build`
├── typecheck.ts          # Type-checks an entry with the project's TypeScript, for `check --typecheck`
├── vite-env.d.ts         # Vite type declarations
└── commands/
    ├── init.ts           # Project initialization
    ├── build.ts          # Build orchestration
    ├── check.ts          # Finds problems without writing files
    ├── inspect.ts        # Lists what a configuration registers
    ├── init/
    │   ├── config.ts     # Adds `styleframe()` to a list in a config file, or says it can't
    │   ├── report.ts     # What `init` says about a config file, and when there's no build
    │   ├── vite.ts       # Vite config file updates
    │   ├── astro.ts      # Astro config file updates
    │   └── nuxt.ts       # Nuxt config file updates
    ├── dtcg/
    │   ├── index.ts      # DTCG parent command
    │   ├── export.ts     # Styleframe → DTCG export
    │   ├── import.ts     # DTCG → Styleframe code generator
    │   ├── build-dtcg.ts # AST → DTCG document builder
    │   └── evaluate.ts   # TokenValue → primitive reducer
    └── figma/
        ├── index.ts      # Figma parent command
        ├── export.ts     # Styleframe → per-mode Figma files
        └── import.ts     # Per-mode Figma files → Styleframe code
```

---

## Commands

### `styleframe init [cwd]`

Initializes a new Styleframe project in the target directory.

| Argument | Type | Default | Aliases | Description |
|----------|------|---------|---------|-------------|
| `cwd` | `string` | `process.cwd()` | `d`, `dir` | Directory to initialize |

**Actions performed:**

1. Creates `styleframe.config.ts` with a basic template (skips if exists)
2. Adds includes for `styleframe.config.ts`, `*.styleframe.ts` and `.styleframe/**/*.d.ts` to the tsconfig that covers `src`, plus, in a Vue app, a `compilerOptions.paths` entry mapping `virtual:styleframe` → `./.styleframe/styleframe.d.ts`. That's the root `tsconfig.json`, or the first config it references when it only lists references (an empty `files` or `include`), since an `include` there breaks `tsc -b` with `TS6306`. Creates `tsconfig.json` when there's none. Skips a Nuxt app, whose module adds the types to the config Nuxt generates
3. Adds dependencies to `package.json`:
   - **devDependencies:** `styleframe`, `@styleframe/cli`, `@styleframe/core`, `@styleframe/loader`, `@styleframe/plugin`, `@styleframe/theme`, `@styleframe/transpiler`
   - **dependencies:** `@styleframe/runtime`
4. Auto-detects and updates framework config:
   - **Nuxt:** Adds `styleframe/plugin/nuxt` module to `nuxt.config.ts` via magicast
   - **Astro:** Adds `styleframe/plugin/astro` to `integrations` in `astro.config.{ts,mts,js,mjs}`
   - **Vite:** Adds `styleframe/plugin/vite` to `plugins` in `vite.config.{ts,mts,js,mjs}`. It comes last, since Nuxt and Astro don't read that file

**Edge cases:**
- Skips file creation if file already exists (logs a warning)
- Merges tsconfig `paths`/`include` in place, and keeps comments (idempotent; never clobbers an existing `virtual:styleframe` mapping). A config with no `include` gets TypeScript's own default, `**/*`, beside them, so it still checks the whole app
- Changes no tsconfig when none it can edit covers `src`, and links to the manual steps
- Edits a config that's an object, a `const`, a `satisfies`, or a function with one `return`, with or without `defineConfig`. It leaves any other shape alone, and never reports an edit it didn't make (`init.test.ts` has the shapes)
- Only adds missing dependencies to package.json
- Warns `Styleframe isn't in your build yet`, with a documentation URL, if the framework config is not found or can't be edited

---

### `styleframe build [entry]`

Builds Styleframe configuration into output artifacts.

| Argument | Type | Default | Aliases | Description |
|----------|------|---------|---------|-------------|
| `entry` | `string` (positional) | `styleframe.config.ts` | — | Entry point file |
| `outputDir` | `string` | `styleframe` | `o`, `out` | Output directory |
| `clean` | `boolean` | `false` | — | Clean output directory before build |
| `include` | `string` | `**/*.styleframe.ts` | — | Glob of the extension files to load |
| `exclude` | `string` | — | — | Glob of the extension files to skip |

**Behavior:**
- Loads configuration using `@styleframe/loader`
- Finds `*.styleframe.ts` files under the working directory with the loader's `discoverStyleframeFiles`, the plugin's discovery, and loads them in alphabetical order (`extensions.ts`). Each file's `virtual:styleframe` resolves to a shim whose `styleframe()` returns the config's instance. A file that exports a name the config or another file exports fails the build with exit code 1
- Transpiles and builds Styleframe definitions. The `index.ts` the loader's `build()` writes declares `styleframe()` too, so a project that maps `virtual:styleframe` to it in `paths` type-checks its extension files and its components
- Outputs artifacts to the specified directory
- Displays success/error messages via consola

---

### `styleframe check [entry]` and `styleframe inspect [entry]`

`check` reports the problems in a configuration without writing any files, and with `--typecheck` it also type-checks the entry with the project's TypeScript. `inspect` lists the variables, themes, utilities, modifiers and recipes a configuration registers, or one of those sections. Both print one JSON document on stdout with `--json`.

These inputs broke `check` before, so try them when you change it. Each must report a problem, or type-check, without writing files:

- A config file that doesn't exist.
- A path with a trailing slash or `../`.
- A project whose `tsconfig.json` sets `types`, `incremental` or `composite`.
- A read-only `node_modules`.

---

### `styleframe dtcg export`

Exports Styleframe variables to spec-conformant DTCG (Design Tokens Community Group) JSON. Themed configurations also emit a sibling `*.resolver.json` document.

| Argument | Type | Default | Aliases | Description |
|----------|------|---------|---------|-------------|
| `config` | `string` | `styleframe.config.ts` | `c` | Styleframe config file path |
| `output` | `string` | `tokens.json` | `o` | Output JSON file path |
| `collection` | `string` | `Design Tokens` | `n`, `name` | Collection name embedded in the export |

**Processing pipeline:**
1. Loads Styleframe configuration via `@styleframe/loader`
2. Extracts root + theme variables
3. Reduces each `TokenValue` to a primitive via `evaluate.ts`
4. Classifies primitives into DTCG types via `@styleframe/dtcg`
5. Emits a `DTCGDocument` (`tokens.json`) and, if there are themes, a `DTCGResolverDocument` (`tokens.resolver.json`)
6. CSS expressions that cannot be reduced are preserved as `dev.styleframe.expression` extensions
7. Tokens with no inferable DTCG type are preserved as untyped strings with `dev.styleframe.unknownType`

---

### `styleframe dtcg import`

Generates Styleframe TypeScript code from DTCG format JSON.

| Argument | Type | Default | Aliases | Description |
|----------|------|---------|---------|-------------|
| `input` | `string` | **(required)** | `i` | Input DTCG JSON file path |
| `output` | `string` | `tokens.styleframe.ts` | `o` | Output TypeScript file path |
| `composables` | `boolean` | `true` | — | Use `@styleframe/theme` composables (`useColor`, `useSpacing`, etc.) |
| `rem` | `boolean` | `false` | — | Use rem units for dimensions instead of px |
| `baseFontSize` | `string` | `16` | — | Base font size for px→rem conversion |
| `instanceName` | `string` | `s` | — | Styleframe instance variable name |

**Output:** TypeScript file with Styleframe variable definitions, themes, and optional composable usage. Logs summary with variable and theme counts.

---

## Internal Architecture

### Command Registration

Commands are lazy-loaded using dynamic imports for fast CLI startup:

```ts
subCommands: {
    init: () => import("./commands/init").then((m) => m.default),
    build: () => import("./commands/build").then((m) => m.default),
    dtcg: () => import("./commands/dtcg").then((m) => m.default),
}
```

All commands use citty's `defineCommand()` pattern with typed argument definitions.

### Utility Functions

| Function | Purpose |
|----------|---------|
| `fileExists(path)` | Async file existence check using `fs/promises` |

### Build System

- **Tool:** Vite with `vite-plugin-node`
- **Exports:** ESM (`.js`) and CommonJS (`.cjs`)
- **Types:** Generated with `vite-plugin-dts`
- **Version:** `vite.config.ts` defines `__CLI_VERSION__` from `package.json` at build time
- **Dev:** `pnpm run dev` (watch mode)

---

## Configuration File Formats

### Generated `styleframe.config.ts`

```ts
import { styleframe } from "styleframe";

const s = styleframe();

s.variable("color--primary", "blue");

export default s;
```

### TypeScript Config Additions

The `paths` entry is for Vue apps only.

```json
{
    "compilerOptions": {
        "paths": {
            "virtual:styleframe": ["./.styleframe/styleframe.d.ts"]
        }
    },
    "include": [
        "styleframe.config.ts",
        "*.styleframe.ts",
        ".styleframe/**/*.d.ts"
    ]
}
```

### DTCG Format (Figma Sync)

The export/import commands use DTCG (Design Tokens Community Group) format JSON, which includes:
- Collection name
- Modes (`Default` + theme names)
- Variables with type (`COLOR`, `NUMBER`, `STRING`, `BOOLEAN`), per-mode values, and optional aliases (references)
- Styleframe-specific metadata for round-trip fidelity

---

## Ecosystem Integration

The CLI sits at the **build and initialization layer** of Styleframe:

| Phase | What it does | Packages used |
|-------|-------------|---------------|
| **Init** | Scaffolds project, installs deps, configures build tools | `magicast` |
| **Build** | Loads config, transpiles, generates output | `@styleframe/loader` |
| **DTCG export** | Emits spec-conformant tokens.json (and resolver) | `@styleframe/loader`, `@styleframe/dtcg` |
| **Figma import** | Generates Styleframe code from a Figma export | `@styleframe/figma` |

**Framework integrations:**
- **Vite:** Plugin at `styleframe/plugin/vite`
- **Nuxt:** Module at `styleframe/plugin/nuxt`

---

## Best Practices

1. **Run `init` before `build`** to ensure proper project setup, dependencies, and framework integration.
2. **Use the default entry point** (`styleframe.config.ts`) unless you have a specific reason to change it.
3. **For Figma workflows:** Run `dtcg export` first to validate token structure, then import the JSON via the `@styleframe/figma` plugin. The plugin owns the DTCG → Figma value conversion (rem→px, ms passthrough, etc.).
4. **Use composables mode** (`--composables`) in `dtcg import` for type-safe, semantic token generation with `@styleframe/theme`.

## Anti-Patterns

- Running `build` without first running `init` or manually setting up the config.
- Editing generated DTCG JSON manually — use Styleframe source files as the source of truth instead.
- Using `--clean` on a build output directory that contains non-Styleframe files.
- Hardcoding the Figma collection name inconsistently between export and import cycles.
