import { fileURLToPath } from "node:url";

import vue from "@vitejs/plugin-vue";
import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
	plugins: [vue()],
	resolve: {
		alias: { "~": fileURLToPath(new URL("./app", import.meta.url)) },
	},
	test: {
		include: ["test/**/*.test.ts"],
		// Compiled-output guards require a prior `nuxt build`; they run via the
		// `test:build` script (see vitest.build.config.ts), not the default run.
		exclude: [...configDefaults.exclude, "test/**/*.build.test.ts"],
	},
});
