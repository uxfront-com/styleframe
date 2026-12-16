import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { defineCommand } from "citty";
import consola from "consola";
import type { JSONPath, ParseError } from "jsonc-parser";
import { applyEdits, modify, parse } from "jsonc-parser";

import { DOCS_CONFIGURE_TYPESCRIPT_URL, DOCS_INSTALLATION_CUSTOM_URL } from "../constants";
import { fileExists } from "../utils";
import { initializeAstroFrameworkFile } from "./init/astro";
import { findConfigFile } from "./init/config";
import { initializeNuxtFrameworkFile } from "./init/nuxt";
import { warnNotInBuild } from "./init/report";
import { initializeViteFrameworkFile } from "./init/vite";

const styleframeConfigTemplate = `import { styleframe } from "styleframe";

const s = styleframe();

s.variable("color--primary", "blue");

export default s;
`;

const VIRTUAL_STYLEFRAME_MODULE = "virtual:styleframe";
const STYLEFRAME_TYPES_PATH = "./.styleframe/styleframe.d.ts";

const styleframePaths: Record<string, Array<string>> = {
	[VIRTUAL_STYLEFRAME_MODULE]: [STYLEFRAME_TYPES_PATH],
};

const styleframeIncludes = ["styleframe.config.ts", "*.styleframe.ts", ".styleframe/**/*.d.ts"];

interface TsConfigOptions {
	/**
	 * Whether to add a `compilerOptions.paths` entry mapping `virtual:styleframe`
	 * to `styleframe.d.ts`. Required for type-checkers that cannot resolve a
	 * bare-specifier ambient `declare module` (e.g. `vue-tsc` inside `.vue` SFCs).
	 * When false, both virtual modules resolve from the ambient `shims.d.ts`
	 * (picked up via the includes) with zero extra config.
	 */
	paths: boolean;
}

function buildTsconfigTemplate(options: TsConfigOptions) {
	return {
		compilerOptions: {
			target: "ES2022",
			module: "ESNext",
			moduleResolution: "bundler",
			strict: true,
			noEmit: true,
			skipLibCheck: true,
			esModuleInterop: true,
			...(options.paths ? { paths: styleframePaths } : {}),
		},
		include: styleframeIncludes,
	};
}

async function readDependencies(cwd: string): Promise<Record<string, string>> {
	const packageJsonPath = path.join(cwd, "package.json");
	if (!(await fileExists(packageJsonPath))) {
		return {};
	}

	try {
		const packageJson = JSON.parse(await readFile(packageJsonPath, "utf8"));
		return { ...packageJson.dependencies, ...packageJson.devDependencies };
	} catch {
		return {};
	}
}

export async function initializeConfigFile(cwd: string) {
	const styleframeConfigPath = path.join(cwd, "styleframe.config.ts");

	if (await fileExists(styleframeConfigPath)) {
		consola.warn(`Skipped creating "styleframe.config.ts" because it already exists.`);
	} else {
		await writeFile(styleframeConfigPath, styleframeConfigTemplate);
		consola.success(`Created "styleframe.config.ts".`);
	}
}

interface TsConfig {
	compilerOptions?: { paths?: Record<string, Array<string>> };
	files?: Array<string>;
	include?: Array<string>;
	references?: Array<{ path: string }>;
}

/** Reads a tsconfig, or returns undefined when it's missing or isn't valid. */
async function readTsConfig(file: string): Promise<{ text: string; config: TsConfig } | undefined> {
	if (!(await fileExists(file))) {
		return undefined;
	}

	const text = await readFile(file, "utf8");
	const errors: Array<ParseError> = [];
	const config = parse(text, errors, { allowTrailingComma: true });

	return errors.length === 0 && config ? { text, config } : undefined;
}

// What TypeScript includes when a config names no files of its own
const DEFAULT_INCLUDES = ["**/*"];

function getIncludes({ include, files }: TsConfig): Array<string> {
	return include ?? (files ? [] : DEFAULT_INCLUDES);
}

// An earlier `init` added an `include` beside `"files": []`, so that list decides first
function listsOnlyReferences({ files, include, references }: TsConfig): boolean {
	return Boolean(references?.length) && (files ?? include)?.length === 0;
}

// `src`, `src/**/*.ts` or `**/*`, and not one kind of file in it, like `src/**/*.spec.ts`
const SOURCE_INCLUDE_REGEX = /^(\.\/)?(src|\*\*|\.)(\/\*\*)?(\/\*(\.\w+)?)?\/?$/;

/**
 * The tsconfig that type-checks the app's source. A root config that only
 * lists references checks no files itself, and adding some to it breaks
 * `tsc -b`, so the app's own config is the first reference that covers `src`.
 */
async function findAppTsConfig(cwd: string) {
	const rootFile = path.join(cwd, "tsconfig.json");
	const root = await readTsConfig(rootFile);
	if (!root || !listsOnlyReferences(root.config)) {
		return root && { ...root, file: rootFile };
	}

	for (const reference of root.config.references ?? []) {
		// A reference that isn't to a `.json` file names the folder of a tsconfig
		const file = path.join(
			cwd,
			reference.path,
			reference.path.endsWith(".json") ? "" : "tsconfig.json",
		);
		// The patterns `init` adds are relative to the project's root
		if (path.dirname(file) !== path.dirname(rootFile)) {
			continue;
		}

		const referenced = await readTsConfig(file);
		if (
			referenced &&
			getIncludes(referenced.config).some((pattern) => SOURCE_INCLUDE_REGEX.test(pattern))
		) {
			return { ...referenced, file };
		}
	}

	return undefined;
}

