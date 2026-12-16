---
"@styleframe/theme": minor
"@styleframe/cli": minor
"@styleframe/plugin": patch
---

Let a recipe made with `createUseRecipe` take a color it doesn't define, and stop `styleframe init` from breaking a new app's build. Adding a color like `brand`, or restyling one the recipe has, built and then failed the type check. From TypeScript 5.4, `variants` takes it, `defaultVariants`, `match` and `filter` take its name, and a misspelled option is still an error. `@styleframe/theme` exports the types behind it, `ExtendVariants` and `RecipeOptions`. `styleframe init` added an `include` to a root `tsconfig.json` that only lists references, so new React and Vue apps from Vite failed to build with `TS6306`. It now edits the config that covers `src`, like `tsconfig.app.json`, keeps its comments, and leaves a Nuxt app's `tsconfig.json` alone. If an earlier `init` broke your app, delete the `include` it added to the root `tsconfig.json`. `init` also adds the plugin to a Vite config that's a function, like Qwik's, or a `.js`, `.mts` or `.mjs` file, and sets up Astro. When it can't edit your config, it says that Styleframe isn't in your build yet and links to the steps. `@styleframe/plugin` now works on Vite 7 and earlier, where it failed to load since they don't export `transformWithOxc`, and its Astro integration takes no options without a type error.
