import { styleframe } from "@styleframe/core";

const s = styleframe();

s.variable("color.primary", "#006cff");
s.utility("display", ({ value }) => ({ display: value }));
s.utility("background", ({ value }) => ({ background: value }));

export const brandSelector = s.selector(".brand", { display: "block" });

export default s;