/** Sets a value in JSON with comments, and keeps the rest of the text as it is. */
function setInJsonc(text: string, jsonPath: JSONPath, value: unknown): string {
	const indent = /^[ \t]+/m.exec(text)?.[0] ?? "\t";
	const isArrayInsertion = typeof jsonPath.at(-1) === "number";

	return applyEdits(
		text,
		modify(text, jsonPath, value, {
			isArrayInsertion,
			formattingOptions: {
				insertSpaces: !indent.startsWith("\t"),
				tabSize: indent.length,
			},
		}),
	);
}

export async function initializeTsConfig(cwd: string, options: TsConfigOptions) {
	const rootFile = path.join(cwd, "tsconfig.json");

	if (!(await fileExists(rootFile))) {
		await writeFile(rootFile, JSON.stringify(buildTsconfigTemplate(options), null, "\t"));
		consola.success(`Created "tsconfig.json".`);
		return;
	}

	const tsconfig = await findAppTsConfig(cwd);
	if (!tsconfig) {
		consola.warn(
			`Skipped the TypeScript setup: init found no tsconfig it can edit that covers "src". Add it by hand with these steps: ${DOCS_CONFIGURE_TYPESCRIPT_URL}`,
		);
		return;
	}

	const { config, file } = tsconfig;
	let { text } = tsconfig;
	const added: Array<string> = [];

	// Type-checkers that cannot resolve a bare-specifier ambient module
	// (e.g. vue-tsc inside .vue SFCs) need an explicit paths entry mapping
	// `virtual:styleframe` to the generated declarations. The entry merges
	// into the consumer's own paths and degrades gracefully until the types
	// are generated. Other type-checkers resolve from the ambient shims.d.ts
	// (added via the includes below), so no paths entry is needed.
	if (options.paths && !config.compilerOptions?.paths?.[VIRTUAL_STYLEFRAME_MODULE]) {
		text = setInJsonc(
			text,
			["compilerOptions", "paths", VIRTUAL_STYLEFRAME_MODULE],
			[STYLEFRAME_TYPES_PATH],
		);
		added.push(`paths "${VIRTUAL_STYLEFRAME_MODULE}"`);
	}

	// Add styleframe includes if not present
	const includes = getIncludes(config);
	const missingIncludes = styleframeIncludes.filter((pattern) => !includes.includes(pattern));
	if (missingIncludes.length > 0) {
		if (config.include) {
			for (const [index, pattern] of missingIncludes.entries()) {
				text = setInJsonc(text, ["include", includes.length + index], pattern);
			}
		} else {
			text = setInJsonc(text, ["include"], [...includes, ...missingIncludes]);
		}
		added.push(...missingIncludes.map((pattern) => `"${pattern}"`));
	}

	if (added.length > 0) {
		await writeFile(file, text);
		consola.success(`Added ${added.join(", ")} to ${path.basename(file)}.`);
	}
}

export async function addPackageJsonDependencies(cwd: string) {
	const packageJsonPath = path.join(cwd, "package.json");
	if (await fileExists(packageJsonPath)) {
		const packageJson = JSON.parse(await readFile(packageJsonPath, "utf8"));

		if (!packageJson.devDependencies) {
			packageJson.devDependencies = {};
		}
		Object.assign(packageJson.devDependencies, __INIT_VERSIONS__.devDependencies);

		if (!packageJson.dependencies) {
			packageJson.dependencies = {};
		}
		Object.assign(packageJson.dependencies, __INIT_VERSIONS__.dependencies);

		await writeFile(packageJsonPath, JSON.stringify(packageJson, null, 2));

		consola.success(`Added dependencies to "package.json".`);
	} else {
		consola.warn(
			`Skipped adding styleframe to dependencies because package.json could not be found.`,
		);
	}
}

export async function initializeFrameworkFile(cwd: string) {
	// Nuxt and Astro run on Vite and don't read its config file, so theirs come first
	if (await fileExists(path.join(cwd, "nuxt.config.ts"))) {
		await initializeNuxtFrameworkFile(cwd);
		return;
	}

	const astroConfigFile = await findConfigFile(cwd, "astro");
	if (astroConfigFile) {
		await initializeAstroFrameworkFile(astroConfigFile);
		return;
	}

	const viteConfigFile = await findConfigFile(cwd, "vite");
	if (viteConfigFile) {
		await initializeViteFrameworkFile(viteConfigFile);
		return;
	}

	warnNotInBuild("init found no Vite, Nuxt or Astro config file", DOCS_INSTALLATION_CUSTOM_URL);
}

export default defineCommand({
	meta: {
		name: "init",
		description: "Initialize a new styleframe project.",
	},
	args: {
		cwd: {
			type: "string",
			required: false,
			default: process.cwd(),
			description: "The directory where the project will be initialized",
			alias: ["d", "dir"],
			valueHint: "path",
		},
	},
	async run({ args }) {
		const { cwd } = args;

		consola.info("Initializing...");

		await initializeConfigFile(cwd);

		// Nuxt generates its own tsconfig, where Styleframe's module maps
		// `virtual:styleframe`. An `include` in the root config would replace the
		// generated one.
		const dependencies = await readDependencies(cwd);
		if (!("nuxt" in dependencies)) {
			// `vue-tsc` won't resolve a bare-specifier ambient `declare module`
			// imported inside a `.vue` file, so a Vue app needs the `paths` entry.
			await initializeTsConfig(cwd, { paths: "vue" in dependencies });
		}

		await addPackageJsonDependencies(cwd);
		await initializeFrameworkFile(cwd);
	},
});
