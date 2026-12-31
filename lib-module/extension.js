import { extensionConfig } from './config.js';
import definitions from './block-definitions.json' with { type: 'json' };
import { copy, failure, jsonError, success } from './values.js';
const operators = {
    eq: ['equals', 'に等しい'], gt: ['is greater than', 'より大きい'], lt: ['is less than', 'より小さい']
};
const modeNames = { value: '値のまま', string: '文字列', number: '数値', boolean: '真偽', json: 'JSON' };
function input({ MODE, VALUE }) {
    let value;
    if (MODE === 'value')
        value = VALUE;
    else if (MODE === 'string')
        value = String(VALUE);
    else if (MODE === 'number' && (typeof VALUE === 'number' || (typeof VALUE === 'string' && VALUE.trim()))) {
        value = Number(VALUE);
    }
    else if (MODE === 'boolean' && (VALUE === true || VALUE === false || VALUE === 'true' || VALUE === 'false')) {
        value = VALUE === true || VALUE === 'true';
    }
    else if (MODE === 'json' && typeof VALUE === 'string') {
        try {
            value = JSON.parse(VALUE);
        }
        catch {
            return failure('INVALID_JSON');
        }
    }
    else
        return failure('INVALID_INPUT');
    const problem = jsonError(value);
    return problem ? failure(problem) : success(value);
}
export class TableExtension {
    constructor(scratch, api, lists) {
        this.scratch = scratch;
        this.api = api;
        this.lists = lists;
        this.loops = new WeakMap();
        this.errors = new WeakMap();
    }
    get japanese() { return this.scratch.translate.language?.split('-')[0] === 'ja'; }
    getInfo() {
        return {
            id: extensionConfig.id,
            name: this.japanese ? '表' : this.scratch.translate(definitions.extensionName),
            docsURI: extensionConfig.docsURI,
            blockIconURI: extensionConfig.blockIconURI,
            menus: {
                lists: definitions.menus.lists,
                ops: { acceptReporters: false, items: definitions.menus.ops.items.map(value => ({
                        value, text: operators[value][this.japanese ? 1 : 0]
                    })) },
                modes: { ...definitions.menus.modes, items: definitions.menus.modes.items.map(value => ({
                        value, text: this.japanese ? modeNames[value] : value
                    })) }
            },
            blocks: definitions.blocks.map(block => ({
                opcode: block.opcode,
                blockType: this.scratch.BlockType[block.blockType] ?? 'loop',
                ...(block.blockType === 'LOOP' ? { branchCount: 1 } : {}),
                text: this.japanese ? block.ja : this.scratch.translate(block.text),
                arguments: Object.fromEntries(Object.entries(block.arguments).map(([name, arg]) => [name, {
                        ...arg, type: this.scratch.ArgumentType[arg.type]
                    }]))
            }))
        };
    }
    getLists() {
        const options = this.lists?.choices().map(({ text, ref, saved }) => ({ text, value: JSON.stringify(saved ?? ref) }));
        return options?.length ? options : [{ text: this.japanese ? '表' : 'table', value: '' }];
    }
    hasProvider() { return this.api != null || this.lists != null; }
    lastError(_, util) { return this.errors.get(util.thread)?.code ?? ''; }
    errorRow(_, util) { return this.errors.get(util.thread)?.row ?? 0; }
    open(value, util) {
        if (!this.lists) {
            if (!this.api)
                return failure('UNAVAILABLE');
            return value == null || value === '' ? success(this.api) : failure('NO_LIST');
        }
        if (!util.target)
            return failure('NO_TARGET');
        let ref = value;
        if (typeof value === 'string') {
            try {
                ref = JSON.parse(value);
            }
            catch {
                return failure('NO_LIST');
            }
        }
        if (!ref || typeof ref !== 'object' || !('listId' in ref) || typeof ref.listId !== 'string')
            return failure('NO_LIST');
        if ('scope' in ref) {
            if ('ownerId' in ref || (ref.scope !== 'stage' && ref.scope !== 'sprite'))
                return failure('NO_LIST');
            return this.lists.openSaved?.({ listId: ref.listId, scope: ref.scope }, util.target.id) ?? failure('NO_LIST');
        }
        if (!('ownerId' in ref) || typeof ref.ownerId !== 'string')
            return failure('NO_LIST');
        return this.lists.open({ ownerId: ref.ownerId, listId: ref.listId }, util.target.id);
    }
    run(args, util, action, fallback = '') {
        const opened = this.open(args.LIST, util);
        const result = (() => {
            if (!opened.ok)
                return opened;
            let key = args.COLUMN;
            if (typeof key === 'string' && /^[1-9]\d*$/.test(key)) {
                const keys = opened.value.columns();
                if (!keys.ok)
                    return keys;
                if (typeof keys.value[0] === 'number')
                    key = Number(key);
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
    columns(a, u) { return this.run(a, u, t => t.columns()); }
    sum(a, u) { return this.run(a, u, (t, k) => t.sum(k)); }
    cell(a, u) { return this.run(a, u, (t, k) => t.cell(Number(a.ROW), k)); }
    hasCell(a, u) { return this.run(a, u, (t, k) => t.hasCell(Number(a.ROW), k), false); }
    cellType(a, u) {
        return this.run(a, u, (t, k) => {
            const x = t.cell(Number(a.ROW), k);
            if (!x.ok)
                return x.code === 'MISSING' ? success('missing') : x;
            return success(x.value === null ? 'null' : Array.isArray(x.value) ? 'array' : typeof x.value);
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
        return this.run(a, u, t => {
            const x = t.validate(Number(a.ROW));
            return x.ok ? success(!x.value.length) : x;
        }, false);
    }
    invalidCount(a, u) {
        return this.run(a, u, t => {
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
            return '';
        }
        this.errors.delete(thread);
        return result.value;
    }
    filterRows(a, u) { return this.apply(a, u, t => t.filterRows(a.FN)); }
    findRow(a, u) { return this.apply(a, u, t => t.findRow(a.FN)); }
    mapRows(a, u) { return this.apply(a, u, t => t.mapRows(a.FN)); }
    reduceRows(a, u) { return this.apply(a, u, t => t.reduceRows(a.FN, a.INITIAL)); }
    sortRows(a, u) { return this.apply(a, u, t => t.sortRows(a.FN)); }
    forEachRow(args, util) {
        const stack = this.loops.get(util.thread) ?? [];
        let loop = stack.at(-1);
        if (!loop || loop.frame !== util.stackFrame) {
            const rows = this.run(args, util, (table, key) => {
                const inputValue = input(args);
                if (!inputValue.ok)
                    return inputValue;
                if (args.OP !== 'eq' && args.OP !== 'gt' && args.OP !== 'lt')
                    return failure('INVALID_OPERATOR');
                return table.matchingRows?.(key, args.OP, inputValue.value) ?? failure('UNAVAILABLE');
            });
            if (!rows || !rows.length)
                return;
            loop = { frame: util.stackFrame, rows, next: 0 };
            stack.push(loop);
            this.loops.set(util.thread, stack);
        }
        if (loop.next < loop.rows.length) {
            loop.next++;
            util.startBranch(1, true);
        }
        else {
            stack.pop();
            if (!stack.length)
                this.loops.delete(util.thread);
        }
    }
    current(thread) {
        const loop = this.loops.get(thread)?.at(-1);
        const match = loop?.rows[loop.next - 1];
        if (match)
            this.errors.delete(thread);
        else
            this.errors.set(thread, failure('NO_CURRENT_ROW'));
        return match;
    }
    currentRow(_, u) { return this.current(u.thread)?.index ?? ''; }
    currentCell(a, u) {
        const match = this.current(u.thread);
        if (!match)
            return '';
        const row = match.value;
        const key = a.COLUMN;
        if (Array.isArray(row)) {
            const index = Number(key);
            if (Number.isSafeInteger(index) && index > 0 && index <= row.length)
                return copy(row[index - 1]);
        }
        else if (row && typeof row === 'object' && typeof key === 'string' && Object.hasOwn(row, key)) {
            return copy(row[key]);
        }
        this.errors.set(u.thread, failure('MISSING', match.index));
        return '';
    }
}
