// Name: TurboWarp Table
// ID: kubohiroyatable
// Description: Query, update and summarize rows and columns in Scratch lists.
// By: Hiroya Kubo
// License: MPL-2.0
// Unsandboxed: required

(function (Scratch) {
  'use strict';

// \0rolldown/runtime.js
var __defProp = Object.defineProperty;
var __exportAll = (all, no_symbols) => {
	let target = {};
	for (var name in all) __defProp(target, name, {
		get: all[name],
		enumerable: true
	});
	if (!no_symbols) __defProp(target, Symbol.toStringTag, { value: "Module" });
	return target;
};
// node_modules/.pnpm/@kubohiroya+turbowarp-runtime-adapter@0.7.2/node_modules/@kubohiroya/turbowarp-runtime-adapter/dist/extension.js
/** What every extension of the family needs to describe itself to TurboWarp. No DOM and no VM. */
/** What an entry for bundles says about the extension before there is a host. */
var moduleMetadata = ({ id, unsandboxed }) => Object.freeze({
	formatVersion: 1,
	id,
	unsandboxed: unsandboxed ? "required" : "not-needed"
});
/** For a standalone script, before it registers an extension that cannot work in the sandbox. */
function requireUnsandboxed({ extensions }, { name, unsandboxed }) {
	if (unsandboxed && !extensions.unsandboxed) throw new Error(`${name} must run unsandboxed. When TurboWarp asks to load it, choose to run it without the sandbox.`);
}
var isJapanese = ({ translate }) => /^ja(?:-|$)/i.test(translate?.language ?? "");
/** `getInfo` without the menus, from `extension-config.json` and `block-definitions.json`. */
function describeExtension(scratch, config, definitions, japaneseName) {
	const japanese = isJapanese(scratch);
	const typeIn = (types, type) => types[type];
	return {
		id: config.id,
		name: japanese ? japaneseName : scratch.translate(definitions.extensionName),
		docsURI: config.docsURI,
		blockIconURI: config.blockIconURI,
		blocks: definitions.blocks.map((block) => ({
			opcode: block.opcode,
			...block.blockType === "EVENT" ? { isEdgeActivated: false } : {},
			...block.blockType === "LOOP" ? { branchCount: 1 } : {},
			blockType: typeIn(scratch.BlockType, block.blockType) ?? block.blockType.toLowerCase(),
			text: japanese ? block.ja : scratch.translate(block.text),
			arguments: Object.fromEntries(Object.entries(block.arguments).map(([name, argument]) => [name, {
				...argument,
				type: typeIn(scratch.ArgumentType, argument.type)
			}]))
		}))
	};
}
/** Listens until the returned function is called. Does nothing without a runtime. */
function listen(runtime, listeners) {
	for (const [event, listener] of Object.entries(listeners)) runtime?.on?.(event, listener);
	return () => {
		const off = runtime?.off ?? runtime?.removeListener;
		for (const [event, listener] of Object.entries(listeners)) off?.call(runtime, event, listener);
	};
}
/**
* For `listen`: when what belongs to one run or one project ends. The VM disposes the runtime for each project, but
* keeps the extensions for the next one, so this is the time to forget and not to stop listening.
*/
var projectBoundaries = (reset) => ({
	PROJECT_STOP_ALL: reset,
	PROJECT_START: reset,
	PROJECT_LOADED: reset,
	RUNTIME_DISPOSED: reset
});
var failure$1 = (code) => ({
	ok: false,
	code
});
// node_modules/.pnpm/@kubohiroya+turbowarp-plus-editor-variable-table@0.7.1_react-dom@18.3.1_react@18.3.1__react@18.3.1/node_modules/@kubohiroya/turbowarp-plus-editor-variable-table/dist/model.js
var model_exports = /* @__PURE__ */ __exportAll({
	applySplice: () => applySplice,
	choicesAt: () => choicesAt,
	columnKeys: () => columnKeys,
	convert: () => convert,
	emptyValue: () => emptyValue,
	fits: () => fits,
	getAt: () => getAt,
	guessStorage: () => guessStorage,
	holdValue: () => holdValue,
	holdsJsonText: () => holdsJsonText,
	inferKind: () => inferKind,
	inferSchema: () => inferSchema,
	invert: () => invert,
	isContainer: () => isContainer,
	jsonText: () => jsonText,
	misfitAt: () => misfitAt,
	native: () => native,
	parseInput: () => parseInput,
	schemaAt: () => schemaAt,
	schemaKind: () => schemaKind,
	schemaTypes: () => schemaTypes,
	setAt: () => setAt,
	spliceBetween: () => spliceBetween,
	switchTo: () => switchTo,
	typeOf: () => typeOf
});
var typeOf = (value) => value === null ? "null" : Array.isArray(value) ? "array" : typeof value;
var isContainer = (value) => typeof value === "object" && value !== null;
/** A number that JSON.parse would silently round, such as a 20-digit id. */
var losesDigits = (text) => (text.replace(/"(?:[^"\\]|\\.)*"/g, "\"\"").match(/-?\d[\d.eE+-]*/g) ?? []).some((token) => /^-?\d+$/.test(token) && !Number.isSafeInteger(Number(token)));
/**
* Plan A: every item stays a string, number or boolean, so the project opens in Scratch. Only text that starts as an
* object or an array is read as JSON: `3`, `true` and `null` stay as Scratch has them.
*/
var jsonText = {
	id: "json-text",
	decode(item) {
		if (typeof item !== "string" || !/^\s*[[{]/.test(item)) return {
			ok: true,
			value: item
		};
		try {
			const value = JSON.parse(item);
			return losesDigits(item) ? {
				ok: false,
				text: item,
				reason: "precision"
			} : {
				ok: true,
				value
			};
		} catch {
			return {
				ok: false,
				text: item,
				reason: "syntax"
			};
		}
	},
	encode: (value) => value === null || typeof value === "object" ? JSON.stringify(value) : value,
	same: (a, b) => a === b
};
var held = /* @__PURE__ */ new WeakSet();
/**
* An object or array as a list may hold it. The blocks of Scratch turn values into text to join, compare and look for
* them; as text it is its JSON, instead of `[object Object]`, which would make all objects equal. That is not saved
* with the project. It is frozen, since clones and other lists share it.
*/
function holdValue(value) {
	if (!isContainer(value) || held.has(value)) return value;
	const copy = Array.isArray(value) ? value.map(holdValue) : Object.fromEntries(Object.entries(value).map(([key, part]) => [key, holdValue(part)]));
	Object.defineProperty(copy, Symbol.toPrimitive, { value: asJsonText });
	held.add(copy);
	return Object.freeze(copy);
}
function asJsonText() {
	return JSON.stringify(this);
}
/**
* Plan B: the item is the object or array itself, and text is only ever text. Edits never write into an item, since a
* clone shares it with its original. Blocks must replace items in the same way: a change made in place could not be
* told from no change.
*/
var native = {
	id: "native",
	decode: (value) => ({
		ok: true,
		value
	}),
	encode: (value) => holdValue(value),
	same: (a, b) => a === b || isContainer(a) && isContainer(b) && JSON.stringify(a) === JSON.stringify(b)
};
/** Whether an item is an object or an array as JSON text. */
var holdsJsonText = (item) => {
	if (typeof item !== "string") return false;
	const read = jsonText.decode(item);
	return read.ok && isContainer(read.value);
};
/** For a list that does not say how it holds its items: each is read as it is, and stays as it was when edited. */
var asHeld = (usual) => ({
	id: usual.id,
	decode: jsonText.decode,
	encode: (value, item) => (isContainer(item) ? native : holdsJsonText(item) ? jsonText : usual).encode(value),
	same: native.same
});
var heldAsText = asHeld(jsonText);
var heldAsValues = asHeld(native);
/** What holds new items in such a list: values once it has some and no JSON text, and JSON text otherwise. */
var guessStorage = (items) => items.some(isContainer) && !items.some(holdsJsonText) ? heldAsValues : heldAsText;
/** The same list held another way. An item that cannot be read stays as it is. */
var convert = (items, from, to) => items.map((item) => {
	const decoded = from.decode(item);
	return decoded.ok ? to.encode(decoded.value) : item;
});
function switchTo(items, to) {
	const plan = {
		items: [...items],
		changed: 0,
		unread: 0,
		alike: 0
	};
	items.forEach((item, index) => {
		const text = holdsJsonText(item);
		if (to === "native" ? !text : item !== null && !isContainer(item)) {
			if (text) plan.alike++;
			else if (to === "native" && !jsonText.decode(item).ok) plan.unread++;
			return;
		}
		plan.items[index] = to === "native" ? holdValue(JSON.parse(item)) : JSON.stringify(item);
		plan.changed++;
	});
	return plan;
}
/** The change from one list to another of the same length, from the first item that differs to the last. */
function spliceBetween(before, after) {
	const differs = (item, index) => item !== after[index];
	const index = before.findIndex(differs), end = before.findLastIndex(differs) + 1;
	return index < 0 ? void 0 : {
		index,
		removed: before.slice(index, end),
		inserted: after.slice(index, end)
	};
}
/** How deep arrays go. A row of plain values is 1. */
var depth = (value) => Array.isArray(value) ? 1 + Math.max(0, ...value.map(depth)) : 0;
function inferKind(items) {
	const kinds = new Set(items.map((item) => !item.ok ? "text" : !isContainer(item.value) ? "scalar" : !Array.isArray(item.value) ? "object" : depth(item.value) > 1 ? "deep" : "row"));
	if (!kinds.size || kinds.size === 1 && kinds.has("scalar")) return "scalars";
	if (kinds.size === 1 && kinds.has("object")) return "objects";
	if (kinds.has("deep") && [...kinds].every((kind) => kind === "deep" || kind === "row")) return "nested";
	if (kinds.size === 1 && kinds.has("row")) return "matrix";
	return "mixed";
}
/** The columns of the table: the declared properties and then the others as they appear, or the positions of the longest row. */
function columnKeys(items, kind, declared) {
	if (kind === "scalars") return [];
	if (kind === "matrix" || kind === "nested") {
		const width = items.reduce((max, item) => item.ok && Array.isArray(item.value) ? Math.max(max, item.value.length) : max, 0) || (items.length ? 0 : emptyValue(declared).length);
		return Array.from({ length: width }, (_, index) => index);
	}
	const keys = new Set(Object.keys(declared?.properties ?? {}));
	for (const item of items) if (item.ok && isContainer(item.value) && !Array.isArray(item.value)) for (const key of Object.keys(item.value)) keys.add(key);
	return [...keys];
}
function getAt(value, path) {
	let current = value;
	for (const key of path) {
		if (!isContainer(current) || !Object.hasOwn(current, key) || Array.isArray(current) && typeof key !== "number") return void 0;
		current = current[key];
	}
	return current;
}
/** A copy with the value at `path` replaced, or removed when `next` is undefined. The original never changes. */
function setAt(value, path, next) {
	if (!path.length) return next === void 0 ? value : next;
	const [key, ...rest] = path;
	if (Array.isArray(value)) {
		const copy = [...value];
		const index = key;
		if (!rest.length && next === void 0) copy.splice(index, 1);
		else {
			while (copy.length < index) copy.push(null);
			copy[index] = rest.length ? setAt(copy[index], rest, next) : next;
		}
		return copy;
	}
	if (!isContainer(value)) return value;
	const entries = Object.entries(value);
	const at = entries.findIndex(([name]) => name === key);
	if (!rest.length && next === void 0) return Object.fromEntries(entries.filter((_, index) => index !== at));
	const entry = [String(key), rest.length ? setAt(entries[at][1], rest, next) : next];
	if (at < 0) entries.push(entry);
	else entries[at] = entry;
	return Object.fromEntries(entries);
}
/** What was typed, read as the type of the cell. Undefined when the text is not of that type. */
function parseInput(text, type) {
	switch (type) {
		case "string": return text;
		case "number": {
			const number = Number(text.normalize("NFKC"));
			return text.trim() && Number.isFinite(number) ? number : void 0;
		}
		case "boolean": return text === "true" ? true : text === "false" ? false : void 0;
		case "null": return null;
		case "array": return [];
		case "object": return {};
	}
}
var order = [
	"string",
	"number",
	"boolean",
	"object",
	"array",
	"null"
];
/** The JSON Schema that every value fits, in the subset that structured-data checks. */
function inferSchema(values) {
	const types = order.filter((type) => values.some((value) => typeOf(value) === type));
	const schema = { type: types.length === 1 ? types[0] : types.length ? types : "string" };
	const arrays = values.filter(Array.isArray).flat();
	if (arrays.length) schema.items = inferSchema(arrays);
	const objects = values.filter((value) => typeOf(value) === "object");
	if (objects.length) {
		const keys = [...new Set(objects.flatMap(Object.keys))];
		schema.properties = Object.fromEntries(keys.map((key) => [key, inferSchema(objects.filter((item) => Object.hasOwn(item, key)).map((item) => item[key]))]));
		schema.required = keys.filter((key) => objects.every((item) => Object.hasOwn(item, key)));
	}
	return schema;
}
var declaredTypes = (schema) => schema?.type === void 0 ? [] : [schema.type].flat();
/** The types of the cells a schema allows. An integer is a number here. */
var schemaTypes = (schema) => declaredTypes(schema).map((type) => type === "integer" ? "number" : type);
var childSchema = (schema, key) => typeof key === "number" ? schema?.items : schema?.properties && Object.hasOwn(schema.properties, key) ? schema.properties[key] : void 0;
var schemaAt = (schema, path) => path.reduce(childSchema, schema);
var equal$1 = (a, b) => JSON.stringify(a) === JSON.stringify(b);
var outside = (size, least = -Infinity, most = Infinity) => size < least || size > most;
/** One value against its own schema. What it holds is not looked at. */
function ownMisfit(value, schema) {
	const types = declaredTypes(schema);
	if (types.length && !types.some((type) => type === "integer" ? Number.isInteger(value) : type === typeOf(value))) return "type";
	return schema.enum && !schema.enum.some((item) => equal$1(item, value)) || schema.const !== void 0 && !equal$1(schema.const, value) || typeof value === "number" && outside(value, schema.minimum, schema.maximum) || typeof value === "string" && outside([...value].length, schema.minLength, schema.maxLength) || Array.isArray(value) && outside(value.length, schema.minItems, schema.maxItems) ? "value" : void 0;
}
function misfitOf(value, schema) {
	if (!schema) return;
	const own = ownMisfit(value, schema);
	if (own || !isContainer(value)) return own;
	if (!Array.isArray(value) && schema.required?.some((key) => !Object.hasOwn(value, key))) return "inside";
	return (Array.isArray(value) ? value.map((item, index) => [index, item]) : Object.entries(value)).some(([key, item]) => childMisfit(item, schema, key)) ? "inside" : void 0;
}
var childMisfit = (value, parent, key) => typeof key === "string" && parent.additionalProperties === false && !childSchema(parent, key) ? "undeclared" : misfitOf(value, childSchema(parent, key));
/**
* What is wrong at `path` of one item, or nothing. Blocks put numbers and booleans into a list as text, so an item that
* is such a text fits a schema of that type.
*/
function misfitAt(item, schema, path = []) {
	if (!schema) return;
	if (!path.length) {
		const found = misfitOf(item, schema);
		if (found !== "type" || typeof item !== "string") return found;
		const read = schemaTypes(schema).filter((type) => type === "number" || type === "boolean").map((type) => parseInput(item, type)).find((value) => value !== void 0);
		return read === void 0 ? found : misfitOf(read, schema);
	}
	const parent = schemaAt(schema, path.slice(0, -1));
	const key = path[path.length - 1];
	const value = getAt(item, path);
	if (!parent) return;
	if (value === void 0) return typeof key === "string" && parent.required?.includes(key) ? "missing" : void 0;
	return childMisfit(value, parent, key);
}
/**
* The menu for the value at `path`, and the entry that stands for the value there now. Nothing when the schema does not
* list the values. A value that is not listed gets an entry of its own, so opening the menu never changes it.
*/
function choicesAt(item, schema, path) {
	const own = schemaAt(schema, path);
	const listed = own?.const !== void 0 ? [own.const] : own?.enum;
	if (!listed?.length) return;
	const key = path[path.length - 1];
	const value = getAt(item, path);
	const choices = listed.map((value) => ({
		kind: "value",
		value
	}));
	if (typeof key === "string" && !schemaAt(schema, path.slice(0, -1))?.required?.includes(key)) choices.push({ kind: "missing" });
	const text = !path.length && typeof value === "string" && !misfitAt(item, schema);
	const current = choices.findIndex((choice) => choice.kind === "missing" ? value === void 0 : choice.kind === "value" && value !== void 0 && equal$1(choice.value, value));
	const found = current < 0 && text ? listed.findIndex((choice) => String(choice) === value || Number(value) === choice) : current;
	return found < 0 ? {
		choices: [{ kind: "keep" }, ...choices],
		current: 0
	} : {
		choices,
		current: found
	};
}
/** Whether one value has the declared type. An undeclared property has none to break. */
function fits(value, schema, required) {
	if (value === void 0) return !required;
	return !schema || !ownMisfit(value, schema);
}
/** What a list without items is going to hold, as its schema says. */
function schemaKind(schema) {
	const type = schemaTypes(schema)[0];
	return type === "object" ? "objects" : type !== "array" ? "scalars" : schemaTypes(schema.items)[0] === "array" ? "nested" : "matrix";
}
/** The longest array that a new row gets because of `minItems`. */
var maxNewItems = 1e3;
/** An empty value of the declared type, for a new row. */
function emptyValue(schema, width = 0) {
	if (schema?.const !== void 0) return schema.const;
	if (schema?.enum?.length) return schema.enum[0];
	switch (schemaTypes(schema)[0]) {
		case "number": return Math.min(schema.maximum ?? Infinity, Math.max(schema.minimum ?? -Infinity, 0));
		case "boolean": return false;
		case "null": return null;
		case "array": return Array.from({ length: Math.max(width, Math.min(maxNewItems, schema.minItems ?? 0)) }, () => emptyValue(schema.items));
		case "object": return Object.fromEntries(Object.entries(schema.properties ?? {}).filter(([key]) => schema.required?.includes(key)).map(([key, item]) => [key, emptyValue(item)]));
		default: return "";
	}
}
var invert = ({ index, removed, inserted }) => ({
	index,
	removed: inserted,
	inserted: removed
});
function applySplice(items, { index, removed, inserted }, same) {
	if (index > items.length || removed.some((item, offset) => index + offset >= items.length || !same(items[index + offset], item))) return;
	return [
		...items.slice(0, index),
		...inserted,
		...items.slice(index + removed.length)
	];
}
// src/config.ts
var extensionConfig = Object.freeze({
	id: "kubohiroyatable",
	slug: "turbowarp-table",
	name: "TurboWarp Table",
	description: "Query, update and summarize rows and columns in Scratch lists.",
	author: "Hiroya Kubo",
	license: "MPL-2.0",
	unsandboxed: true,
	docsURI: "https://github.com/kubohiroya/turbowarp-table#readme",
	blockIconURI: "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA0OCA0OCI+PHJlY3Qgd2lkdGg9IjQ4IiBoZWlnaHQ9IjQ4IiByeD0iMTIiIGZpbGw9IiMxNDdFNzYiLz48ZyBzdHJva2U9IndoaXRlIiBmaWxsPSJub25lIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiIHN0cm9rZS13aWR0aD0iMyI+PHJlY3QgeD0iOSIgeT0iMTAiIHdpZHRoPSIzMCIgaGVpZ2h0PSIyOCIgcng9IjMiLz48cGF0aCBkPSJNOSAxOWgzME05IDI4aDMwTTIwIDE5djE5Ii8+PC9nPjwvc3ZnPgo="
});
var block_definitions_default = {
	extensionName: "Table",
	blocks: [
		{
			"opcode": "hasProvider",
			"blockType": "BOOLEAN",
			"text": "Table API connected?",
			"ja": "表 API に接続している",
			"arguments": {}
		},
		{
			"opcode": "columns",
			"blockType": "REPORTER",
			"text": "columns of [LIST]",
			"ja": "[LIST] の列の一覧",
			"arguments": { "LIST": {
				"type": "STRING",
				"menu": "lists"
			} }
		},
		{
			"opcode": "cell",
			"blockType": "REPORTER",
			"text": "[LIST] row [ROW] column [COLUMN]",
			"ja": "[LIST] の [ROW] 行目の [COLUMN]",
			"arguments": {
				"LIST": {
					"type": "STRING",
					"menu": "lists"
				},
				"ROW": {
					"type": "NUMBER",
					"defaultValue": 1
				},
				"COLUMN": {
					"type": "STRING",
					"defaultValue": "price"
				}
			}
		},
		{
			"opcode": "hasCell",
			"blockType": "BOOLEAN",
			"text": "[LIST] row [ROW] has [COLUMN]?",
			"ja": "[LIST] の [ROW] 行目に [COLUMN] がある",
			"arguments": {
				"LIST": {
					"type": "STRING",
					"menu": "lists"
				},
				"ROW": {
					"type": "NUMBER",
					"defaultValue": 1
				},
				"COLUMN": {
					"type": "STRING",
					"defaultValue": "price"
				}
			}
		},
		{
			"opcode": "cellType",
			"blockType": "REPORTER",
			"text": "type of [LIST] row [ROW] column [COLUMN]",
			"ja": "[LIST] の [ROW] 行目の [COLUMN] の型",
			"arguments": {
				"LIST": {
					"type": "STRING",
					"menu": "lists"
				},
				"ROW": {
					"type": "NUMBER",
					"defaultValue": 1
				},
				"COLUMN": {
					"type": "STRING",
					"defaultValue": "price"
				}
			}
		},
		{
			"opcode": "cellJson",
			"blockType": "REPORTER",
			"text": "JSON of [LIST] row [ROW] column [COLUMN]",
			"ja": "[LIST] の [ROW] 行目の [COLUMN] の JSON",
			"arguments": {
				"LIST": {
					"type": "STRING",
					"menu": "lists"
				},
				"ROW": {
					"type": "NUMBER",
					"defaultValue": 1
				},
				"COLUMN": {
					"type": "STRING",
					"defaultValue": "price"
				}
			}
		},
		{
			"opcode": "setCell",
			"blockType": "COMMAND",
			"text": "set [LIST] row [ROW] column [COLUMN] to [VALUE] as [MODE]",
			"ja": "[LIST] の [ROW] 行目の [COLUMN] を [VALUE] にする（[MODE]）",
			"arguments": {
				"LIST": {
					"type": "STRING",
					"menu": "lists"
				},
				"ROW": {
					"type": "NUMBER",
					"defaultValue": 1
				},
				"COLUMN": {
					"type": "STRING",
					"defaultValue": "price"
				},
				"VALUE": {
					"type": "STRING",
					"defaultValue": "120"
				},
				"MODE": {
					"type": "STRING",
					"menu": "modes",
					"defaultValue": "number"
				}
			}
		},
		{
			"opcode": "findFirst",
			"blockType": "REPORTER",
			"text": "first row of [LIST] where [COLUMN] equals [VALUE] as [MODE]",
			"ja": "[LIST] の [COLUMN] が [VALUE]（[MODE]）の最初の行",
			"arguments": {
				"LIST": {
					"type": "STRING",
					"menu": "lists"
				},
				"COLUMN": {
					"type": "STRING",
					"defaultValue": "price"
				},
				"VALUE": {
					"type": "STRING",
					"defaultValue": "120"
				},
				"MODE": {
					"type": "STRING",
					"menu": "modes",
					"defaultValue": "number"
				}
			}
		},
		{
			"opcode": "sum",
			"blockType": "REPORTER",
			"text": "sum of [COLUMN] in [LIST]",
			"ja": "[LIST] の [COLUMN] 列の合計",
			"arguments": {
				"COLUMN": {
					"type": "STRING",
					"defaultValue": "price"
				},
				"LIST": {
					"type": "STRING",
					"menu": "lists"
				}
			}
		},
		{
			"opcode": "validRow",
			"blockType": "BOOLEAN",
			"text": "[LIST] row [ROW] matches its schema?",
			"ja": "[LIST] の [ROW] 行目が宣言した型に合う",
			"arguments": {
				"LIST": {
					"type": "STRING",
					"menu": "lists"
				},
				"ROW": {
					"type": "NUMBER",
					"defaultValue": 1
				}
			}
		},
		{
			"opcode": "invalidCount",
			"blockType": "REPORTER",
			"text": "invalid row count of [LIST]",
			"ja": "[LIST] の宣言に合わない行の数",
			"arguments": { "LIST": {
				"type": "STRING",
				"menu": "lists"
			} }
		},
		{
			"opcode": "lastError",
			"blockType": "REPORTER",
			"text": "last table error",
			"ja": "直前の表操作のエラー",
			"arguments": {}
		},
		{
			"opcode": "errorRow",
			"blockType": "REPORTER",
			"text": "row of last table error",
			"ja": "直前の表操作のエラーの行番号",
			"arguments": {}
		},
		{
			"opcode": "filterRows",
			"blockType": "REPORTER",
			"text": "filter [LIST] by [FN]",
			"ja": "[LIST] の行を [FN] で絞り込む",
			"arguments": {
				"LIST": {
					"type": "STRING",
					"menu": "lists"
				},
				"FN": {
					"type": "STRING",
					"defaultValue": "fn"
				}
			}
		},
		{
			"opcode": "findRow",
			"blockType": "REPORTER",
			"text": "first row of [LIST] matching [FN]",
			"ja": "[LIST] で [FN] を満たす最初の行番号",
			"arguments": {
				"LIST": {
					"type": "STRING",
					"menu": "lists"
				},
				"FN": {
					"type": "STRING",
					"defaultValue": "fn"
				}
			}
		},
		{
			"opcode": "mapRows",
			"blockType": "REPORTER",
			"text": "map [LIST] with [FN]",
			"ja": "[LIST] の各行を [FN] で変換する",
			"arguments": {
				"LIST": {
					"type": "STRING",
					"menu": "lists"
				},
				"FN": {
					"type": "STRING",
					"defaultValue": "fn"
				}
			}
		},
		{
			"opcode": "reduceRows",
			"blockType": "REPORTER",
			"text": "reduce [LIST] from [INITIAL] with [FN]",
			"ja": "[LIST] を初期値 [INITIAL] から [FN] で集計する",
			"arguments": {
				"LIST": {
					"type": "STRING",
					"menu": "lists"
				},
				"INITIAL": {
					"type": "STRING",
					"defaultValue": 0
				},
				"FN": {
					"type": "STRING",
					"defaultValue": "fn"
				}
			}
		},
		{
			"opcode": "sortRows",
			"blockType": "REPORTER",
			"text": "sort [LIST] with [FN]",
			"ja": "[LIST] を [FN] で並べ替える",
			"arguments": {
				"LIST": {
					"type": "STRING",
					"menu": "lists"
				},
				"FN": {
					"type": "STRING",
					"defaultValue": "fn"
				}
			}
		},
		{
			"opcode": "forEachRow",
			"blockType": "LOOP",
			"text": "for each row of [LIST] where [COLUMN] [OP] [VALUE] as [MODE]",
			"ja": "[LIST] の [COLUMN] が [VALUE]（[MODE]）[OP] 各行について",
			"arguments": {
				"LIST": {
					"type": "STRING",
					"menu": "lists"
				},
				"COLUMN": {
					"type": "STRING",
					"defaultValue": "price"
				},
				"OP": {
					"type": "STRING",
					"menu": "ops",
					"defaultValue": "eq"
				},
				"VALUE": {
					"type": "STRING",
					"defaultValue": "120"
				},
				"MODE": {
					"type": "STRING",
					"menu": "modes",
					"defaultValue": "number"
				}
			}
		},
		{
			"opcode": "currentRow",
			"blockType": "REPORTER",
			"text": "current row number",
			"ja": "現在の行番号",
			"arguments": {}
		},
		{
			"opcode": "currentCell",
			"blockType": "REPORTER",
			"text": "current row column [COLUMN]",
			"ja": "現在の行の [COLUMN]",
			"arguments": { "COLUMN": {
				"type": "STRING",
				"defaultValue": "price"
			} }
		}
	],
	menus: {
		"lists": {
			"acceptReporters": true,
			"items": "getLists"
		},
		"modes": {
			"acceptReporters": false,
			"items": [
				"value",
				"string",
				"number",
				"boolean",
				"json"
			]
		},
		"ops": {
			"acceptReporters": false,
			"items": [
				"eq",
				"gt",
				"lt"
			]
		}
	}
};
// src/values.ts
var success = (value) => ({
	ok: true,
	value
});
var failure = (code, row) => row === void 0 ? {
	ok: false,
	code
} : {
	ok: false,
	code,
	row
};
/** Reject values JSON would round, erase, or turn into null. */
function jsonError(value, ancestors = /* @__PURE__ */ new Set()) {
	if (value === null || typeof value === "string" || typeof value === "boolean") return;
	if (typeof value === "number") {
		if (!Number.isFinite(value)) return "NOT_FINITE";
		if (Number.isInteger(value) && !Number.isSafeInteger(value)) return "PRECISION";
		return;
	}
	if (typeof value !== "object" || ancestors.has(value) || ancestors.size > 512) return "INVALID_JSON";
	if (!Array.isArray(value) && ![Object.prototype, null].includes(Object.getPrototypeOf(value))) return "INVALID_JSON";
	ancestors.add(value);
	for (const child of Array.isArray(value) ? value : Object.values(value)) {
		const issue = jsonError(child, ancestors);
		if (issue) return issue;
	}
	ancestors.delete(value);
}
/** Independent copy, including held values with a custom Symbol.toPrimitive. */
function copy(value) {
	if (value === null || typeof value !== "object") return value;
	return Array.isArray(value) ? value.map(copy) : Object.fromEntries(Object.entries(value).map(([key, item]) => [key, copy(item)]));
}
function equal(a, b) {
	if (a === b) return true;
	if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
	if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((x, i) => equal(x, b[i]));
	if (Array.isArray(b)) return false;
	return Object.keys(a).length === Object.keys(b).length && Object.entries(a).every(([key, value]) => Object.hasOwn(b, key) && equal(value, b[key]));
}
// src/extension.ts
var operators = {
	eq: ["equals", "に等しい"],
	gt: ["is greater than", "より大きい"],
	lt: ["is less than", "より小さい"]
};
var modeNames = {
	value: "値のまま",
	string: "文字列",
	number: "数値",
	boolean: "真偽",
	json: "JSON"
};
function input({ MODE, VALUE }) {
	let value;
	if (MODE === "value") value = VALUE;
	else if (MODE === "string") value = String(VALUE);
	else if (MODE === "number" && (typeof VALUE === "number" || typeof VALUE === "string" && VALUE.trim())) value = Number(VALUE);
	else if (MODE === "boolean" && (VALUE === true || VALUE === false || VALUE === "true" || VALUE === "false")) value = VALUE === true || VALUE === "true";
	else if (MODE === "json" && typeof VALUE === "string") try {
		value = JSON.parse(VALUE);
	} catch {
		return failure("INVALID_JSON");
	}
	else return failure("INVALID_INPUT");
	const problem = jsonError(value);
	return problem ? failure(problem) : success(value);
}
var TableExtension = class {
	constructor(scratch, api, lists) {
		this.scratch = scratch;
		this.api = api;
		this.lists = lists;
		this.loops = /* @__PURE__ */ new WeakMap();
		this.errors = /* @__PURE__ */ new WeakMap();
	}
	get japanese() {
		return isJapanese(this.scratch);
	}
	getInfo() {
		return {
			...describeExtension(this.scratch, extensionConfig, block_definitions_default, "表"),
			menus: {
				lists: block_definitions_default.menus.lists,
				ops: {
					acceptReporters: false,
					items: block_definitions_default.menus.ops.items.map((value) => ({
						value,
						text: operators[value][this.japanese ? 1 : 0]
					}))
				},
				modes: {
					...block_definitions_default.menus.modes,
					items: block_definitions_default.menus.modes.items.map((value) => ({
						value,
						text: this.japanese ? modeNames[value] : value
					}))
				}
			}
		};
	}
	getLists() {
		const options = this.lists?.choices().map(({ text, ref, saved }) => ({
			text,
			value: JSON.stringify(saved ?? ref)
		}));
		return options?.length ? options : [{
			text: this.japanese ? "表" : "table",
			value: ""
		}];
	}
	hasProvider() {
		return this.api != null || this.lists != null;
	}
	lastError(_, util) {
		return this.errors.get(util.thread)?.code ?? "";
	}
	errorRow(_, util) {
		return this.errors.get(util.thread)?.row ?? 0;
	}
	open(value, util) {
		if (!this.lists) {
			if (!this.api) return failure("UNAVAILABLE");
			return value == null || value === "" ? success(this.api) : failure("NO_LIST");
		}
		if (!util.target) return failure("NO_TARGET");
		let ref = value;
		if (typeof value === "string") try {
			ref = JSON.parse(value);
		} catch {
			return failure("NO_LIST");
		}
		if (!ref || typeof ref !== "object" || !("listId" in ref) || typeof ref.listId !== "string") return failure("NO_LIST");
		if ("scope" in ref) {
			if ("ownerId" in ref || ref.scope !== "stage" && ref.scope !== "sprite") return failure("NO_LIST");
			return this.lists.openSaved?.({
				listId: ref.listId,
				scope: ref.scope
			}, util.target.id) ?? failure("NO_LIST");
		}
		if (!("ownerId" in ref) || typeof ref.ownerId !== "string") return failure("NO_LIST");
		return this.lists.open({
			ownerId: ref.ownerId,
			listId: ref.listId
		}, util.target.id);
	}
	run(args, util, action, fallback = "") {
		const opened = this.open(args.LIST, util);
		const result = (() => {
			if (!opened.ok) return opened;
			let key = args.COLUMN;
			if (typeof key === "string" && /^[1-9]\d*$/.test(key)) {
				const keys = opened.value.columns();
				if (!keys.ok) return keys;
				if (typeof keys.value[0] === "number") key = Number(key);
			}
			return action(opened.value, key);
		})();
		if (!result.ok) {
			this.errors.set(util.thread, result);
			return fallback;
		}
		this.errors.delete(util.thread);
		return result.value;
	}
	columns(a, u) {
		return this.run(a, u, (t) => t.columns());
	}
	sum(a, u) {
		return this.run(a, u, (t, k) => t.sum(k));
	}
	cell(a, u) {
		return this.run(a, u, (t, k) => t.cell(Number(a.ROW), k));
	}
	hasCell(a, u) {
		return this.run(a, u, (t, k) => t.hasCell(Number(a.ROW), k), false);
	}
	cellType(a, u) {
		return this.run(a, u, (t, k) => {
			const x = t.cell(Number(a.ROW), k);
			if (!x.ok) return x.code === "MISSING" ? success("missing") : x;
			return success(x.value === null ? "null" : Array.isArray(x.value) ? "array" : typeof x.value);
		});
	}
	cellJson(a, u) {
		return this.run(a, u, (t, k) => {
			const x = t.cell(Number(a.ROW), k);
			return x.ok ? success(JSON.stringify(x.value)) : x;
		});
	}
	setCell(a, u) {
		this.run(a, u, (t, k) => {
			const next = input(a);
			return next.ok ? t.setCell(Number(a.ROW), k, next.value) : next;
		});
	}
	findFirst(a, u) {
		return this.run(a, u, (t, k) => {
			const test = input(a);
			return test.ok ? t.findFirst(k, test.value) : test;
		});
	}
	validRow(a, u) {
		return this.run(a, u, (t) => {
			const x = t.validate(Number(a.ROW));
			return x.ok ? success(!x.value.length) : x;
		}, false);
	}
	invalidCount(a, u) {
		return this.run(a, u, (t) => {
			const x = t.invalidRows();
			return x.ok ? success(x.value.length) : x;
		});
	}
	async apply(args, util, operation) {
		const { thread } = util;
		const opened = this.open(args.LIST, util);
		const result = opened.ok ? await operation(opened.value) : opened;
		if (!result.ok) {
			this.errors.set(thread, result);
			return "";
		}
		this.errors.delete(thread);
		return result.value;
	}
	filterRows(a, u) {
		return this.apply(a, u, (t) => t.filterRows(a.FN));
	}
	findRow(a, u) {
		return this.apply(a, u, (t) => t.findRow(a.FN));
	}
	mapRows(a, u) {
		return this.apply(a, u, (t) => t.mapRows(a.FN));
	}
	reduceRows(a, u) {
		return this.apply(a, u, (t) => t.reduceRows(a.FN, a.INITIAL));
	}
	sortRows(a, u) {
		return this.apply(a, u, (t) => t.sortRows(a.FN));
	}
	forEachRow(args, util) {
		const stack = this.loops.get(util.thread) ?? [];
		let loop = stack.at(-1);
		if (!loop || loop.frame !== util.stackFrame) {
			const rows = this.run(args, util, (table, key) => {
				const inputValue = input(args);
				if (!inputValue.ok) return inputValue;
				if (args.OP !== "eq" && args.OP !== "gt" && args.OP !== "lt") return failure("INVALID_OPERATOR");
				return table.matchingRows?.(key, args.OP, inputValue.value) ?? failure("UNAVAILABLE");
			});
			if (!rows || !rows.length) return;
			loop = {
				frame: util.stackFrame,
				rows,
				next: 0
			};
			stack.push(loop);
			this.loops.set(util.thread, stack);
		}
		if (loop.next < loop.rows.length) {
			loop.next++;
			util.startBranch(1, true);
		} else {
			stack.pop();
			if (!stack.length) this.loops.delete(util.thread);
		}
	}
	current(thread) {
		const loop = this.loops.get(thread)?.at(-1);
		const match = loop?.rows[loop.next - 1];
		if (match) this.errors.delete(thread);
		else this.errors.set(thread, failure("NO_CURRENT_ROW"));
		return match;
	}
	currentRow(_, u) {
		return this.current(u.thread)?.index ?? "";
	}
	currentCell(a, u) {
		const match = this.current(u.thread);
		if (!match) return "";
		const row = match.value;
		const key = a.COLUMN;
		if (Array.isArray(row)) {
			const index = Number(key);
			if (Number.isSafeInteger(index) && index > 0 && index <= row.length) return copy(row[index - 1]);
		} else if (row && typeof row === "object" && typeof key === "string" && Object.hasOwn(row, key)) return copy(row[key]);
		this.errors.set(u.thread, failure("MISSING", match.index));
		return "";
	}
};
// src/rows.ts
/** A host invokes a Named Functions reference in the caller's scope. Never evaluate project text. */
function rowOperations(snapshot, call) {
	async function invoke(fn, args, row) {
		if (!call) return failure("UNAVAILABLE");
		try {
			const result = await call(fn, args.map(copy));
			if (!result.ok) return failure(result.code, row);
			const problem = jsonError(result.value);
			return problem ? failure(problem, row) : success(copy(result.value));
		} catch {
			return failure("EXECUTION_FAILED", row);
		}
	}
	function capture(fn) {
		if (!fn || typeof fn !== "object" || !("$function" in fn)) return success(fn);
		const problem = jsonError(fn);
		return problem ? failure(problem) : success(copy(fn));
	}
	async function select(fn, mode) {
		const values = snapshot();
		if (!values.ok) return values;
		const predicate = capture(fn);
		if (!predicate.ok) return predicate;
		const rows = [];
		for (const [i, row] of values.value.entries()) {
			const item = await invoke(predicate.value, [row], i + 1);
			if (!item.ok) return item;
			if (mode === "map") rows.push(item.value);
			else if (typeof item.value !== "boolean") return failure("INVALID_RETURN", i + 1);
			else if (item.value) {
				if (mode === "find") return success({
					rows,
					first: i + 1
				});
				rows.push(row);
			}
		}
		return success({
			rows,
			first: 0
		});
	}
	return {
		async filterRows(fn) {
			const result = await select(fn, "filter");
			return result.ok ? success(result.value.rows) : result;
		},
		async mapRows(fn) {
			const result = await select(fn, "map");
			return result.ok ? success(result.value.rows) : result;
		},
		async findRow(fn) {
			const result = await select(fn, "find");
			return result.ok ? success(result.value.first) : result;
		},
		async reduceRows(fn, initial) {
			const values = snapshot();
			if (!values.ok) return values;
			const problem = jsonError(initial);
			if (problem) return failure(problem);
			const reducer = capture(fn);
			if (!reducer.ok) return reducer;
			let aggregate = copy(initial);
			for (const [i, row] of values.value.entries()) {
				const result = await invoke(reducer.value, [aggregate, row], i + 1);
				if (!result.ok) return result;
				aggregate = result.value;
			}
			return success(aggregate);
		},
		async sortRows(fn) {
			const values = snapshot();
			if (!values.ok) return values;
			const comparator = capture(fn);
			if (!comparator.ok) return comparator;
			let order = values.value.map((_, index) => index);
			for (let size = 1; size < order.length; size *= 2) {
				const merged = [];
				for (let start = 0; start < order.length; start += 2 * size) {
					const middle = Math.min(order.length, start + size);
					const end = Math.min(order.length, middle + size);
					let left = start;
					let right = middle;
					while (left < middle && right < end) {
						const a = order[left];
						const b = order[right];
						const result = await invoke(comparator.value, [values.value[a], values.value[b]], a + 1);
						if (!result.ok) return result;
						if (typeof result.value !== "number") return failure("INVALID_RETURN", a + 1);
						merged.push(result.value <= 0 ? order[left++] : order[right++]);
					}
					while (left < middle) merged.push(order[left++]);
					while (right < end) merged.push(order[right++]);
				}
				order = merged;
			}
			return success(order.map((index) => values.value[index]));
		}
	};
}
// src/table.ts
function snapshot(model, binding) {
	const items = binding.list.value;
	const storage = binding.storage === "native" ? model.native : binding.storage === "json-text" ? model.jsonText : model.guessStorage(items);
	const rows = [];
	let shape;
	let width = 0;
	for (const [index, item] of items.entries()) {
		if (binding.storage === "json-text" && typeof item !== "string") return failure("WRONG_STORAGE", index + 1);
		const decoded = storage.decode(item);
		if (!decoded.ok) return failure(decoded.reason === "precision" ? "PRECISION" : "INVALID_JSON", index + 1);
		const row = decoded.value;
		if (row === null || typeof row !== "object") return failure("INVALID_ROW", index + 1);
		const problem = jsonError(row);
		if (problem) return failure(problem, index + 1);
		const kind = Array.isArray(row) ? "matrix" : "objects";
		if (shape && shape !== kind) return failure("MIXED_ROWS", index + 1);
		shape = kind;
		if (Array.isArray(row)) width = Math.max(width, row.length);
		rows.push(row);
	}
	if (!shape) {
		const kind = model.schemaKind(binding.schema ?? void 0);
		shape = kind === "matrix" || kind === "nested" ? "matrix" : "objects";
		if (shape === "matrix") width = model.columnKeys([], shape, binding.schema ?? void 0).length;
	}
	return success({
		binding,
		storage,
		rows,
		shape,
		width
	});
}
function keyOf({ shape, width }, column) {
	if (shape === "objects") return typeof column === "string" ? success(column) : failure("INVALID_COLUMN");
	if (typeof column !== "number" || !Number.isSafeInteger(column) || column < 1 || column > width) return failure("INVALID_COLUMN");
	return success(column - 1);
}
var validRow = (rows, row) => Number.isSafeInteger(row) && row >= 1 && row <= rows.length;
/** Each operation resolves the current list anew; a recreated list cannot inherit old handles. */
function createTableHost(model, source) {
	function openTable(reference) {
		const ref = Object.freeze({ ...reference });
		const initial = source.resolve(ref)?.list;
		if (!initial) return failure("NO_LIST");
		function read(run) {
			const current = source.resolve(ref);
			if (!current || current.list !== initial) return failure("NO_LIST");
			const state = snapshot(model, current);
			return state.ok ? run(state.value) : state;
		}
		function at(row, column, action) {
			return read((state) => {
				if (!validRow(state.rows, row)) return failure("INVALID_ROW", row);
				const key = keyOf(state, column);
				if (!key.ok) return key;
				return action(state, key.value, model.getAt(state.rows[row - 1], [key.value]));
			});
		}
		function matching(column, op, value, first) {
			return read((state) => {
				const key = keyOf(state, column);
				if (!key.ok) return key;
				const problem = jsonError(value);
				if (problem) return failure(problem);
				if (op !== "eq" && typeof value !== "number") return failure("NOT_NUMBER");
				const matches = [];
				for (const [index, row] of state.rows.entries()) {
					const item = model.getAt(row, [key.value]);
					if (item === void 0) continue;
					let matched;
					if (op === "eq") matched = equal(item, value);
					else {
						if (typeof item !== "number" || typeof value !== "number") return failure("NOT_NUMBER", index + 1);
						matched = op === "gt" ? item > value : item < value;
					}
					if (matched) {
						matches.push({
							index: index + 1,
							value: row
						});
						if (first) break;
					}
				}
				return success(matches);
			});
		}
		const call = source.call?.bind(source);
		const live = () => source.isCurrent?.(ref, initial) ?? source.resolve(ref)?.list === initial;
		return success({
			...rowOperations(() => read((state) => success(state.rows.map(copy))), call && (async (fn, args) => {
				if (!live()) return failure("CANCELLED");
				const result = await call(fn, args);
				return live() ? result : failure("CANCELLED");
			})),
			columns: () => read((state) => {
				return success(model.columnKeys(state.rows.map((value) => ({
					ok: true,
					value
				})), state.shape, state.binding.schema ?? void 0).map((key) => typeof key === "number" ? key + 1 : key));
			}),
			hasCell: (row, col) => at(row, col, (_, _key, current) => success(current !== void 0)),
			cell: (row, col) => at(row, col, (_, _key, current) => current === void 0 ? failure("MISSING", row) : success(copy(current))),
			setCell: (row, col, value) => at(row, col, (state, key) => {
				const { binding: { schema, list }, rows, storage } = state;
				const old = rows[row - 1];
				if (Array.isArray(old) && typeof key === "number" && key >= old.length) return failure("INVALID_COLUMN", row);
				const problem = jsonError(value);
				if (problem) return failure(problem, row);
				if (schema === null) return failure("NO_SCHEMA", row);
				const next = model.setAt(old, [key], copy(value));
				if (schema && model.misfitAt(next, schema)) return failure("SCHEMA_MISMATCH", row);
				list.value[row - 1] = storage.encode(next, list.value[row - 1]);
				list._monitorUpToDate = false;
				return success(void 0);
			}),
			matchingRows(column, op, value) {
				const matches = matching(column, op, value, false);
				return matches.ok ? success(matches.value.map(({ index, value }) => ({
					index,
					value: copy(value)
				}))) : matches;
			},
			rowsWhere(column, op, value) {
				const matches = matching(column, op, value, false);
				return matches.ok ? success(matches.value.map((m) => m.index)) : matches;
			},
			findFirst(column, value) {
				const matched = matching(column, "eq", value, true);
				return matched.ok ? success(matched.value[0]?.index ?? 0) : matched;
			},
			sum: (column) => read((state) => {
				if (state.rows.length === 0 && typeof column === "number" && Number.isSafeInteger(column) && column > 0) return success(0);
				const key = keyOf(state, column);
				if (!key.ok) return key;
				let total = 0;
				for (const [index, row] of state.rows.entries()) {
					const value = model.getAt(row, [key.value]);
					if (value == null) continue;
					if (typeof value !== "number") return failure("NOT_NUMBER", index + 1);
					total += value;
					const problem = jsonError(total);
					if (problem) return failure(problem, index + 1);
				}
				return success(total);
			}),
			validate: (row) => read((state) => {
				if (!validRow(state.rows, row)) return failure("INVALID_ROW", row);
				if (!state.binding.schema) return failure("NO_SCHEMA");
				const reason = model.misfitAt(state.rows[row - 1], state.binding.schema);
				return success(reason ? [{
					path: "",
					reason
				}] : []);
			}),
			invalidRows: () => read(({ rows, binding: { schema } }) => schema ? success(rows.flatMap((row, index) => model.misfitAt(row, schema) ? [index + 1] : [])) : failure("NO_SCHEMA"))
		});
	}
	return { openTable };
}
// node_modules/.pnpm/@kubohiroya+turbowarp-runtime-adapter@0.7.2/node_modules/@kubohiroya/turbowarp-runtime-adapter/dist/ports.js
var FUNCTION_CALLS_PORT = Symbol.for("@kubohiroya/turbowarp-named-functions/function-calls/v1");
/** Undefined when Named Functions is missing or too old to report failure and cancellation. */
function functionsOf(runtime) {
	const port = runtime && Reflect.get(runtime, FUNCTION_CALLS_PORT);
	return typeof port?.callResult === "function" ? port : void 0;
}
/** Calls a function as a script of the target would. Never rejects. */
function callFunction(runtime, callee, args, targetId, options) {
	return functionsOf(runtime)?.callResult(callee, args, targetId, options) ?? Promise.resolve(failure$1("UNAVAILABLE"));
}
/** The sprite or stage whose blocks a target runs. Undefined for a clone whose original is gone. */
function originalOf(target) {
	if (target.isOriginal !== false) return target;
	const first = target.sprite?.clones?.[0];
	return first?.isOriginal === false ? void 0 : first;
}
// src/scratch-lists.ts
/** Resolve saved owner IDs against the caller, never against the currently edited target. */
function createScratchLists(model, runtime, values) {
	let generation = new AbortController();
	let disposed = false;
	function reset() {
		generation.abort();
		if (!disposed) generation = new AbortController();
	}
	const stop = listen(runtime, projectBoundaries(reset));
	function savedOwner({ scope, listId }, caller) {
		const owner = scope === "stage" ? runtime.targets.find((target) => target.isStage) : originalOf(caller);
		if (!owner || scope === "sprite" && owner.isStage) return;
		return Object.hasOwn(owner.variables, listId) && owner.variables[listId]?.type === "list" ? owner : void 0;
	}
	const lists = {
		reset,
		dispose() {
			if (disposed) return;
			disposed = true;
			reset();
			stop();
		},
		choices() {
			if (disposed) return [];
			const editing = runtime.getEditingTarget?.();
			const owner = editing && originalOf(editing);
			return runtime.targets.filter((t) => t.isStage || t === owner).flatMap((t) => Object.entries(t.variables).filter(([, v]) => v.type === "list").map(([listId, v]) => ({
				text: v.name,
				ref: {
					listId,
					ownerId: t.id
				},
				saved: {
					listId,
					scope: t.isStage ? "stage" : "sprite"
				}
			})));
		},
		openSaved({ scope, listId }, callerId) {
			const caller = runtime.targets.find((t) => t.id === callerId);
			if (disposed || !caller) return failure("NO_TARGET");
			const saved = {
				scope,
				listId
			};
			const owner = savedOwner(saved, caller);
			return owner ? lists.open({
				ownerId: owner.id,
				listId
			}, callerId, saved) : failure("NO_LIST");
		},
		open(ref, callerId, saved) {
			const { signal } = generation;
			const caller = runtime.targets.find((t) => t.id === callerId);
			const owner = runtime.targets.find((t) => t.id === ref.ownerId);
			if (disposed || !caller) return failure("NO_TARGET");
			if (!owner || !owner.isStage && originalOf(caller) !== owner) return failure("NO_LIST");
			const instance = owner.isStage ? owner : caller;
			const { listId } = ref;
			const declared = owner.variables[listId];
			const initial = instance.variables[listId];
			const live = () => !signal.aborted && runtime.targets.includes(caller) && runtime.targets.includes(owner) && (!saved || savedOwner(saved, caller) === owner) && (owner.isStage || originalOf(caller) === owner) && Object.hasOwn(owner.variables, listId) && owner.variables[listId] === declared && declared?.type === "list" && Object.hasOwn(instance.variables, listId) && instance.variables[listId] === initial && initial?.type === "list";
			return createTableHost(model, {
				resolve() {
					if (!live() || !initial || !Array.isArray(initial.value)) return;
					const storage = values?.getListStorage(owner.id, listId);
					const declaration = values?.getListDeclaration(owner.id, listId);
					return {
						list: initial,
						...storage ? { storage } : {},
						...declaration ? { schema: declaration.schema ?? null } : {}
					};
				},
				isCurrent: (_, list) => list === initial && live() && Array.isArray(initial.value),
				async call(fn, args) {
					if (!live()) return failure("CANCELLED");
					const result = await callFunction(runtime, fn, args, callerId, { signal });
					if (!live()) return failure("CANCELLED");
					if (!result.ok) return result;
					return jsonError(result.value) ? failure("INVALID_RETURN") : success(result.value);
				}
			}).openTable(ref);
		}
	};
	return lists;
}
moduleMetadata(extensionConfig);
/** The host owns the provider and registers the extension explicitly. */
function createExtension(scratch, api, lists) {
	return new TableExtension(scratch, api, lists);
}
// src/list-copies.ts
/**
* Keeps the choices of a duplicated sprite on its own lists. The VM gives these lists new IDs, but corrects only the
* blocks of Scratch. Returns a function that stops it.
*/
function followCopies(vm, menuOpcode) {
	const known = /* @__PURE__ */ new WeakSet();
	const fields = (target) => Object.values(target.blocks?._blocks ?? {}).flatMap((block) => block?.opcode === menuOpcode && block.fields?.lists ? [block.fields.lists] : []);
	const listOf = (target, id) => Object.hasOwn(target.variables, id) && target.variables[id]?.type === "list" ? target.variables[id] : void 0;
	const base = (target) => (target.sprite?.name ?? "").replace(/\d+$/, "");
	const signature = (target) => JSON.stringify([
		base(target),
		Object.values(target.variables).map(({ name, type }) => [name, type]).sort(),
		fields(target).map(({ value }) => String(value)).sort()
	]);
	function useOwn(copy, others) {
		const choices = fields(copy).flatMap((field) => {
			const listId = spriteList(field.value);
			return listId === void 0 || listOf(copy, listId) ? [] : [{
				field,
				listId
			}];
		});
		if (!choices.length) return;
		const same = signature(copy);
		const sources = others.filter((target) => signature(target) === same);
		const own = new Map(Object.entries(copy.variables).flatMap(([id, { type, name }]) => type === "list" ? [[name, id]] : []));
		let changed = false;
		for (const { field, listId } of choices) {
			const source = sources.find((target) => listOf(target, listId));
			const id = source && own.get(listOf(source, listId).name);
			if (!id) continue;
			field.value = JSON.stringify({
				listId: id,
				scope: "sprite"
			});
			changed = true;
		}
		if (changed) copy.blocks?.resetCache?.();
	}
	function follow() {
		const { targets } = vm.runtime;
		const stage = targets.find((target) => target.isStage);
		const sprites = targets.filter((target) => !target.isStage && target.isOriginal !== false && target.sprite);
		const added = sprites.filter((target) => !known.has(target.sprite));
		if (stage && known.has(stage) && added.length) {
			const before = sprites.filter((target) => known.has(target.sprite));
			for (const target of added) useOwn(target, before);
		}
		if (stage) known.add(stage);
		for (const target of added) known.add(target.sprite);
	}
	follow();
	return vm.on ? listen(vm, { targetsUpdate: follow }) : () => void 0;
}
function spriteList(value) {
	try {
		const ref = typeof value === "string" ? JSON.parse(value) : void 0;
		return ref?.scope === "sprite" && typeof ref.listId === "string" ? ref.listId : void 0;
	} catch {}
}
// src/standalone.ts
function standalone(scratch) {
	const vm = scratch.extensions.unsandboxed && scratch.vm;
	if (!vm) return createExtension(scratch);
	const { runtime } = vm;
	const lists = createScratchLists(model_exports, runtime, {
		getListStorage: (owner, id) => runtime.ext_kubohiroyanamedvalues?.getListStorage?.(owner, id),
		getListDeclaration: (owner, id) => runtime.ext_kubohiroyanamedvalues?.getListDeclaration?.(owner, id)
	});
	const stop = followCopies(vm, extensionConfig.id + "_menu_lists");
	return Object.assign(createExtension(scratch, void 0, lists), { dispose() {
		stop();
		lists.dispose();
	} });
}
// src/index.ts
requireUnsandboxed(Scratch, extensionConfig);
Scratch.extensions.register(standalone(Scratch));

})(Scratch);
