import { qwikCity } from "@builder.io/qwik-city/vite";
import { qwikVite } from "@builder.io/qwik/optimizer";
/**
 * This is the base config for vite.
 * When building, the adapter config is used which loads this file and extends it.
 */
import { defineConfig } from "vite";
import type { UserConfig } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig((): UserConfig => {
	return {
		plugins: [qwikCity(), qwikVite(), tsconfigPaths({ root: "." })],
		// This tells Vite which dependencies to pre-build in dev mode.
		optimizeDeps: {
			exclude: [],
		},
	};
});
