import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import type { Styleframe } from "@styleframe/core";
import { isSelector } from "@styleframe/core";
import { clearJitiCache, createSharedJiti, loadExtensionModule } from "@styleframe/loader";

const VIRTUAL_MODULE_ID = "virtual:styleframe";

// The shim runs in jiti's module context, so it reads the instance from here
const INSTANCE_KEY = "__STYLEFRAME_CLI_INSTANCE__";

const SHIM = `export function styleframe() {
	return globalThis["${INSTANCE_KEY}"];
}

export default { styleframe };
`;

/**
 * Loads `*.styleframe.ts` files in order into the config's instance. Each
 * file's `virtual:styleframe` import resolves to a shim whose `styleframe()`
 * returns that instance, as the plugin's extension face does.
 *
 * @throws When a file fails to load, or exports a name the config or another
 * file exports
 */
export async function loadExtensionFiles(
	instance: Styleframe,
	configFile: string,
	files: Array<string>,
): Promise<void> {
	const shimDir = await mkdtemp(path.join(tmpdir(), "styleframe-cli-"));
	const shimPath = path.join(shimDir, "virtual-styleframe.mjs");
	await writeFile(shimPath, SHIM);

	const globals = globalThis as Record<string, unknown>;
	globals[INSTANCE_KEY] = instance;

	try {
		// One module cache, so a file imported by two others runs once
		const jiti = createSharedJiti({ alias: { [VIRTUAL_MODULE_ID]: shimPath } });
		// The cache outlives this call, and each file has to run against this instance
		clearJitiCache(jiti, ...files);
		// Loading the config marked what it exports with `_exportName`
		const exportedBy = new Map<string, string>();
		for (const token of [...instance.root.recipes, ...instance.root.children.filter(isSelector)]) {
			if (token._exportName) {
				exportedBy.set(token._exportName, configFile);
			}
		}

		for (const file of files) {
			const { exports } = await loadExtensionModule(file, { jiti });

			for (const name of exports.keys()) {
				const other = exportedBy.get(name);
				if (other) {
					throw new Error(
						`"${name}" is exported by both "${path.relative(process.cwd(), other)}" and "${path.relative(process.cwd(), file)}". Rename one of them.`,
					);
				}
				exportedBy.set(name, file);
			}
		}
	} finally {
		delete globals[INSTANCE_KEY];
		await rm(shimDir, { recursive: true, force: true });
	}
}
