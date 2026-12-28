/**
 * The host of Inkline's deployed previews, which has a subdomain for each
 * framework target. The URL is the only link between the docs and Inkline: the
 * docs take no package dependency on it.
 */
const INKLINE_PREVIEW_HOST = "preview.inkline.io";

export type InklineExampleTheme = "light" | "dark";

export interface InklineExampleUrlOptions {
	/** The full example id, like `src/components/button/examples/ButtonDefault`. */
	example: string;
	/** The framework target the preview renders, like `vue`. */
	target: string;
	/** Draws the example's controls below it. */
	controls?: boolean;
	/** The color mode the frame starts in. */
	theme: InklineExampleTheme;
}

/**
 * The origin of a target's own preview, which its frames load from and
 * exchange messages with.
 */
export function inklinePreviewOrigin(target: string): string {
	return `https://${target}.${INKLINE_PREVIEW_HOST}`;
}

/**
 * Builds the embed URL of one Inkline example. The frame always reports its
 * height, and takes later color mode changes as messages, so its URL never
 * changes after it loads.
 */
export function inklineExampleUrl({
	example,
	target,
	controls = false,
	theme,
}: InklineExampleUrlOptions): string {
	const params = new URLSearchParams({ example, target });
	if (controls) {
		params.set("controls", "true");
	}
	params.set("theme", theme);
	params.set("resize", "true");

	return `${inklinePreviewOrigin(target)}/embed.html?${params.toString()}`;
}

/**
 * The message that switches a loaded frame to another color mode.
 */
export function inklineExampleThemeMessage(theme: InklineExampleTheme) {
	return { type: "unframework:embed", kind: "theme", theme } as const;
}

/**
 * Reads the content height from a frame's resize message. Returns `null` for
 * any message that doesn't come from `frameWindow` on the origin of the
 * preview of `target`, or that isn't a resize message with a positive height.
 */
export function inklineExampleHeight(
	event: Pick<MessageEvent, "data" | "origin" | "source">,
	frameWindow: Window | null | undefined,
	target: string,
): number | null {
	if (!frameWindow || event.source !== frameWindow) {
		return null;
	}
	if (event.origin !== inklinePreviewOrigin(target)) {
		return null;
	}

	const data = event.data as
		| { type?: unknown; kind?: unknown; height?: unknown }
		| null
		| undefined;
	if (data?.type !== "unframework:embed" || data.kind !== "resize") {
		return null;
	}

	const { height } = data;
	if (typeof height !== "number" || !Number.isFinite(height) || height <= 0) {
		return null;
	}

	return height;
}
