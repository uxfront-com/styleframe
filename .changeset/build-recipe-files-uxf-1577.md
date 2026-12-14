---
"@styleframe/cli": minor
"@styleframe/loader": minor
"@styleframe/plugin": patch
---

`styleframe build` now loads your `*.styleframe.ts` files into the config's instance, the same way the plugin does, so their recipes and selectors land in `index.css` and `index.ts`. Each file's `virtual:styleframe` import gives it the config's instance. `--include` and `--exclude` take a glob each, and a file that exports a name the config or another file exports stops the build with exit code 1. The `index.ts` that the loader's `build` writes now declares `styleframe()` too, so a project with no bundler plugin, like an Angular CLI app, can map `virtual:styleframe` to it in `paths` and type-check its extension files and components. The loader now exports `discoverStyleframeFiles` and `sortByLoadOrder`, which the plugin uses in place of its own copy. The new CLI needs `@styleframe/loader` 3.1 or later.
