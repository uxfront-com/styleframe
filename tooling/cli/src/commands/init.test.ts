import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { runCommand } from "citty";
import consola from "consola";
import { parse } from "jsonc-parser";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import initCommand from "./init";

const VITE_GUIDE = "https://styleframe.dev/docs/getting-started/installation/manual/vite";
const ASTRO_GUIDE = "https://styleframe.dev/docs/getting-started/installation/manual/astro";
const CUSTOM_GUIDE = "https://styleframe.dev/docs/getting-started/installation/custom";
const STYLEFRAME_INCLUDES = ["styleframe.config.ts", "*.styleframe.ts", ".styleframe/**/*.d.ts"];

/** Each starter in `__fixtures__/init`, and the packages `init` recognizes it by. */
const starters = {
	"react-ts": { react: "^19.0.0" },
	"vue-ts": { vue: "^3.0.0" },
	qwik: {},
	astro: { astro: "^7.0.0" },
	angular: {},
	nuxt: { nuxt: "^4.0.0", vue: "^3.0.0" },
	nuxt3: { nuxt: "^3.0.0", vue: "^3.0.0" },
};

describe("init", () => {
	let cwd: string;
	let messages: Array<string>;

	const read = (file: string) => readFile(path.join(cwd, file), "utf8");
	const readFixture = (starter: string, file: string) =>
		readFile(path.join(import.meta.dirname, "__fixtures__/init", starter, file), "utf8");
	const readJsonc = async (file: string) => parse(await read(file));
	const write = (file: string, content: string) => writeFile(path.join(cwd, file), content);

	/** Runs `init` and returns what it says. */
	async function init(): Promise<string> {
		messages = [];
		await runCommand(initCommand, { rawArgs: ["--cwd", cwd] });
		return messages.join("\n");
	}

	async function copyStarter(starter: keyof typeof starters) {
		await cp(path.join(import.meta.dirname, "__fixtures__/init", starter), cwd, {
			recursive: true,
		});
		await write("package.json", JSON.stringify({ dependencies: starters[starter] }));
	}

	beforeEach(async () => {
		cwd = await mkdtemp(path.join(tmpdir(), "styleframe-cli-init-"));
		for (const level of ["info", "success", "warn", "error", "log"] as const) {
			vi.spyOn(consola, level).mockImplementation((...args: Array<unknown>) => {
				messages.push(args.join(" "));
			});
		}
		vi.spyOn(console, "log").mockImplementation((...args) => {
			messages.push(args.join(" "));
		});
	});

	afterEach(async () => {
		vi.restoreAllMocks();
		await rm(cwd, { recursive: true, force: true });
	});

	describe.each(["react-ts", "vue-ts"] as const)("in Vite's %s starter", (starter) => {
		beforeEach(() => copyStarter(starter));

		it("leaves the root tsconfig.json alone, and adds the includes to the app's", async () => {
			const before = parse(await readFixture(starter, "tsconfig.app.json"));
			await init();

			expect(await read("tsconfig.json")).toBe(await readFixture(starter, "tsconfig.json"));
			expect((await readJsonc("tsconfig.app.json")).include).toEqual([
				...before.include,
				...STYLEFRAME_INCLUDES,
			]);
		});

		it("keeps the comments in the app's tsconfig", async () => {
			await init();

			expect(await read("tsconfig.app.json")).toContain("/* Linting */");
		});

		it("adds the plugin after the starter's own", async () => {
			const says = await init();
			const config = await read("vite.config.ts");

			expect(config).toContain(`import styleframe from "styleframe/plugin/vite"`);
			expect(config).toMatch(/plugins: \[(react|vue)\(\), styleframe\(\)\]/);
			expect(says).toContain("Updated Vite config file.");
			expect(says).not.toContain("by hand");
		});

		it("changes nothing the second time, and says the plugin is there", async () => {
			await init();
			const files = ["tsconfig.app.json", "vite.config.ts"];
			const before = await Promise.all(files.map(read));
			const says = await init();

			expect(await Promise.all(files.map(read))).toEqual(before);
			expect(says).toContain(`"vite.config.ts" already has Styleframe.`);
			expect(says).not.toContain("by hand");
		});
	});

	it("maps `virtual:styleframe` in the app's tsconfig of a Vue app, and not of a React one", async () => {
		await copyStarter("vue-ts");
		await init();
		expect((await readJsonc("tsconfig.app.json")).compilerOptions.paths).toEqual({
			"virtual:styleframe": ["./.styleframe/styleframe.d.ts"],
		});

		await copyStarter("react-ts");
		await init();
		expect((await readJsonc("tsconfig.app.json")).compilerOptions.paths).toBeUndefined();
	});

	it("adds the plugin to Qwik's config function, and keeps its tsconfig's comment", async () => {
		await copyStarter("qwik");
		const says = await init();

		expect(await read("vite.config.ts")).toContain(
			`plugins: [qwikCity(), qwikVite(), tsconfigPaths({ root: "." }), styleframe()]`,
		);
		expect(says).toContain("Updated Vite config file.");
		expect(await read("tsconfig.json")).toContain("/* if you do not use CSS modules");
	});

	it("finishes the edit of a config that has only the import", async () => {
		await copyStarter("qwik");
		const config = await read("vite.config.ts");
		await write("vite.config.ts", `import frame from "styleframe/plugin/vite";\n${config}`);
		await init();

		const after = await read("vite.config.ts");
		expect(after).toContain("frame()]");
		expect(after.match(/styleframe\/plugin\/vite/g)).toHaveLength(1);
	});

	it("adds the integration to Astro's config", async () => {
		await copyStarter("astro");
		const says = await init();
		const config = await read("astro.config.mjs");

		expect(config).toContain(`import styleframe from "styleframe/plugin/astro"`);
		expect(config).toMatch(/integrations: \[styleframe\(\)\]/);
		expect(config).toMatch(/^\/\/ @ts-check\n/);
		expect(says).toContain("Updated Astro config file.");
		expect(says).not.toContain("by hand");
	});

	it.each([
		["astro", "astro.config.mjs"],
		["nuxt", "nuxt.config.ts"],
	] as const)("leaves the Vite config alone in an app that reads %s's", async (starter, file) => {
		const viteConfig = `export default { plugins: [] };\n`;
		await copyStarter(starter);
		await write("vite.config.ts", viteConfig);
		await init();

		expect(await read(file)).toContain(`styleframe/plugin/${starter}`);
		expect(await read("vite.config.ts")).toBe(viteConfig);
	});

	it("links to the Astro steps when it can't edit Astro's config", async () => {
		await copyStarter("astro");
		await write("astro.config.mjs", `export default makeConfig();\n`);
		const says = await init();

		expect(says).toContain("Styleframe isn't in your build yet");
		expect(says).toContain(ASTRO_GUIDE);
		expect(says).not.toContain("Updated Astro config file.");
	});

	it("says that an Angular app's build has no Styleframe, and edits the app's tsconfig", async () => {
		await copyStarter("angular");
		const says = await init();

		expect(says).toContain("Styleframe isn't in your build yet");
		expect(says).toContain(CUSTOM_GUIDE);
		expect(await read("tsconfig.json")).toBe(await readFixture("angular", "tsconfig.json"));
		expect((await readJsonc("tsconfig.app.json")).include).toEqual([
			"src/**/*.ts",
			...STYLEFRAME_INCLUDES,
		]);
	});

	it.each(["nuxt", "nuxt3"] as const)("leaves a %s app's tsconfig.json alone", async (starter) => {
		await copyStarter(starter);
		const says = await init();

		expect(await read("tsconfig.json")).toBe(await readFixture(starter, "tsconfig.json"));
		expect(await read("nuxt.config.ts")).toContain("styleframe/plugin/nuxt");
		expect(says).not.toContain("tsconfig");
		expect(says).not.toContain("by hand");
	});

	it("creates no tsconfig.json in a Nuxt app", async () => {
		await copyStarter("nuxt");
		await rm(path.join(cwd, "tsconfig.json"));
		await init();

		await expect(read("tsconfig.json")).rejects.toThrow("ENOENT");
	});

	describe("tsconfig.json", () => {
		it("skips a referenced config that doesn't exist", async () => {
			await copyStarter("react-ts");
			const references = [{ path: "./.generated/tsconfig.json" }, { path: "./tsconfig.gone.json" }];
			await write(
				"tsconfig.json",
				JSON.stringify({
					files: [],
					references: [...references, { path: "./tsconfig.app.json" }],
				}),
			);
			await init();

			expect((await readJsonc("tsconfig.app.json")).include).toEqual([
				"src",
				...STYLEFRAME_INCLUDES,
			]);
		});

		it("skips a referenced folder, whose config has its own paths, and init goes on", async () => {
			await copyStarter("react-ts");
			const nested = `{ "include": ["src"] }`;
			await mkdir(path.join(cwd, "client"));
			await write("client/tsconfig.json", nested);
			const references = [
				{ path: "./client" },
				{ path: "./client/tsconfig.json" },
				{ path: "./tsconfig.app.json" },
			];
			await write("tsconfig.json", JSON.stringify({ files: [], references }));
			await init();

			expect(await read("client/tsconfig.json")).toBe(nested);
			expect((await readJsonc("tsconfig.app.json")).include).toContain("styleframe.config.ts");
			expect(await read("package.json")).toContain(`"styleframe":`);
			expect(await read("vite.config.ts")).toContain("styleframe()");
		});

		it.each([
			["files", { files: ["src/main.ts"] }, STYLEFRAME_INCLUDES],
			["an include", { include: ["src"] }, ["src", ...STYLEFRAME_INCLUDES]],
			["every file", {}, ["**/*", ...STYLEFRAME_INCLUDES]],
		])("gets the includes when it has references and %s of its own", async (_, own, include) => {
			await copyStarter("react-ts");
			await write(
				"tsconfig.json",
				JSON.stringify({ ...own, references: [{ path: "./tsconfig.app.json" }] }),
			);
			await init();

			expect((await readJsonc("tsconfig.json")).include).toEqual(include);
			expect((await readJsonc("tsconfig.app.json")).include).toEqual(["src"]);
		});

		it("is left alone when it lists references and an empty include", async () => {
			await copyStarter("react-ts");
			const root = `{ "include": [], "references": [{ "path": "./tsconfig.app.json" }] }`;
			await write("tsconfig.json", root);
			await init();

			expect(await read("tsconfig.json")).toBe(root);
			expect((await readJsonc("tsconfig.app.json")).include).toContain("styleframe.config.ts");
		});

		it("isn't the one edited after an older init added an include to it", async () => {
			await copyStarter("react-ts");
			const references = [{ path: "./tsconfig.app.json" }];
			const root = JSON.stringify({ files: [], references, include: STYLEFRAME_INCLUDES });
			await write("tsconfig.json", root);
			await init();

			expect(await read("tsconfig.json")).toBe(root);
			expect((await readJsonc("tsconfig.app.json")).include).toContain("styleframe.config.ts");
		});

		it("gets the includes when its files list is empty and it has no references", async () => {
			await write("tsconfig.json", `{ "files": [] }`);
			await init();

			expect((await readJsonc("tsconfig.json")).include).toEqual(STYLEFRAME_INCLUDES);
		});

		it("keeps its CRLF line endings", async () => {
			await write("tsconfig.json", `{\r\n  "include": ["src"]\r\n}\r\n`);
			await init();

			const after = await read("tsconfig.json");
			expect(after).toContain("styleframe.config.ts");
			expect(after.replaceAll("\r\n", "")).not.toContain("\n");
		});

		it("keeps the mapping for `virtual:styleframe` it has", async () => {
			const paths = { "virtual:styleframe": ["./mine.d.ts"] };
			await write("package.json", JSON.stringify({ dependencies: starters["vue-ts"] }));
			await write("tsconfig.json", JSON.stringify({ compilerOptions: { paths } }));
			await init();

			expect((await readJsonc("tsconfig.json")).compilerOptions.paths).toEqual(paths);
		});

		it("skips a referenced config for one kind of file in src", async () => {
			await copyStarter("angular");
			const references = [{ path: "./tsconfig.spec.json" }, { path: "./tsconfig.app.json" }];
			await write("tsconfig.json", JSON.stringify({ files: [], references }));
			await init();

			expect(await read("tsconfig.spec.json")).toBe(
				await readFixture("angular", "tsconfig.spec.json"),
			);
			expect((await readJsonc("tsconfig.app.json")).include).toContain("styleframe.config.ts");
		});

		it.each([
			[
				"no reference covers src",
				`{ "files": [], "references": [{ "path": "./tsconfig.node.json" }] }`,
			],
			["it isn't valid", `{ "compilerOptions": `],
			["it holds no object", `null`],
		])("is left alone when %s, with a link, and init goes on", async (_, tsconfig) => {
			await copyStarter("react-ts");
			await write("tsconfig.json", tsconfig);
			const says = await init();

			expect(await read("tsconfig.json")).toBe(tsconfig);
			expect(await read("tsconfig.node.json")).not.toContain("styleframe");
			expect(says).toContain(`${VITE_GUIDE}#configure-typescript`);
			expect(await read("package.json")).toContain(`"styleframe":`);
			expect(await read("vite.config.ts")).toContain("styleframe()");
		});

		it("keeps checking the whole app when it named no files", async () => {
			await write("tsconfig.json", `{\n  // Strict\n  "compilerOptions": { "strict": true }\n}\n`);
			await init();

			expect(await read("tsconfig.json")).toContain("// Strict");
			expect((await readJsonc("tsconfig.json")).include).toEqual(["**/*", ...STYLEFRAME_INCLUDES]);
		});

		it("is created when there is none", async () => {
			await init();

			expect((await readJsonc("tsconfig.json")).include).toEqual(STYLEFRAME_INCLUDES);
		});
	});

	describe("vite.config", () => {
		const define = (config: string) =>
			`import { defineConfig } from "vite";\nexport default defineConfig(${config});\n`;

		it.each([
			["an object", "ts", define(`{ plugins: [] }`)],
			["an object with no plugins", "ts", define(`{ base: "/app" }`)],
			["a .js file", "js", define(`{ plugins: [] }`)],
			["an .mts file", "mts", define(`{ plugins: [] }`)],
			["an .mjs file", "mjs", define(`{ plugins: [] }`)],
			["a plain object", "ts", `export default { plugins: [] };\n`],
			["a variable", "ts", `const config = { plugins: [] };\nexport default config;\n`],
			["a list in a variable", "ts", `const plugins = [];\n${define(`{ plugins }`)}`],
			["satisfies", "ts", `export default { plugins: [] } satisfies UserConfig;\n`],
			["an arrow with an object", "ts", define(`() => ({ plugins: [] })`)],
			["an arrow with one return", "ts", define(`({ mode }) => {\n  return { plugins: [] };\n}`)],
			["an async function", "ts", define(`async function () {\n  return { plugins: [] };\n}`)],
			[
				"a function that returns a variable",
				"ts",
				define(`() => {\n  const config = { plugins: [] };\n  return config;\n}`),
			],
			[
				"a function with another one in it",
				"ts",
				define(`() => {\n  const id = () => {\n    return 1;\n  };\n  return { plugins: [] };\n}`),
			],
			["a spread before the plugins", "ts", define(`{ ...shared, plugins: [] }`)],
		])("gets the plugin once: %s", async (_, extension, code) => {
			const file = `vite.config.${extension}`;
			await write(file, code);

			expect(await init()).toContain("Updated Vite config file.");
			expect((await read(file)).match(/styleframe\(\)/g)).toHaveLength(1);

			expect(await init()).not.toContain("by hand");
			expect((await read(file)).match(/styleframe\(\)/g)).toHaveLength(1);
		});

		it.each([
			[
				"two returns",
				define(
					`({ command }) => {\n  if (command === "serve") return { plugins: [] };\n  return { plugins: [] };\n}`,
				),
			],
			["plugins that aren't a list", define(`{ plugins: [null].filter(Boolean) }`)],
			["a spread after the plugins", define(`{ plugins: [], ...shared }`)],
			["a spread and no plugins", define(`{ ...shared }`)],
			["a variable that can change", `let config = { plugins: [] };\nexport default config;\n`],
			["an unknown function", `export default makeConfig({ plugins: [] });\n`],
			["CommonJS", `module.exports = { plugins: [] };\n`],
			["the plugin's name taken", `import styleframe from "./mine";\n${define(`{ plugins: [] }`)}`],
			["a syntax error", `export default {`],
			["an empty file", ``],
		])("is left alone, with a link to the guide: %s", async (_, code) => {
			await write("vite.config.ts", code);
			const says = await init();

			expect(await read("vite.config.ts")).toBe(code);
			expect(says).toContain("Styleframe isn't in your build yet");
			expect(says).toContain(VITE_GUIDE);
			expect(says).not.toContain("Updated Vite config file.");
		});

		it("gets the plugin in the function's own variable, not one outside with its name", async () => {
			const outer = `const config = { plugins: [] };`;
			await write(
				"vite.config.ts",
				`${outer}\n${define(`() => {\n  const config = { plugins: [one()] };\n  return config;\n}`)}`,
			);
			await init();

			const after = await read("vite.config.ts");
			expect(after).toContain(outer);
			expect(after).toContain("plugins: [one(), styleframe()]");
		});

		it("already has the plugin when a list it can't edit calls it", async () => {
			const code = `import sf from "@styleframe/plugin/vite";\n${define(`{ plugins: [sf()].filter(Boolean) }`)}`;
			await write("vite.config.ts", code);
			const says = await init();

			expect(await read("vite.config.ts")).toBe(code);
			expect(says).toContain(`"vite.config.ts" already has Styleframe.`);
		});
	});
});
