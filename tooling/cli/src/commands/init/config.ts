import path from "node:path";

import type { ASTNode, ImportItemInput, ProxifiedModule } from "magicast";
import { builders, loadFile, parseExpression, writeFile } from "magicast";

import { fileExists } from "../../utils";

const CONFIG_EXTENSIONS = ["ts", "mts", "js", "mjs"];
const PLUGIN_NAME = "styleframe";

interface ConfigList {
	/** The config's key that holds the list, like `plugins` */
	key: string;
	/** The plugin's adapter, like `vite` in `styleframe/plugin/vite` */
	adapter: string;
}

/** Where magicast's printer reads the comments around a node */
type PrintedNode = ASTNode & { comments?: Array<{ leading: boolean }> | null };

type Node<Type extends ASTNode["type"]> = Extract<ASTNode, { type: Type }>;

export async function findConfigFile(cwd: string, name: string): Promise<string | undefined> {
	for (const extension of CONFIG_EXTENSIONS) {
		const file = path.join(cwd, `${name}.config.${extension}`);
		if (await fileExists(file)) {
			return file;
		}
	}
	return undefined;
}

export type ConfigEdit = "added" | "present" | "unsupported";

/**
 * Adds `styleframe()` to a list in a config file, like Vite's `plugins`.
 *
 * Leaves the file alone when the list isn't in one place the edit is sure to
 * reach, as in a config with two returns.
 */
export async function addPluginToConfig(file: string, list: ConfigList): Promise<ConfigEdit> {
	let mod: ProxifiedModule;
	try {
		mod = await loadFile(file);
	} catch {
		// A file that doesn't parse is one more that can't be edited
		return "unsupported";
	}

	const from = `styleframe/plugin/${list.adapter}`;
	const imported = mod.imports.$items.find(
		(item) => item.imported === "default" && [from, `@${from}`].includes(item.from),
	);
	const local = imported?.local ?? PLUGIN_NAME;

	if (imported && hasCall(mod.$ast, local)) {
		return "present";
	}

	const nameTaken = !imported && mod.imports.$items.some((item) => item.local === local);
	if (nameTaken || !appendCall(mod, list.key, local)) {
		return "unsupported";
	}

	if (!imported) {
		prependImport(mod, { from, local, imported: "default" });
	}
	await writeFile(mod, file);
	return "added";
}

/** Keeps the file's first comment first, since `// @ts-check` works nowhere else. */
function prependImport(mod: ProxifiedModule, item: ImportItemInput) {
	const { body } = mod.$ast as Node<"Program">;
	const [first] = body as Array<PrintedNode>;
	mod.imports.$prepend(item);

	const [added] = body as Array<PrintedNode>;
	if (first?.comments && added) {
		added.comments = first.comments.filter((comment) => comment.leading);
		first.comments = first.comments.filter((comment) => !comment.leading);
	}
}

function appendCall(mod: ProxifiedModule, key: string, callee: string): boolean {
	const { body } = mod.$ast as Node<"Program">;
	const defaultExport = body.find((node) => node.type === "ExportDefaultDeclaration");
	const found = defaultExport && findConfigObject(defaultExport.declaration, body);
	if (!found) {
		return false;
	}

	const { properties } = found.config;
	const index = properties.findIndex((property) => isKey(property, key));
	// A spread after the list can replace it, and adding a list after a spread
	// replaces the one it brings.
	if (properties.slice(index + 1).some((property) => property.type === "SpreadElement")) {
		return false;
	}

	const property = properties[index];
	if (!property) {
		const { $ast } = parseExpression<object>(`{ ${key}: [${callee}()] }`) as { $ast: ASTNode };
		properties.push(...($ast as Node<"ObjectExpression">).properties);
		return true;
	}

	const value =
		property.type === "ObjectProperty" ? resolveNode(property.value, found.scope) : undefined;
	if (value?.type !== "ArrayExpression") {
		return false;
	}
	value.elements.push(builders.functionCall(callee).$ast as Node<"CallExpression">);
	return true;
}

/** The config's object, and the statements that can declare what it names. */
function findConfigObject(
	node: ASTNode,
	scope: Array<ASTNode>,
): { config: Node<"ObjectExpression">; scope: Array<ASTNode> } | undefined {
	const value = resolveNode(node, scope);

	switch (value?.type) {
		case "ObjectExpression":
			return { config: value, scope };
		case "CallExpression": {
			const [argument] = value.arguments;
			// Any other function can do something else with its argument
			const isDefineConfig =
				value.callee.type === "Identifier" && value.callee.name === "defineConfig";
			return isDefineConfig && argument ? findConfigObject(argument, scope) : undefined;
		}
		case "ArrowFunctionExpression":
		case "FunctionExpression":
		case "FunctionDeclaration": {
			if (value.body.type !== "BlockStatement") {
				return findConfigObject(value.body, scope);
			}
			const returns = findReturns(value.body);
			const returned = returns.length === 1 ? returns[0]?.argument : undefined;
			return returned ? findConfigObject(returned, [...value.body.body, ...scope]) : undefined;
		}
		default:
			return undefined;
	}
}

/** Follows a `const`, `satisfies`, `as` or parentheses to the value itself. */
function resolveNode(node: ASTNode, scope: Array<ASTNode>): ASTNode | undefined {
	switch (node.type) {
		case "TSSatisfiesExpression":
		case "TSAsExpression":
		case "ParenthesizedExpression":
			return resolveNode(node.expression, scope);
		case "Identifier": {
			const value = scope
				.flatMap((statement) =>
					statement.type === "VariableDeclaration" && statement.kind === "const"
						? statement.declarations
						: [],
				)
				.find(({ id }) => id.type === "Identifier" && id.name === node.name)?.init;
			return value ? resolveNode(value, scope) : undefined;
		}
		default:
			return node;
	}
}

function isKey(node: ASTNode, key: string): boolean {
	return (
		(node.type === "ObjectProperty" || node.type === "ObjectMethod") &&
		!node.computed &&
		((node.key.type === "Identifier" && node.key.name === key) ||
			(node.key.type === "StringLiteral" && node.key.value === key))
	);
}

/** The returns of a function's own body, without those of the functions in it. */
function findReturns(node: ASTNode): Array<Node<"ReturnStatement">> {
	if (node.type === "ReturnStatement") {
		return [node];
	}
	return childNodes(node)
		.filter((child) => !/Function|Method/.test(child.type))
		.flatMap(findReturns);
}

function hasCall(node: ASTNode, callee: string): boolean {
	return (
		(node.type === "CallExpression" &&
			node.callee.type === "Identifier" &&
			node.callee.name === callee) ||
		childNodes(node).some((child) => hasCall(child, callee))
	);
}

// magicast's parser keeps what it needs to print a node beside its children
const PRINTING_KEYS = new Set(["loc", "original", "comments", "tokens", "extra"]);

function childNodes(node: ASTNode): Array<ASTNode> {
	return Object.entries(node)
		.filter(([key]) => !PRINTING_KEYS.has(key))
		.flatMap(([, value]) => value)
		.filter((value) => typeof value?.type === "string");
}
