import type { Plugin } from "vite";
import { afterEach, describe, expect, it, vi } from "vitest";

import { RESOLVED_VIRTUAL_CONSUMER_ID } from "../src/plugin/constants";

const TYPED_MODULE = `export const size: string = "md" as const;`;

async function transformVirtualModule(): Promise<string> {
	const { default: styleframe } = await import("../src/vite");
	const plugin = styleframe() as Plugin;
	const transform = plugin.transform as unknown as (
		code: string,
		id: string,
	) => Promise<{ code: string }>;

	return (await transform(TYPED_MODULE, RESOLVED_VIRTUAL_CONSUMER_ID)).code;
}

describe("the virtual module's TypeScript", () => {
	afterEach(() => {
		vi.doUnmock("vite");
		vi.resetModules();
	});

	it("is transformed with Oxc on Vite 8", async () => {
		expect(await transformVirtualModule()).toMatch(/^export const size = "md";/);
	});

	it("is transformed with esbuild on Vite 7, which has no `transformWithOxc`", async () => {
		const transformWithEsbuild = vi.fn(async () => ({ code: "from esbuild", map: null }));
		vi.doMock("vite", () => ({ transformWithOxc: undefined, transformWithEsbuild }));

		expect(await transformVirtualModule()).toBe("from esbuild");
		expect(transformWithEsbuild).toHaveBeenCalledWith(TYPED_MODULE, RESOLVED_VIRTUAL_CONSUMER_ID, {
			loader: "ts",
		});
	});
});
