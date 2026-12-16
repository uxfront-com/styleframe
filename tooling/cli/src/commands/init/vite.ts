import consola from "consola";

import { DOCS_MANUAL_INSTALLATION_VITE_URL } from "../../constants";
import { addPluginToConfig } from "./config";
import { reportConfigEdit } from "./report";

export async function initializeViteFrameworkFile(file: string) {
	consola.success("Vite environment detected.");

	reportConfigEdit(await addPluginToConfig(file, { key: "plugins", adapter: "vite" }), {
		framework: "Vite",
		file,
		guideUrl: DOCS_MANUAL_INSTALLATION_VITE_URL,
	});
}
