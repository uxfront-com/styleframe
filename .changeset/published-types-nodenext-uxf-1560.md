---
"@styleframe/cli": patch
"@styleframe/config-vite": patch
"@styleframe/core": patch
"@styleframe/loader": patch
"@styleframe/runtime": patch
"@styleframe/scanner": patch
"@styleframe/theme": patch
"@styleframe/transpiler": patch
---

Fix the published types for TypeScript projects on `moduleResolution: "node16"` or `"nodenext"`. The declarations imported each other without a file extension, which those modes don't resolve, so imports like `styleframe` from `@styleframe/core` failed with `TS2305`, and type-checking dependencies (`skipLibCheck: false`) failed with `TS2834`. Every relative import in a `.d.ts`, `.d.mts` or `.d.cts` file now has its extension, so the types resolve from ESM and from CommonJS. `Jiti` and `JitiOptions` from `@styleframe/loader` keep their names and now come from the type of `createJiti`. `createViteConfig` from `@styleframe/config-vite` adds the extensions to every declaration it builds, and stops a build whose declarations import a file that doesn't exist.
