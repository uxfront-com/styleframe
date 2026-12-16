<div align="center">
  <img src="https://styleframe.dev/logotype-light.svg" alt="Styleframe" width="320" height="120">

**Type-safe, Composable CSS in TypeScript**

Write everything from simple UI styles to full design systems with Styleframe’s TypeScript CSS API, and it’s AI-ready by design.

[![npm version](https://img.shields.io/npm/v/styleframe.svg)](https://www.npmjs.com/package/styleframe)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Discord](https://img.shields.io/discord/1395724958919032943?label=Discord&logo=discord)](https://discord.gg/KCVwuGz44M)

[Homepage](https://styleframe.dev) · [Documentation](https://styleframe.dev/docs)

</div>

---

# styleframe

Styleframe is an open-source tool for writing type-safe, composable CSS in TypeScript, from design tokens and themes to utilities and recipes. It's built on what we learned from over 10 years of work on design systems for successful companies, to help you build your own.

## Install

```bash
# npm
npx styleframe init && npm install

# pnpm
pnpx styleframe init && pnpm install

# yarn
yarn dlx styleframe init && yarn install

# bun
bunx styleframe init && bun install
```

The command above does four things:

- It adds the `styleframe` packages to your `package.json`: seven as development dependencies, and `@styleframe/runtime` as a dependency.
- It adds the `styleframe` plugin to your Vite, Nuxt or Astro config file, and in any other project it links to the steps to set up the build by hand.
- It creates a new `styleframe.config.ts` file, unless you already have one.
- It adds the Styleframe includes to your TypeScript config, except in a Nuxt app, since Nuxt generates its own.

## Usage

```typescript
import { styleframe } from "styleframe";

const s = styleframe();
const { variable, ref, selector, theme } = s;

// Define design tokens
const colorPrimary = variable("color--primary", "#006cff");
const spacing = variable("spacing--md", "1rem");

// Create styles
selector(".button", {
    backgroundColor: ref(colorPrimary),
    padding: ref(spacing),
    borderRadius: "4px",
    color: "white",

    "&:hover": {
        opacity: 0.9,
    },
});

// Add dark theme
theme("dark", (ctx) => {
    ctx.variable(colorPrimary, "#60a5fa");
});

export default s;
```

## Features

- **Type-safe CSS API**: Your editor checks every API call as you type, and `styleframe check` reports references to tokens that don't exist.
- **Composable & Modular**: You build design systems from reusable, composable functions.
- **Built-in Theming**: You create light and dark modes and custom themes.
- **Framework Agnostic**: It works with React, Vue, Svelte, Solid, Astro and more.
- **First-class DX**: You get IDE autocomplete, in-editor docs and static analysis.

## Framework integration

Styleframe works with any framework:

- **Vite**: Styleframe has native plugin support.
- **React**: It's a good fit for component libraries.
- **Vue**: It's fully compatible with single-file components (SFCs).
- **Svelte**: It works with no extra setup.
- **Astro**: It's ready for static sites.
- **Solid**: It gives you reactive styling.

See the [installation guide](https://styleframe.dev/docs/getting-started/installation/vite) for framework-specific setup.

## Documentation

The full documentation is at [https://styleframe.dev](https://styleframe.dev). Start with **[Getting Started](https://styleframe.dev/docs/getting-started/introduction)** to learn the basics, then read the complete API documentation in the **[API Reference](https://styleframe.dev/docs/api/variables)** and the step-by-step tutorials in the **[Guides](https://styleframe.dev/docs/getting-started/guides)**.

## Community

- **[Discord](https://discord.gg/KCVwuGz44M)**: chat with the community
- **[GitHub Issues](https://github.com/uxfront-com/styleframe/issues)**: report bugs or request features

## Development

```bash
# Clone the repository
git clone https://github.com/uxfront-com/styleframe.git

# Install dependencies
pnpm install

# Build
pnpm build

# Run tests
pnpm test
```

## License

Styleframe is [MIT licensed](./LICENSE).

## Styleframe Pro

[Styleframe Pro](https://styleframe.dev/pricing) adds premium composables and design tokens, advanced theming capabilities, priority support and commercial licenses.

---

<div align="center">
  <sub>Built with ❤️ by <a href="https://github.com/styleframe-dev">styleframe</a></sub>
</div>
