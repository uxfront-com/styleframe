import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { runCommand } from "citty";
import consola from "consola";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { resolveTsc } from "../typecheck";
import buildCommand from "./build";

const fixture = (name: string) =>
	path.join(import.meta.dirname, "__fixtures__", `${name}.config.ts`);

const extensionsFixture = path.join(import.meta.dirname, "__fixtures__", "extensions");

const recipeFile = (
	name: string,
	exportName: string,
) => `import { styleframe } from "virtual:styleframe";

const s = styleframe();

s.utility("display", ({ value }) => ({ display: value }));

export const ${exportName} = s.recipe({ name: "${name}", base: { display: "block" } });

export default s;
`;

describe("build", () => {
	const originalCwd = process.cwd();
	let outDir: string;
	let cwd: string;

	beforeEach(async () => {
		outDir = await mkdtemp(path.join(tmpdir(), "styleframe-cli-build-"));
		// Discovery globs the working directory, so each test gets its own
		cwd = await mkdtemp(path.join(tmpdir(), "styleframe-cli-build-cwd-"));
		process.chdir(cwd);
		for (const level of ["info", "success", "warn", "error"] as const) {
			vi.spyOn(consola, level).mockImplementation(() => {});
		}
	});

	afterEach(async () => {
		process.chdir(originalCwd);
		process.exitCode = undefined;
		vi.restoreAllMocks();
		await rm(outDir, { recursive: true, force: true });
		await rm(cwd, { recursive: true, force: true });
		await rm(path.join(extensionsFixture, "styleframe"), { recursive: true, force: true });
	});

	async function run(entry: string, outputDir = outDir, ...flags: Array<string>) {
		await runCommand(buildCommand, { rawArgs: [entry, "-o", outputDir, ...flags] });
		return process.exitCode;
	}

	it("builds a clean config and exits 0", async () => {
		expect(await run(fixture("clean"))).toBeUndefined();
		expect(consola.warn).not.toHaveBeenCalled();
		expect(await readdir(outDir)).toEqual(["index.css", "index.ts"]);
	});

	it("prints each diagnostic once as a warning line and still builds", async () => {
		expect(await run(fixture("problems"))).toBeUndefined();

		expect(vi.mocked(consola.warn).mock.calls).toEqual([
			[
				'unresolved-reference selector ".card" › color: Reference "@color.brnad" resolves to no variable. Did you mean "@color.brand"?',
			],
			[
				'unresolved-reference selector ".card" › border: Reference "@color.accnt" resolves to no variable.',
			],
		]);
		expect(await readdir(outDir)).toEqual(["index.css", "index.ts"]);
	});

	it("exits 1 under strict without writing files", async () => {
		expect(await run(fixture("strict"))).toBe(1);

		expect(consola.warn).toHaveBeenCalledTimes(1);
		expect(consola.error).toHaveBeenCalledWith(
			"Failed to build Styleframe: strict mode found 1 problem.",
		);
		expect(await readdir(outDir)).toEqual([]);
	});

	it("exits 1 when the build fails", async () => {
		const file = path.join(outDir, "file");
		await writeFile(file, "");

		expect(await run(fixture("clean"), path.join(file, "out"))).toBe(1);
		expect(consola.error).toHaveBeenCalledWith("Failed to build Styleframe:", expect.any(Error));
	});

	describe("*.styleframe.ts files", () => {
		it("loads them into the config's instance and exports what they export", async () => {
			process.chdir(extensionsFixture);

			expect(await run("styleframe.config.ts", "styleframe")).toBeUndefined();

			const ts = await readFile(path.join(extensionsFixture, "styleframe", "index.ts"), "utf8");
			const css = await readFile(path.join(extensionsFixture, "styleframe", "index.css"), "utf8");
			expect(ts).toContain("export const buttonRecipe");
			expect(css).toContain(String.raw`._display\:\[inline-flex\]`);
			expect(css).toContain(String.raw`._background\:color\.primary`);
		});

		it("writes an output that stands in for virtual:styleframe under a paths mapping", async () => {
			process.chdir(extensionsFixture);
			expect(await run("styleframe.config.ts", "styleframe")).toBeUndefined();

			const tsc = resolveTsc(path.join(extensionsFixture, "tsconfig.json"));
			expect(tsc).toBeDefined();
			const result = spawnSync(process.execPath, [tsc!, "--noEmit", "-p", "tsconfig.json"], {
				cwd: extensionsFixture,
				encoding: "utf8",
			});

			expect(result.stdout).toBe("");
			expect(result.status).toBe(0);
		});

		it("discovers them in nested folders, skipping node_modules", async () => {
			await mkdir(path.join(cwd, "src", "button"), { recursive: true });
			await mkdir(path.join(cwd, "node_modules", "pkg"), { recursive: true });
			await writeFile(
				path.join(cwd, "src", "button", "button.styleframe.ts"),
				recipeFile("button", "buttonRecipe"),
			);
			await writeFile(
				path.join(cwd, "node_modules", "pkg", "card.styleframe.ts"),
				recipeFile("card", "cardRecipe"),
			);

			expect(await run(fixture("clean"))).toBeUndefined();

			const ts = await readFile(path.join(outDir, "index.ts"), "utf8");
			expect(ts).toContain("export const buttonRecipe");
			expect(ts).not.toContain("cardRecipe");
		});

		it("takes --include and --exclude globs", async () => {
			await mkdir(path.join(cwd, "recipes"), { recursive: true });
			await writeFile(path.join(cwd, "button.styleframe.ts"), recipeFile("button", "buttonRecipe"));
			await writeFile(
				path.join(cwd, "recipes", "card.recipe.ts"),
				recipeFile("card", "cardRecipe"),
			);
			await writeFile(
				path.join(cwd, "recipes", "badge.recipe.ts"),
				recipeFile("badge", "badgeRecipe"),
			);

			expect(
				await run(
					fixture("clean"),
					outDir,
					"--include",
					"recipes/*.recipe.ts",
					"--exclude",
					"**/badge.*",
				),
			).toBeUndefined();

			const ts = await readFile(path.join(outDir, "index.ts"), "utf8");
			expect(ts).toContain("export const cardRecipe");
			expect(ts).not.toContain("buttonRecipe");
			expect(ts).not.toContain("badgeRecipe");
		});

		it("exits 1 when two files export the same name", async () => {
			await writeFile(path.join(cwd, "a.styleframe.ts"), recipeFile("button", "buttonRecipe"));
			await writeFile(path.join(cwd, "b.styleframe.ts"), recipeFile("other", "buttonRecipe"));

			expect(await run(fixture("clean"))).toBe(1);
			expect(consola.error).toHaveBeenCalledWith(
				"Failed to build Styleframe:",
				expect.objectContaining({
					message: expect.stringContaining('"buttonRecipe" is exported by both'),
				}),
			);
			expect(await readdir(outDir)).toEqual([]);
		});

		it("exits 1 when a file exports a name the config exports", async () => {
			await writeFile(
				path.join(cwd, "card.styleframe.ts"),
				`import { styleframe } from "virtual:styleframe";

const s = styleframe();

export const brandSelector = s.selector(".card", { display: "flex" });

export default s;
`,
			);

			expect(await run(path.join(extensionsFixture, "styleframe.config.ts"))).toBe(1);
			expect(consola.error).toHaveBeenCalledWith(
				"Failed to build Styleframe:",
				expect.objectContaining({
					message: expect.stringMatching(
						/"brandSelector" is exported by both ".*styleframe\.config\.ts" and "card\.styleframe\.ts"/,
					),
				}),
			);
			expect(await readdir(outDir)).toEqual([]);
		});

		it("doesn't load the config again when a glob matches it", async () => {
			process.chdir(extensionsFixture);

			expect(
				await run(
					"styleframe.config.ts",
					"styleframe",
					"--include",
					"{styleframe.config,button.styleframe}.ts",
				),
			).toBeUndefined();

			const ts = await readFile(path.join(extensionsFixture, "styleframe", "index.ts"), "utf8");
			expect(ts.match(/export const brandSelector/g)).toHaveLength(1);
			expect(ts).toContain("export const buttonRecipe");
		});

		it("loads them in alphabetical order of their paths", async () => {
			const setOrder = (value: string) => `import { styleframe } from "virtual:styleframe";

const s = styleframe();

s.selector(".order", { content: "${value}" });

export default s;
`;
			await mkdir(path.join(cwd, "a"), { recursive: true });
			await writeFile(path.join(cwd, "b.styleframe.ts"), setOrder("b"));
			await writeFile(path.join(cwd, "a", "z.styleframe.ts"), setOrder("a/z"));

			expect(await run(fixture("clean"))).toBeUndefined();

			const css = await readFile(path.join(outDir, "index.css"), "utf8");
			expect(css.indexOf("content: a/z;")).toBeGreaterThan(-1);
			expect(css.indexOf("content: a/z;")).toBeLessThan(css.indexOf("content: b;"));
		});

		it("exits 1 with the file's error when one fails to load", async () => {
			await writeFile(path.join(cwd, "broken.styleframe.ts"), 'throw new Error("boom");\n');

			expect(await run(fixture("clean"))).toBe(1);
			expect(consola.error).toHaveBeenCalledWith(
				"Failed to build Styleframe:",
				expect.objectContaining({ message: expect.stringContaining("boom") }),
			);
		});
	});
});
