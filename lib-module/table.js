import { copy, equal, failure, jsonError, success } from './values.js';
import { rowOperations } from './rows.js';
function snapshot(model, binding) {
    const items = binding.list.value;
    const storage = binding.storage === 'native' ? model.native
        : binding.storage === 'json-text' ? model.jsonText : model.guessStorage(items);
    const rows = [];
    let shape;
    let width = 0;
    for (const [index, item] of items.entries()) {
        if (binding.storage === 'json-text' && typeof item !== 'string')
            return failure('WRONG_STORAGE', index + 1);
        const decoded = storage.decode(item);
        if (!decoded.ok)
            return failure(decoded.reason === 'precision' ? 'PRECISION' : 'INVALID_JSON', index + 1);
        const row = decoded.value;
        if (row === null || typeof row !== 'object')
            return failure('INVALID_ROW', index + 1);
        const problem = jsonError(row);
        if (problem)
            return failure(problem, index + 1);
        const kind = Array.isArray(row) ? 'matrix' : 'objects';
        if (shape && shape !== kind)
            return failure('MIXED_ROWS', index + 1);
        shape = kind;
        if (Array.isArray(row))
            width = Math.max(width, row.length);
        rows.push(row);
    }
    if (!shape) {
        const kind = model.schemaKind(binding.schema ?? undefined);
        shape = kind === 'matrix' || kind === 'nested' ? 'matrix' : 'objects';
        if (shape === 'matrix')
            width = model.columnKeys([], shape, binding.schema ?? undefined).length;
    }
    return success({ binding, storage, rows, shape, width });
}
function keyOf({ shape, width }, column) {
    if (shape === 'objects')
        return typeof column === 'string' ? success(column) : failure('INVALID_COLUMN');
    if (typeof column !== 'number' || !Number.isSafeInteger(column) || column < 1 || column > width) {
        return failure('INVALID_COLUMN');
    }
    return success(column - 1);
}
const validRow = (rows, row) => Number.isSafeInteger(row) && row >= 1 && row <= rows.length;
/** Each operation resolves the current list anew; a recreated list cannot inherit old handles. */
export function createTableHost(model, source) {
    function openTable(reference) {
        const ref = Object.freeze({ ...reference });
        const initial = source.resolve(ref)?.list;
        if (!initial)
            return failure('NO_LIST');
        function read(run) {
            const current = source.resolve(ref);
            if (!current || current.list !== initial)
                return failure('NO_LIST');
            const state = snapshot(model, current);
            return state.ok ? run(state.value) : state;
        }
        function at(row, column, action) {
            return read(state => {
                if (!validRow(state.rows, row))
                    return failure('INVALID_ROW', row);
                const key = keyOf(state, column);
                if (!key.ok)
                    return key;
                return action(state, key.value, model.getAt(state.rows[row - 1], [key.value]));
            });
        }
        function matching(column, op, value, first) {
            return read(state => {
                const key = keyOf(state, column);
                if (!key.ok)
                    return key;
                const problem = jsonError(value);
                if (problem)
                    return failure(problem);
                if (op !== 'eq' && typeof value !== 'number')
                    return failure('NOT_NUMBER');
                const matches = [];
                for (const [index, row] of state.rows.entries()) {
                    const item = model.getAt(row, [key.value]);
                    if (item === undefined)
                        continue;
                    let matched;
                    if (op === 'eq')
                        matched = equal(item, value);
                    else {
                        if (typeof item !== 'number' || typeof value !== 'number')
                            return failure('NOT_NUMBER', index + 1);
                        matched = op === 'gt' ? item > value : item < value;
                    }
                    if (matched) {
                        matches.push({ index: index + 1, value: row });
                        if (first)
                            break;
                    }
                }
                return success(matches);
            });
        }
        const call = source.call?.bind(source);
        const live = () => source.isCurrent?.(ref, initial) ?? source.resolve(ref)?.list === initial;
        const table = {
            ...rowOperations(() => read(state => success(state.rows.map(copy))), call && (async (fn, args) => {
                // Keep row snapshots across edits, but never across replacement of the list itself.
                if (!live())
                    return failure('CANCELLED');
                const result = await call(fn, args);
                return live() ? result : failure('CANCELLED');
            })),
            columns: () => read(state => {
                const columns = model.columnKeys(state.rows.map(value => ({ ok: true, value })), state.shape, state.binding.schema ?? undefined);
                return success(columns.map(key => typeof key === 'number' ? key + 1 : key));
            }),
            hasCell: (row, col) => at(row, col, (_, _key, current) => success(current !== undefined)),
            cell: (row, col) => at(row, col, (_, _key, current) => current === undefined ? failure('MISSING', row) : success(copy(current))),
            setCell: (row, col, value) => at(row, col, (state, key) => {
                const { binding: { schema, list }, rows, storage } = state;
                const old = rows[row - 1];
                if (Array.isArray(old) && typeof key === 'number' && key >= old.length)
                    return failure('INVALID_COLUMN', row);
                const problem = jsonError(value);
                if (problem)
                    return failure(problem, row);
                if (schema === null)
                    return failure('NO_SCHEMA', row);
                const next = model.setAt(old, [key], copy(value));
                if (schema && model.misfitAt(next, schema))
                    return failure('SCHEMA_MISMATCH', row);
                list.value[row - 1] = storage.encode(next, list.value[row - 1]);
                list._monitorUpToDate = false;
                return success(undefined);
            }),
            matchingRows(column, op, value) {
                const matches = matching(column, op, value, false);
                return matches.ok ? success(matches.value.map(({ index, value }) => ({ index, value: copy(value) }))) : matches;
            },
            rowsWhere(column, op, value) {
                const matches = matching(column, op, value, false);
                return matches.ok ? success(matches.value.map(m => m.index)) : matches;
            },
            findFirst(column, value) {
                const matched = matching(column, 'eq', value, true);
                return matched.ok ? success(matched.value[0]?.index ?? 0) : matched;
            },
            sum: column => read(state => {
                if (state.rows.length === 0 && typeof column === 'number' && Number.isSafeInteger(column) && column > 0) {
                    return success(0);
                }
                const key = keyOf(state, column);
                if (!key.ok)
                    return key;
                let total = 0;
                for (const [index, row] of state.rows.entries()) {
                    const value = model.getAt(row, [key.value]);
                    if (value == null)
                        continue;
                    if (typeof value !== 'number')
                        return failure('NOT_NUMBER', index + 1);
                    total += value;
                    const problem = jsonError(total);
                    if (problem)
                        return failure(problem, index + 1);
                }
                return success(total);
            }),
            validate: row => read(state => {
                if (!validRow(state.rows, row))
                    return failure('INVALID_ROW', row);
                if (!state.binding.schema)
                    return failure('NO_SCHEMA');
                const reason = model.misfitAt(state.rows[row - 1], state.binding.schema);
                return success(reason ? [{ path: '', reason }] : []);
            }),
            invalidRows: () => read(({ rows, binding: { schema } }) => schema ?
                success(rows.flatMap((row, index) => model.misfitAt(row, schema) ? [index + 1] : [])) : failure('NO_SCHEMA'))
        };
        return success(table);
    }
    return { openTable };
}
