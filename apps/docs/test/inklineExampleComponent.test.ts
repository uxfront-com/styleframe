// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	computed,
	createApp,
	h,
	nextTick,
	onMounted,
	onUnmounted,
	reactive,
	ref,
	useTemplateRef,
	watch,
} from "vue";
import type { App } from "vue";

import InklineExample from "../app/components/content/InklineExample.vue";

const VUE_PREVIEW = "https://vue.preview.inkline.io";
const REACT_PREVIEW = "https://react.preview.inkline.io";
const DEFAULT_HEIGHT = "260px";

const colorMode = reactive({ value: "light" });
let enterViewport: () => void;
let app: App;

function mount(props: { target?: string } = {}) {
	const reactiveProps = reactive({
		example: "src/components/button/examples/ButtonDefault",
		title: "Button",
		...props,
	});
	app = createApp({ render: () => h(InklineExample, reactiveProps) });
	const root = document.createElement("div");
	document.body.append(root);
	app.mount(root);
	return reactiveProps;
}

async function mountInView(props: { target?: string } = {}) {
	const reactiveProps = mount(props);
	await nextTick();
	enterViewport();
	await nextTick();

	const iframe = document.querySelector("iframe")!;
	const postMessage = vi.spyOn(iframe.contentWindow!, "postMessage").mockReturnValue();
	return { props: reactiveProps, iframe, postMessage };
}

async function report(height: number, origin: string, source: Window | null) {
	window.dispatchEvent(
		new MessageEvent("message", {
			data: { type: "unframework:embed", kind: "resize", height },
			origin,
			source,
		}),
	);
	await nextTick();
	return document.querySelector<HTMLElement>(".inkline-example")!.style.height;
}

beforeEach(() => {
	colorMode.value = "light";
	// Nuxt imports these into the component when it builds the site.
	const vueImports = { computed, onMounted, onUnmounted, ref, useTemplateRef, watch };
	for (const [name, value] of Object.entries(vueImports)) {
		vi.stubGlobal(name, value);
	}
	vi.stubGlobal("useColorMode", () => colorMode);
	// jsdom has no layout, so the test says when the frame nears the viewport.
	vi.stubGlobal(
		"IntersectionObserver",
		class {
			constructor(callback: (entries: Array<{ isIntersecting: boolean }>) => void) {
				enterViewport = () => callback([{ isIntersecting: true }]);
			}
			observe() {}
			disconnect() {}
		},
	);
});

afterEach(() => {
	app.unmount();
	document.body.replaceChildren();
	vi.unstubAllGlobals();
});

describe("InklineExample", () => {
	it("loads the default target from Vue's own preview", async () => {
		const { iframe } = await mountInView();

		expect(new URL(iframe.src).origin).toBe(VUE_PREVIEW);
		expect(new URL(iframe.src).pathname).toBe("/embed.html");
	});

	it("loads another target from that target's own preview", async () => {
		const { iframe } = await mountInView({ target: "react" });

		expect(new URL(iframe.src).origin).toBe(REACT_PREVIEW);
	});

	it("takes the height its example reports", async () => {
		const { iframe } = await mountInView();

		expect(await report(480, VUE_PREVIEW, iframe.contentWindow)).toBe("480px");
	});

	it.each([REACT_PREVIEW, "https://preview.inkline.io", "https://example.com"])(
		"ignores a height from %s",
		async (origin) => {
			const { iframe } = await mountInView();

			expect(await report(480, origin, iframe.contentWindow)).toBe(DEFAULT_HEIGHT);
		},
	);

	it("ignores a height from another window", async () => {
		await mountInView();

		expect(await report(480, VUE_PREVIEW, window)).toBe(DEFAULT_HEIGHT);
	});

	it("sends a color mode change to its target's preview, without a reload", async () => {
		const { iframe, postMessage } = await mountInView({ target: "react" });
		const { src } = iframe;

		colorMode.value = "dark";
		await nextTick();

		expect(postMessage.mock.calls).toEqual([
			[{ type: "unframework:embed", kind: "theme", theme: "dark" }, REACT_PREVIEW],
		]);
		expect(iframe.src).toBe(src);
	});

	it("keeps to the preview it loaded when its target changes later", async () => {
		const { props, iframe, postMessage } = await mountInView();

		props.target = "react";
		await nextTick();
		colorMode.value = "dark";
		await nextTick();

		expect(new URL(iframe.src).origin).toBe(VUE_PREVIEW);
		expect(postMessage.mock.calls.map(([, origin]) => origin)).toEqual([VUE_PREVIEW]);
		expect(await report(480, VUE_PREVIEW, iframe.contentWindow)).toBe("480px");
	});
});
