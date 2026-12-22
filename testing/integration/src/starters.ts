import fs from "node:fs";
import path from "node:path";

import shell from "shelljs";

interface Starter {
	name: string;
	/** Creates the app in a folder called `name`. Pinned, so a new template can't change the test. */
	create: string;
	/** Imports the CSS in the app's own code */
	importCss?: (appDir: string) => void;
	/** Commands that have to pass once the app builds */
	checks?: Array<string>;
	/** What `init` says when it sets up no build, so the app's output has no Styleframe in it */
	noBuildMessage?: string;
}

const CSS_IMPORT = `import "virtual:styleframe.css";`;

const STYLEFRAME_CONFIG = `import { styleframe } from "styleframe";
const s = styleframe();
s.selector(".from-config", { outlineColor: "rebeccapurple" });
export default s;
`;

const prependTo = (file: string) => (appDir: string) => {
	const filePath = path.join(appDir, file);
	fs.writeFileSync(filePath, `${CSS_IMPORT}\n${fs.readFileSync(filePath, "utf8")}`);
};

const replace = (file: string, content: string) => (appDir: string) =>
	fs.writeFileSync(path.join(appDir, file), content);

const STARTERS: Array<Starter> = [
	{
		name: "react-ts",
		create: "npm create -y vite@9.4.1 react-ts -- --template react-ts --no-interactive",
		importCss: prependTo("src/main.tsx"),
	},
	{
		name: "vue-ts",
		create: "npm create -y vite@9.4.1 vue-ts -- --template vue-ts --no-interactive",
		importCss: prependTo("src/main.ts"),
	},
	{
		name: "qwik",
		create: "npm create -y qwik@1.20.5 empty ./qwik",
		importCss: prependTo("src/root.tsx"),
	},
	{
		name: "astro",
		create: "npm create -y astro@5.3.3 astro -- --template minimal --no-install --no-git --yes",
		importCss: replace("src/pages/index.astro", `---\n${CSS_IMPORT}\n---\n<h1>Hi</h1>\n`),
	},
	{
		name: "angular",
		create: "npx -y @angular/cli@22.3.1 new angular --defaults --skip-install --skip-git",
		noBuildMessage: "Styleframe isn't in your build yet",
	},
	{
		name: "nuxt",
		create:
			"npm create -y nuxt@4.2.0 nuxt -- --template minimal --no-install --packageManager npm --gitInit false --no-modules",
		importCss: replace(
			"app/app.vue",
			`<script setup lang="ts">\n${CSS_IMPORT}\n</script>\n<template><div>Hi</div></template>\n`,
		),
		checks: ["npm install -D --no-audit --no-fund vue-tsc@3 typescript@6", "npx nuxt typecheck"],
	},
];

const ENV = {
	...process.env,
	CI: "1",
	NG_CLI_ANALYTICS: "false",
	NUXT_TELEMETRY_DISABLED: "1",
};

/** Runs a command, and throws with its output when it fails. */
export function run(command: string, cwd: string): string {
	const { code, stdout, stderr } = shell.exec(command, { cwd, env: ENV, silent: true });
	const output = `${stdout}${stderr}`;
	if (code !== 0) {
		throw new Error(`\`${command}\` exited with ${code}:\n${output}`);
	}
	return output;
}

/** Points the Styleframe packages that `init` added, and the ones those need, to the tarballs. */
export function useTarballs(appDir: string, packageToTarballMap: Record<string, string>) {
	const packageJSONFile = path.join(appDir, "package.json");
	const packageJSON = JSON.parse(fs.readFileSync(packageJSONFile, "utf8"));
	packageJSON.overrides ||= {};

	for (const [name, tarball] of Object.entries(packageToTarballMap)) {
		const dependencies = [packageJSON.dependencies, packageJSON.devDependencies].find(
			(group) => group?.[name],
		);
		if (dependencies) {
			dependencies[name] = `file:${tarball}`;
		}
		packageJSON.overrides[name] = dependencies ? `$${name}` : `file:${tarball}`;
	}

	fs.writeFileSync(packageJSONFile, JSON.stringify(packageJSON, null, 2));
}

function hasConfigStyle(appDir: string): boolean {
	return ["dist", ".output/public"].some((dir) => {
		const outputDir = path.join(appDir, dir);
		return (
			fs.existsSync(outputDir) &&
			fs
				.readdirSync(outputDir, { recursive: true, encoding: "utf8" })
				.some(
					(file) =>
						/\.(css|html)$/.test(file) &&
						fs.readFileSync(path.join(outputDir, file), "utf8").includes("from-config"),
				)
		);
	});
}

function buildStarter(
	{ name, create, importCss, checks = [], noBuildMessage }: Starter,
	cwd: string,
	cliFile: string,
	packageToTarballMap: Record<string, string>,
) {
	run(create, cwd);

	const appDir = path.join(cwd, name);
	const initOutput = run(`node "${cliFile}" init --cwd "${appDir}"`, appDir);
	useTarballs(appDir, packageToTarballMap);
	run("npm install --no-audit --no-fund", appDir);

	// The app's own build has to pass before anyone uses Styleframe in it
	run("npm run build", appDir);

	if (noBuildMessage) {
		if (!initOutput.includes(noBuildMessage)) {
			throw new Error(`\`init\` didn't say "${noBuildMessage}":\n${initOutput}`);
		}
		return;
	}

	fs.writeFileSync(path.join(appDir, "styleframe.config.ts"), STYLEFRAME_CONFIG);
	importCss?.(appDir);
	run("npm run build", appDir);
	if (!hasConfigStyle(appDir)) {
		throw new Error(`The built app has no style from styleframe.config.ts:\n${initOutput}`);
	}

	for (const check of checks) {
		run(check, appDir);
	}
}

/**
 * Runs `styleframe init` in a new app from each framework's starter, and
 * builds the app. Returns the names of the starters that failed.
 */
export function buildStarters(
	cwd: string,
	workspaceDir: string,
	packageToTarballMap: Record<string, string>,
): Array<string> {
	const cliFile = path.join(workspaceDir, "engine/styleframe/dist/cli.js");
	const failed: Array<string> = [];

	for (const starter of STARTERS) {
		try {
			buildStarter(starter, cwd, cliFile, packageToTarballMap);
			console.log(`✓ ${starter.name} builds after \`styleframe init\``);
		} catch (error) {
			console.error(`✗ ${starter.name} fails after \`styleframe init\`.`, error);
			failed.push(starter.name);
		}
	}

	return failed;
}
