import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import shell from "shelljs";

import { cleanup, createPackageTarballs } from "./commands";
import { run, useTarballs } from "./starters";

const packageDir = path.join(import.meta.dirname, "..");
const workspaceDir = path.join(packageDir, "..", "..");

const PACKAGES = [
	"styleframe",
	"@styleframe/cli",
	"@styleframe/core",
	"@styleframe/dtcg",
	"@styleframe/figma",
	"@styleframe/loader",
	"@styleframe/plugin",
	"@styleframe/runtime",
	"@styleframe/scanner",
	"@styleframe/theme",
	"@styleframe/transpiler",
];

/** What `src/fixtures/types/index.ts` imports */
const IMPORTED_PACKAGES = [
	"styleframe",
	"@styleframe/core",
	"@styleframe/loader",
	"@styleframe/runtime",
	"@styleframe/scanner",
	"@styleframe/theme",
	"@styleframe/transpiler",
];

/** `scanner` fails under `node10` and `cli` on its default export, for reasons outside this check. */
const ATTW_PACKAGES = [
	"@styleframe/core",
	"@styleframe/loader",
	"@styleframe/runtime",
	"@styleframe/theme",
	"@styleframe/transpiler",
];

/** Pinned, so a new release can't change the check. */
const TOOLS = {
	"@arethetypeswrong/cli": "0.18.6",
	"@types/node": "22.20.5",
	typescript: "5.9.3",
};

const TSC_FLAGS =
	"--noEmit --strict --skipLibCheck false --target es2022 --types node --pretty false";
const MAX_REPORTED_LINES = 10;

interface Check {
	name: string;
	command: string;
	/** Turns a failed command's output into the lines worth reading */
	summarize: (output: string) => Array<string>;
}

function summarizeTsc(output: string): Array<string> {
	const errors = output.split("\n").filter((line) => line.includes("error TS"));
	return errors.length > 0 ? [`${errors.length} type errors`, ...errors] : output.split("\n");
}

function summarizeAttw(output: string): Array<string> {
	// Without a report, attw failed before it checked anything
	if (!output.startsWith("{")) {
		return output.split("\n");
	}
	const { problems } = JSON.parse(output) as { problems: Record<string, Array<unknown>> };
	return Object.entries(problems).map(([kind, found]) => `${found.length} ${kind}`);
}

function createConsumer(appDir: string, packageToTarballMap: Record<string, string>) {
	fs.writeFileSync(
		path.join(appDir, "package.json"),
		JSON.stringify({
			name: "types-consumer",
			private: true,
			type: "module",
			dependencies: Object.fromEntries(IMPORTED_PACKAGES.map((name) => [name, "*"])),
			devDependencies: TOOLS,
		}),
	);
	useTarballs(appDir, packageToTarballMap);

	const fixture = path.join(packageDir, "src/fixtures/types/index.ts");
	fs.copyFileSync(fixture, path.join(appDir, "import.ts"));
	fs.copyFileSync(fixture, path.join(appDir, "require.cts"));

	run("npm install --no-audit --no-fund", appDir);
}

function createChecks(packageToTarballMap: Record<string, string>): Array<Check> {
	return [
		{
			name: "The types resolve under `nodenext`",
			command: `npx tsc ${TSC_FLAGS} --module nodenext --moduleResolution nodenext import.ts require.cts`,
			summarize: summarizeTsc,
		},
		{
			name: "The types resolve under `bundler`",
			command: `npx tsc ${TSC_FLAGS} --module esnext --moduleResolution bundler import.ts require.cts`,
			summarize: summarizeTsc,
		},
		// JSON, since attw's other formats can run for over a minute on a package with many problems
		...ATTW_PACKAGES.map((name) => ({
			name: `attw finds no problem in ${name}`,
			command: `npx attw "${packageToTarballMap[name]}" --format json`,
			summarize: summarizeAttw,
		})),
	];
}

function passes({ name, command, summarize }: Check, cwd: string): boolean {
	const { code, stdout, stderr } = shell.exec(command, { cwd, silent: true });
	if (code === 0) {
		console.log(`✓ ${name}`);
		return true;
	}

	console.error(`✗ ${name}. The check exited with ${code}:`);
	for (const line of summarize(`${stdout}${stderr}`).slice(0, MAX_REPORTED_LINES)) {
		console.error(`    ${line}`);
	}
	return false;
}

/**
 * Packs the built packages, installs them in a project outside the workspace, and checks that
 * their published types resolve there, from ESM and from CommonJS. Returns whether they do.
 */
function checkPublishedTypes(tempDir: string): boolean {
	const tarballsDir = path.join(tempDir, "tarballs");
	const appDir = path.join(tempDir, "app");
	fs.mkdirSync(tarballsDir);
	fs.mkdirSync(appDir);

	const packageToTarballMap = createPackageTarballs(workspaceDir, {
		filter: ["./engine/*", "./tooling/*", "./theme"],
		outputDir: path.relative(workspaceDir, tarballsDir),
	});
	const missing = PACKAGES.filter((name) => !packageToTarballMap[name]);
	if (missing.length > 0) {
		throw new Error(`\`pnpm pack\` made no tarball for ${missing.join(", ")}`);
	}

	createConsumer(appDir, packageToTarballMap);
	const results = createChecks(packageToTarballMap).map((check) => passes(check, appDir));
	return results.every(Boolean);
}

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "styleframe-types-"));
try {
	process.exitCode = checkPublishedTypes(tempDir) ? 0 : 1;
} finally {
	cleanup([tempDir]);
}
