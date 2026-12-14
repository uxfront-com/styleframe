import { styleframe } from "virtual:styleframe";

const s = styleframe();

export const buttonRecipe = s.recipe({
	name: "button",
	base: { display: "inline-flex" },
	variants: {
		color: {
			primary: { background: "@color.primary" },
		},
	},
});

export default s;
