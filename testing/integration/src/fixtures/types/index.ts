import type { Styleframe } from "@styleframe/core";
import { createCssFunction, styleframe as coreStyleframe } from "@styleframe/core";
import { loadConfiguration } from "@styleframe/loader";
import { createRecipe } from "@styleframe/runtime";
import { quickScan } from "@styleframe/scanner";
import { createScanner as createNodeScanner } from "@styleframe/scanner/node";
import { useColorDesignTokens } from "@styleframe/theme";
import { transpile } from "@styleframe/transpiler";
import { styleframe } from "styleframe";

type IsAny<T> = 0 extends 1 & T ? true : false;

/** Fails the type check when the type it's given is `any`. */
function typed<T>(value: IsAny<T> extends true ? never : T): void {
	void value;
}

typed<typeof coreStyleframe>(coreStyleframe);
typed<typeof createCssFunction>(createCssFunction);
typed<typeof loadConfiguration>(loadConfiguration);
typed<typeof createRecipe>(createRecipe);
typed<typeof quickScan>(quickScan);
typed<typeof createNodeScanner>(createNodeScanner);
typed<typeof useColorDesignTokens>(useColorDesignTokens);
typed<typeof transpile>(transpile);
typed<typeof styleframe>(styleframe);

const s: Styleframe = styleframe();
const { colorPrimary } = useColorDesignTokens(s, { primary: "#006cff" });
export const name: "color.primary" = colorPrimary.name;
