// Name: TurboWarp Table
// ID: kubohiroyatable
// Description: Query, update and summarize rows and columns in Scratch lists.
// By: Hiroya Kubo
// License: MPL-2.0

(function (Scratch) {
  'use strict';

// src/config.ts
var extensionConfig = Object.freeze({
	id: "kubohiroyatable",
	slug: "turbowarp-table",
	name: "TurboWarp Table",
	description: "Query, update and summarize rows and columns in Scratch lists.",
	author: "Hiroya Kubo",
	license: "MPL-2.0",
	unsandboxed: false,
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
		return this.scratch.translate.language?.split("-")[0] === "ja";
	}
	getInfo() {
		return {
			id: extensionConfig.id,
			name: this.japanese ? "表" : this.scratch.translate(block_definitions_default.extensionName),
			docsURI: extensionConfig.docsURI,
			blockIconURI: extensionConfig.blockIconURI,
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
			},
			blocks: block_definitions_default.blocks.map((block) => ({
				opcode: block.opcode,
				blockType: this.scratch.BlockType[block.blockType] ?? "loop",
				...block.blockType === "LOOP" ? { branchCount: 1 } : {},
				text: this.japanese ? block.ja : this.scratch.translate(block.text),
				arguments: Object.fromEntries(Object.entries(block.arguments).map(([name, arg]) => [name, {
					...arg,
					type: this.scratch.ArgumentType[arg.type]
				}]))
			}))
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
Object.freeze({
	formatVersion: 1,
	id: extensionConfig.id,
	unsandboxed: extensionConfig.unsandboxed ? "required" : "not-needed"
});
/** The host owns the provider and registers the extension explicitly. */
function createExtension(scratch, api, lists) {
	return new TableExtension(scratch, api, lists);
}
// src/index.ts
if (extensionConfig.unsandboxed && !Scratch.extensions.unsandboxed) throw new Error(`${extensionConfig.name} must run unsandboxed.`);
Scratch.extensions.register(createExtension(Scratch));

})(Scratch);
