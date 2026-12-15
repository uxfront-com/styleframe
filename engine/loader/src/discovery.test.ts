import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { discoverStyleframeFiles, sortByLoadOrder } from "./discovery";

describe("discoverStyleframeFiles", () => {
	let cwd: string;

	const touch = async (file: string) => {
		await mkdir(path.dirname(path.join(cwd, file)), { recursive: true });
		await writeFile(path.join(cwd, file), "");
	};

	const discover = async (include: Array<string> = [], exclude: Array<string> = []) =>
		(await discoverStyleframeFiles({ cwd, include, exclude }))
			.map((file) => path.relative(cwd, file))
			.sort();

	beforeEach(async () => {
		cwd = await mkdtemp(path.join(tmpdir(), "styleframe-loader-discovery-"));
		await touch("button.styleframe.ts");
		await touch("src/card/card.styleframe.ts");
		await touch("src/card/card.ts");
		await touch("node_modules/pkg/badge.styleframe.ts");
		await touch("dist/badge.styleframe.ts");
	});

	afterEach(async () => {
		await rm(cwd, { recursive: true, force: true });
	});

	it("finds *.styleframe.ts files at any depth by default, skipping node_modules and dist", async () => {
		expect(await discover()).toEqual(["button.styleframe.ts", "src/card/card.styleframe.ts"]);
	});

	it("takes include globs in place of the default", async () => {
		expect(await discover(["src/**/*.ts"])).toEqual([
			"src/card/card.styleframe.ts",
			"src/card/card.ts",
		]);
	});

	it("skips files that match an exclude glob", async () => {
		expect(await discover([], ["src/**"])).toEqual(["button.styleframe.ts"]);
	});

	it("returns absolute paths", async () => {
		const files = await discoverStyleframeFiles({ cwd, include: [], exclude: [] });

		expect(files.every((file) => path.isAbsolute(file))).toBe(true);
	});
});

describe("sortByLoadOrder", () => {
	const files = ["/b/z.styleframe.ts", "/a/b/c.styleframe.ts", "/a.styleframe.ts"];

	it("sorts alphabetically", () => {
		expect(sortByLoadOrder(files, "alphabetical")).toEqual([
			"/a.styleframe.ts",
			"/a/b/c.styleframe.ts",
			"/b/z.styleframe.ts",
		]);
	});

	it("sorts shallower files first, then alphabetically", () => {
		expect(sortByLoadOrder(files, "depth-first")).toEqual([
			"/a.styleframe.ts",
			"/b/z.styleframe.ts",
			"/a/b/c.styleframe.ts",
		]);
	});

	it("leaves the input unchanged", () => {
		const input = [...files];
		sortByLoadOrder(input, "alphabetical");

		expect(input).toEqual(files);
	});
});
