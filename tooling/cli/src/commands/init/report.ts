import path from "node:path";

import consola from "consola";

import type { ConfigEdit } from "./config";

/** Says that the app's own build has no Styleframe yet, and links to the steps by hand. */
export function warnNotInBuild(reason: string, guideUrl: string) {
	consola.warn(
		`Styleframe isn't in your build yet: ${reason}. Add it by hand with these steps: ${guideUrl}`,
	);
}

export function reportConfigEdit(
	edit: ConfigEdit,
	{ framework, file, guideUrl }: { framework: string; file: string; guideUrl: string },
) {
	const name = path.basename(file);

	if (edit === "added") {
		consola.success(`Updated ${framework} config file.`);
	} else if (edit === "present") {
		consola.info(`"${name}" already has Styleframe.`);
	} else {
		warnNotInBuild(`"${name}" isn't a config that init can edit`, guideUrl);
	}
}
