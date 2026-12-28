import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import {
	inklineExampleHeight,
	inklineExampleThemeMessage,
	inklineExampleUrl,
	inklinePreviewOrigin,
} from "../app/utils/inklineExample";

const example = "src/components/button/examples/ButtonDefault";

function query(url: string) {
	const parsed = new URL(url);
	return { parsed, params: parsed.searchParams };
}

describe("inklinePreviewOrigin", () => {
	it.each(["react", "vue", "svelte", "solid", "angular", "qwik", "astro"])(
		"is the %s target's own preview",
		(target) => {
			expect(inklinePreviewOrigin(target)).toBe(`https://${target}.preview.inkline.io`);
		},
	);
});

describe("inklineExampleUrl", () => {
	it.each(["vue", "react"])("points at the embed page of the %s preview", (target) => {
		const { parsed } = query(inklineExampleUrl({ example, target, theme: "light" }));

		expect(parsed.origin).toBe(`https://${target}.preview.inkline.io`);
		expect(parsed.pathname).toBe("/embed.html");
	});

	it("passes the example, the target, the theme and resize", () => {
		const { params } = query(inklineExampleUrl({ example, target: "vue", theme: "light" }));

		expect(params.get("example")).toBe(example);
		expect(params.get("target")).toBe("vue");
		expect(params.get("theme")).toBe("light");
		expect(params.get("resize")).toBe("true");
		expect(params.has("controls")).toBe(false);
	});

	it("starts the frame in dark mode", () => {
		const { params } = query(inklineExampleUrl({ example, target: "vue", theme: "dark" }));

		expect(params.get("theme")).toBe("dark");
	});

	it("adds controls only when asked", () => {
		const withControls = query(
			inklineExampleUrl({
				example,
				target: "vue",
				theme: "light",
				controls: true,
			}),
		);
		const without = query(
			inklineExampleUrl({
				example,
				target: "vue",
				theme: "light",
				controls: false,
			}),
		);

		expect(withControls.params.get("controls")).toBe("true");
		expect(without.params.has("controls")).toBe(false);
	});

	it("encodes the example id as a query value", () => {
		const url = inklineExampleUrl({
			example: "a/b c&d=e",
			target: "vue",
			theme: "light",
		});

		expect(url).toContain("example=a%2Fb+c%26d%3De");
		expect(query(url).params.get("example")).toBe("a/b c&d=e");
	});
});

describe("inklineExampleThemeMessage", () => {
	it("is the embed's theme message", () => {
		expect(inklineExampleThemeMessage("dark")).toEqual({
			type: "unframework:embed",
			kind: "theme",
			theme: "dark",
		});
	});
});

describe("inklineExampleHeight", () => {
	const frame = {} as Window;
	const resize = (height: unknown) => ({
		type: "unframework:embed",
		kind: "resize",
		height,
	});
	const event = (overrides: Partial<Pick<MessageEvent, "data" | "origin" | "source">> = {}) => ({
		data: resize(480),
		origin: "https://vue.preview.inkline.io",
		source: frame,
		...overrides,
	});

	it("returns the height of the frame's resize message", () => {
		expect(inklineExampleHeight(event(), frame, "vue")).toBe(480);
	});

	it.each([
		"https://example.com",
		"https://preview.inkline.io",
		"https://react.preview.inkline.io",
		"http://vue.preview.inkline.io",
		"https://vue.preview.inkline.io.example.com",
		"null",
	])("ignores a message from the origin %s", (origin) => {
		expect(inklineExampleHeight(event({ origin }), frame, "vue")).toBeNull();
	});

	it("ignores a message from another window", () => {
		expect(inklineExampleHeight(event({ source: {} as Window }), frame, "vue")).toBeNull();
	});

	it("ignores every message before the frame exists", () => {
		expect(inklineExampleHeight(event({ source: null }), null, "vue")).toBeNull();
		expect(inklineExampleHeight(event(), undefined, "vue")).toBeNull();
	});

	it("ignores another message type or kind", () => {
		expect(
			inklineExampleHeight(
				event({ data: { ...resize(480), type: "styleframe:height" } }),
				frame,
				"vue",
			),
		).toBeNull();
		expect(
			inklineExampleHeight(event({ data: { ...resize(480), kind: "theme" } }), frame, "vue"),
		).toBeNull();
		expect(inklineExampleHeight(event({ data: null }), frame, "vue")).toBeNull();
	});

	it.each([0, -10, Number.NaN, Number.POSITIVE_INFINITY, "480", undefined])(
		"ignores the height %s",
		(height) => {
			expect(inklineExampleHeight(event({ data: resize(height) }), frame, "vue")).toBeNull();
		},
	);
});

describe("InklineExample.vue", () => {
	const source = readFileSync(
		new URL("../app/components/content/InklineExample.vue", import.meta.url),
		"utf8",
	);
	const containerRule = source.match(/\n\.inkline-example \{([^}]*)\}/)?.[1];

	// The container takes the height the frame reports. With its border inside
	// that height, the frame would be 2px short and its content would scroll.
	it("keeps the container's border outside the frame's height", () => {
		expect(containerRule).toBeDefined();
		expect(containerRule).toMatch(/box-sizing:\s*content-box;/);
	});
});
