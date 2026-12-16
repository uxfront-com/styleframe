import consola from "consola";

import { DOCS_INSTALLATION_ASTRO_URL } from "../../constants";
import { addPluginToConfig } from "./config";
import { reportConfigEdit } from "./report";

export async function initializeAstroFrameworkFile(file: string) {
	consola.success("Astro environment detected.");

	reportConfigEdit(await addPluginToConfig(file, { key: "integrations", adapter: "astro" }), {
		framework: "Astro",
		file,
		guideUrl: DOCS_INSTALLATION_ASTRO_URL,
	});
}
