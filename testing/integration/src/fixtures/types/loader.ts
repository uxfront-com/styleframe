import { loadConfiguration } from "@styleframe/loader";

// @ts-expect-error: a function isn't a number. If its type were `any`, this line would have no error,
// and the unused directive would fail the type check.
export const notANumber: number = loadConfiguration;
