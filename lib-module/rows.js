import { copy, failure, jsonError, success } from './values.js';
/** A host invokes a Named Functions reference in the caller's scope. Never evaluate project text. */
export function rowOperations(snapshot, call) {
    async function invoke(fn, args, row) {
        if (!call)
            return failure('UNAVAILABLE');
        try {
            const result = await call(fn, args.map(copy));
            if (!result.ok)
                return failure(result.code, row);
            const problem = jsonError(result.value);
            return problem ? failure(problem, row) : success(copy(result.value));
        }
        catch {
            return failure('EXECUTION_FAILED', row);
        }
    }
    // Snapshot JSON function references before the first suspension. Other host tokens stay opaque.
    function capture(fn) {
        if (!fn || typeof fn !== 'object' || !('$function' in fn))
            return success(fn);
        const problem = jsonError(fn);
        return problem ? failure(problem) : success(copy(fn));
    }
    async function select(fn, mode) {
        const values = snapshot();
        if (!values.ok)
            return values;
        const predicate = capture(fn);
        if (!predicate.ok)
            return predicate;
        const rows = [];
        for (const [i, row] of values.value.entries()) {
            const item = await invoke(predicate.value, [row], i + 1);
            if (!item.ok)
                return item;
            if (mode === 'map')
                rows.push(item.value);
            else if (typeof item.value !== 'boolean')
                return failure('INVALID_RETURN', i + 1);
            else if (item.value) {
                if (mode === 'find')
                    return success({ rows, first: i + 1 });
                rows.push(row);
            }
        }
        return success({ rows, first: 0 });
    }
    return {
        async filterRows(fn) {
            const result = await select(fn, 'filter');
            return result.ok ? success(result.value.rows) : result;
        },
        async mapRows(fn) {
            const result = await select(fn, 'map');
            return result.ok ? success(result.value.rows) : result;
        },
        async findRow(fn) {
            const result = await select(fn, 'find');
            return result.ok ? success(result.value.first) : result;
        },
        async reduceRows(fn, initial) {
            const values = snapshot();
            if (!values.ok)
                return values;
            const problem = jsonError(initial);
            if (problem)
                return failure(problem);
            const reducer = capture(fn);
            if (!reducer.ok)
                return reducer;
            let aggregate = copy(initial);
            for (const [i, row] of values.value.entries()) {
                const result = await invoke(reducer.value, [aggregate, row], i + 1);
                if (!result.ok)
                    return result;
                aggregate = result.value;
            }
            return success(aggregate);
        },
        async sortRows(fn) {
            const values = snapshot();
            if (!values.ok)
                return values;
            const comparator = capture(fn);
            if (!comparator.ok)
                return comparator;
            // Stable bottom-up merge. Array.sort cannot await a project comparator.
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
                        if (!result.ok)
                            return result;
                        if (typeof result.value !== 'number')
                            return failure('INVALID_RETURN', a + 1);
                        merged.push(result.value <= 0 ? order[left++] : order[right++]);
                    }
                    while (left < middle)
                        merged.push(order[left++]);
                    while (right < end)
                        merged.push(order[right++]);
                }
                order = merged;
            }
            return success(order.map(index => values.value[index]));
        }
    };
}
