import { readdir, readFile, unlink, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

import dts from "unplugin-dts/vite";
import { defineConfig, parseSync, Visitor } from "vite";
import { configDefaults as vitestConfig } from "vitest/config";

/**
 * @typedef {import('vite').UserConfig} UserConfig
 */

/**
 * Each kind of declaration, with the extension its relative specifiers need.
 */
const DECLARATION_KINDS = [
	{ declaration: ".d.ts", specifier: ".js" },
	{ declaration: ".d.mts", specifier: ".mjs" },
	{ declaration: ".d.cts", specifier: ".cjs" },
];

/**
 * Find the relative specifiers in a declaration: its imports, its re-exports
 * and its `import()` types. They're read from the syntax tree, since doc
 * comments hold example paths too.
 *
 * @param {string} path
 * @param {string} code
 * @returns {Array<{ value: string, start: number, end: number }>}
 */
function findRelativeSpecifiers(path, code) {
	const specifiers = [];
	const add = ({ source }) => {
		if (source && /^\.\.?(\/|$)/.test(source.value)) {
			specifiers.push(source);
		}
	};
	new Visitor({
		ImportDeclaration: add,
		ExportAllDeclaration: add,
		ExportNamedDeclaration: add,
		TSImportType: add,
	}).visit(parseSync(path, code).program);
	return specifiers.toSorted((a, b) => a.start - b.start);
}

/**
 * Resolve a relative specifier to the emitted declaration it names, and return
 * it without an extension: `./tokens` becomes `./tokens/index` when `tokens` is
 * a folder. A specifier that already ends in `.js` names the same declaration,
 * so a second pass over the same `outDir`, as in watch mode, changes nothing.
 *
 * @param {string} specifier
 * @param {string} from the declaration that holds the specifier
 * @param {Set<string>} declarations the path of every emitted `.d.ts`
 * @returns {string | undefined}
 */
function resolveSpecifier(specifier, from, declarations) {
	const base = specifier.replace(/\.js$/, "").replace(/\/$/, "");
	const isFolder = /(^|\/)\.\.?$/.test(base);
	return (isFolder ? [`${base}/index`] : [base, `${base}/index`]).find((candidate) =>
		declarations.has(resolve(dirname(from), `${candidate}.d.ts`)),
	);
}

/**
 * Write each resolved specifier back into the code, with the extension.
 *
 * @param {string} code
 * @param {Array<{ target: string, start: number, end: number }>} specifiers in source order
 * @param {string} extension
 * @returns {string}
 */
function writeSpecifiers(code, specifiers, extension) {
	let output = "";
	let position = 0;
	for (const { target, start, end } of specifiers) {
		output += `${code.slice(position, start)}"${target}${extension}"`;
		position = end;
	}
	return output + code.slice(position);
}

/**
 * Post-process the emitted declarations. Two jobs, both keyed off a single
 * recursive walk of `outDir`:
 *
 * 1. Drop the build-config declarations. `vite.config.ts`/`tsdown.config.ts`
 *    stay in the dts program (see the `dts()` note below — they anchor
 *    `@types/node`, so `Buffer`/`process`/`node:*` resolve program-wide and the
 *    declaration pass stays free of non-fatal TS2591), but they are not public.
 *    Delete their emitted `*.config.d.ts` (and `.d.ts.map`) here so the
 *    published `dist/` — every package ships `files: ["dist"]` — carries only
 *    the consumer-facing set.
 * 2. Write every remaining `.d.ts` as `.d.mts` and `.d.cts` too, so that
 *    `import` (ESM) and `require` (CJS) consumers each resolve a correctly
 *    flavored declaration instead of a single `.d.ts` that — under
 *    `"type": "module"` — masquerades as ESM for CJS consumers (attw
 *    "FalseESM"). Each kind's relative specifiers get its own extension, since
 *    `node16` and `nodenext` don't resolve one without it, and since that keeps
 *    each flavor on its own siblings. A specifier that names no declaration
 *    fails the build, but in watch mode it only warns, since the file may not
 *    be written yet.
 *
 * @returns {import('vite').Plugin}
 */
function dualDeclarations() {
	let outDir;
	let isWatching;
	const isConfigDeclaration = (name) => /\.config\.d\.ts(\.map)?$/.test(name);
	return {
		name: "styleframe:dual-declarations",
		apply: "build",
		configResolved(config) {
			outDir = resolve(config.root, config.build.outDir);
			isWatching = Boolean(config.build.watch);
		},
		async closeBundle() {
			const entries = await readdir(outDir, {
				recursive: true,
				withFileTypes: true,
			});
			const files = entries
				.filter((entry) => entry.isFile())
				.map((entry) => ({
					name: entry.name,
					path: resolve(entry.parentPath ?? entry.path, entry.name),
				}));

			await Promise.all(
				files.filter((file) => isConfigDeclaration(file.name)).map((file) => unlink(file.path)),
			);

			const declarations = new Set(
				files
					.filter((file) => file.name.endsWith(".d.ts") && !isConfigDeclaration(file.name))
					.map((file) => file.path),
			);

			await Promise.all(
				[...declarations].map(async (path) => {
					const code = await readFile(path, "utf8");
					const specifiers = [];
					for (const { value, start, end } of findRelativeSpecifiers(path, code)) {
						const target = resolveSpecifier(value, path, declarations);
						if (target) {
							specifiers.push({ target, start, end });
							continue;
						}
						const message = `There's no declaration for "${value}", which ${path} imports.`;
						if (!isWatching) {
							this.error(message);
						}
						this.warn(message);
					}

					await Promise.all(
						DECLARATION_KINDS.map(({ declaration, specifier }) =>
							writeFile(
								path.replace(/\.d\.ts$/, declaration),
								writeSpecifiers(code, specifiers, specifier),
							),
						),
					);
				}),
			);
		},
	};
}
export const createViteConfig = (name, cwd, options = {}) =>
	defineConfig({
		...options,
		plugins: [
			// Emit per-file `.d.ts` via unplugin-dts (Volar-based). We do NOT
			// roll declarations up through @microsoft/api-extractor: its
			// rollup relies on the TypeScript JavaScript Compiler API, which
			// TypeScript 7 (the native compiler) no longer ships, so the
			// extractor throws "Unable to follow symbol". The entry
			// `index.d.ts` becomes a re-export barrel over its siblings; the
			// resolved public type surface is unchanged, only the on-disk
			// layout differs from the old single-file rollup.
			//
			// Per-file emission follows the tsconfig `include`, which carries
			// `*.test.ts`, the `*.config.ts` build files, and (in the CLI) the
			// `playground/**` scaffolding templates. None are reachable through
			// any package's `exports` entry, but every package ships
			// `files: ["dist"]` wholesale — so without pruning them, their
			// declarations balloon the published tarball. api-extractor dropped
			// them for free by following only the entry; per-file emission must
			// prune them.
			//
			// Tests and the CLI `playground/**` templates are excluded from the
			// program outright. The `*.config.ts` build files are NOT — they are
			// the only files that import the toolchain (`vite`, `@styleframe/*`),
			// so they anchor `@types/node` into the program; drop them from the
			// program and `Buffer`/`process`/`node:*` lose their types and the
			// declaration pass emits non-fatal TS2591. Keep them in, then delete
			// their emitted `*.config.d.ts` in `dualDeclarations()` below.
			dts({
				entryRoot: resolve(cwd, "src"),
				exclude: [
					"**/node_modules/**",
					"**/*.test.ts",
					"**/*.test.tsx",
					"**/__tests__/**",
					"**/playground/**",
				],
			}),
			dualDeclarations(),
			...(options.plugins ?? []),
		],
		build: {
			...options.build,
			lib: {
				entry: resolve(cwd, "src/index.ts"),
				name,
				fileName: name,
				...options.build?.lib,
			},
		},
		test: {
			globals: true,
			include: [resolve(cwd, "src/**/*.test.{ts,tsx}")],
			exclude: vitestConfig.exclude,
			reporters: ["verbose"],
			coverage: {
				provider: "v8",
				exclude: [
					...vitestConfig.coverage.exclude,
					"**/*.styleframe.ts",
					"**/styleframe.config.ts",
				],
			},
		},
	});
