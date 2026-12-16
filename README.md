<div align="center">
  <img src="https://styleframe.dev/logotype-light.svg" alt="Styleframe" width="320" height="120">

**Type-safe Composable CSS in TypeScript**

Write everything from simple UI styles to full design systems with Styleframe's TypeScript CSS API.

[![npm version](https://img.shields.io/npm/v/styleframe.svg)](https://www.npmjs.com/package/styleframe)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Discord](https://img.shields.io/discord/1395724958919032943?label=Discord&logo=discord)](https://discord.gg/KCVwuGz44M)

[Homepage](https://styleframe.dev) · [Documentation](https://styleframe.dev/docs) · [Discord](https://discord.gg/KCVwuGz44M)

</div>

---

## Install

Use the CLI to initialize Styleframe in your project:

```bash
# pnpm
pnpx styleframe init
pnpm install

# npm
npx styleframe init
npm install

# yarn
yarn dlx styleframe init
yarn install

# bun
bunx styleframe init
bun install
```

The CLI does four things:

- It adds the `styleframe` packages to your `package.json`: seven as development dependencies, and `@styleframe/runtime` as a dependency.
- It creates a `styleframe.config.ts` configuration file, unless you already have one.
- It adds the Styleframe includes to your TypeScript config. Nuxt generates its own, so the CLI leaves a Nuxt app's alone.
- It adds the Styleframe plugin to your Vite, Nuxt or Astro config file. In any other project, it links to the steps to set up the build by hand.

Then import the generated CSS in your entry file:

```ts
// main.ts
import 'virtual:styleframe.css';
```

## Usage

```typescript
import { styleframe } from 'styleframe';
import { useColorDesignTokens } from '@styleframe/theme';

const s = styleframe();
const { variable, ref, selector, theme } = s;

// Use design token composables
const { colorPrimary } = useColorDesignTokens(s, {
    primary: '#318fa0',
});

// Define custom tokens
const spacing = variable('spacing', '1rem');

// Create type-safe selectors
selector('.button', {
    backgroundColor: ref(colorPrimary),
    padding: ref(spacing),
    borderRadius: '4px',
    color: 'white',

    '&:hover': {
        opacity: 0.9,
    },
});

// Add a dark theme
theme('dark', (ctx) => {
    ctx.variable(colorPrimary, '#60a5fa');
});

export default s;
```

## Features

- **Type-safe CSS API**: You write your styles in TypeScript, so your editor checks every API call as you type. `styleframe check` reports references to tokens that don't exist, without building.
- **Composable architecture**: You mix, match and reuse style logic as functions, variables and composables, and build your design system from ready-made parts.
- **Zero-runtime by default**: The CSS is generated at build time, and only [Recipes](https://styleframe.dev/docs/api/recipes) (component variants) run in the browser, where they pick their classes through the small `@styleframe/runtime`.
- **Built-in theming**: You create light, dark and custom themes in a few lines of code, with the `data-theme` attribute.
- **Design token composables**: [`@styleframe/theme`](https://styleframe.dev/docs/theme/design-tokens) has design token composables for colors, spacing, typography, breakpoints and more, and its presets register 310 utilities and 74 modifiers.
- **Framework agnostic**: It works with React, Vue, Svelte, Solid, Astro and any modern frontend stack.
- **Figma sync**: You sync design tokens between code and Figma in both directions, for free, with the [W3C DTCG format](https://styleframe.dev/docs/getting-started/integrations/figma-plugin).

## Where this fits

Styleframe is the styles layer of the UXFront projects. It gives you the means to style a design system, like design tokens, themes, utilities, modifiers and `recipe()`, and it isn't a design system of its own. Its docs site builds on UXFront's shared site kit.

[Inkline](https://inkline.io), the UI library, builds on Styleframe: each Inkline component takes its look from a recipe written with Styleframe, follows its [Open Components](https://opencomponents.dev) standard and is compiled to every framework by [Unframework](https://unframework.dev). Anything that names a component belongs to Inkline, so the component recipes that shipped in `@styleframe/theme` moved to a theme package of Inkline's own, `@inkline/theme`, in 4.0.0. The [UXFront vision](https://github.com/uxfront-com/.github/blob/main/VISION.md) says how the five projects connect and what each one's docs keep.

## How it works

Styleframe is a **transpiler-first system**: you define design tokens, selectors, utilities and recipes in TypeScript, and the transpiler generates **dual outputs** from them:

- **CSS**: variables, selectors, utilities, themes, keyframes
- **TypeScript**: typed recipe functions with full IDE autocomplete

That gives you type safety, IDE autocomplete and static analysis for your CSS, and your base styles add zero-runtime overhead.

## Integrations

Styleframe works with any modern frontend framework and build tool.

**Build tools** (every adapter is built on [unplugin](https://github.com/unjs/unplugin)):

| Tool | Integration |
|------|------------|
| Vite | Plugin, `styleframe/plugin/vite` |
| Nuxt | Module, `styleframe/plugin/nuxt` |
| Webpack | Plugin, `styleframe/plugin/webpack` |
| Rollup | Plugin, `styleframe/plugin/rollup` |
| esbuild | Plugin, `styleframe/plugin/esbuild` |
| Rspack | Plugin, `styleframe/plugin/rspack` |
| Farm | Plugin, `styleframe/plugin/farm` |
| Astro | Integration, `styleframe/plugin/astro` |
| Bun | Plugin, `@styleframe/plugin/bun` |

**Frameworks**: React, Vue, Svelte, Solid, Astro and any other framework that consumes CSS.

See the [installation guide](https://styleframe.dev/docs/getting-started/installation) for setup instructions.

## Figma integration

You can sync design tokens between your code and Figma for free, with no seat limits.

- **Bidirectional sync**: You export tokens from code to Figma, or import Figma Variables back to TypeScript.
- **Multi-mode support**: Light, dark and custom themes are preserved as Figma modes.
- **W3C DTCG format**: It's compatible with Style Dictionary, Tokens Studio and other DTCG tools.
- **CI/CD ready**: Run `styleframe dtcg export` in your build pipeline to write your tokens as DTCG JSON on every build. Nothing sends them to Figma: you import the file with the Figma plugin.

```bash
# Export design tokens to spec-conformant DTCG JSON
npx styleframe dtcg export \
    --config styleframe.config.ts \
    --output . \
    --collection "Design Tokens"
```

Read more about the [Figma plugin](https://styleframe.dev/figma).

## Documentation

- **[Introduction](https://styleframe.dev/docs/getting-started/introduction)**: what Styleframe is and how it works
- **[Installation](https://styleframe.dev/docs/getting-started/installation)**: setup guides for Vite, Nuxt and custom builds
- **[API Reference](https://styleframe.dev/docs/api)**: variables, selectors, utilities, recipes, themes and more
- **[Design Tokens](https://styleframe.dev/docs/theme/design-tokens)**: colors, spacing, typography, borders, breakpoints
- **[Tooling](https://styleframe.dev/docs/getting-started/tooling/cli)**: the CLI, the utility scanner and using Styleframe with AI agents
- **[Guides](https://styleframe.dev/docs/getting-started/guides)**: build a design system in under 15 minutes

## Community

- **[Discord](https://discord.gg/KCVwuGz44M)**: chat with the community
- **[GitHub Issues](https://github.com/uxfront-com/styleframe/issues)**: report bugs or request features

## Styleframe Pro

[Styleframe Pro](https://styleframe.dev/pricing) adds advanced features:

- Premium composables and design tokens
- Advanced theming capabilities
- Priority support
- Commercial licenses

## Development

### Prerequisites

- [Node.js](https://nodejs.org/) v22.0.0 or higher
- [pnpm](https://pnpm.io/) v10.7.1 or higher

### Getting started

```bash
# Clone the repository
git clone https://github.com/uxfront-com/styleframe.git
cd styleframe

# Install dependencies
pnpm install

# Build all packages
pnpm build

# Run tests
pnpm test

# Start development server (docs + storybook)
pnpm dev:docs
```

[CONTRIBUTING.md](./CONTRIBUTING.md) has the detailed contribution guidelines.

## License

Styleframe is [MIT licensed](./LICENSE).

---

<div align="center">
  <sub>Built with ❤️ by <a href="https://github.com/styleframe-dev">Styleframe</a></sub>
</div>
