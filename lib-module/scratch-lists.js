import { createTableHost } from './table.js';
import { failure, jsonError, success } from './values.js';
const callsKey = Symbol.for('@kubohiroya/turbowarp-named-functions/function-calls/v1');
const original = (target) => target.isOriginal === false ? target.sprite?.clones[0] : target;
const boundaries = ['PROJECT_STOP_ALL', 'PROJECT_START', 'PROJECT_LOADED', 'RUNTIME_DISPOSED'];
/** Resolve saved owner IDs against the caller, never against the currently edited target. */
export function createScratchLists(model, runtime, values) {
    let generation = new AbortController();
    let disposed = false;
    function reset() {
        generation.abort();
        if (!disposed)
            generation = new AbortController();
    }
    for (const event of boundaries)
        runtime.on?.(event, reset);
    return {
        reset,
        dispose() {
            if (disposed)
                return;
            disposed = true;
            reset();
            for (const event of boundaries)
                (runtime.off ?? runtime.removeListener)?.call(runtime, event, reset);
        },
        choices() {
            if (disposed)
                return [];
            const editing = runtime.getEditingTarget?.();
            const owner = editing && original(editing);
            return runtime.targets.filter(t => t.isStage || t === owner).flatMap(t => Object.entries(t.variables).filter(([, v]) => v.type === 'list').map(([listId, v]) => ({ text: v.name, ref: { listId, ownerId: t.id } })));
        },
        open(ref, callerId) {
            const { signal } = generation;
            const caller = runtime.targets.find(t => t.id === callerId);
            const owner = runtime.targets.find(t => t.id === ref.ownerId);
            if (disposed || !caller)
                return failure('NO_TARGET');
            if (!owner || (!owner.isStage && original(caller) !== owner))
                return failure('NO_LIST');
            const instance = owner.isStage ? owner : caller;
            const live = () => !signal.aborted && runtime.targets.includes(caller) && runtime.targets.includes(owner);
            return createTableHost(model, {
                resolve({ listId }) {
                    if (!live() || !Object.hasOwn(instance.variables, listId))
                        return;
                    const list = instance.variables[listId];
                    if (list?.type !== 'list' || !Array.isArray(list.value))
                        return;
                    const storage = values?.getListStorage(owner.id, listId);
                    const declaration = values?.getListDeclaration(owner.id, listId);
                    return {
                        list: list,
                        ...(storage ? { storage } : {}),
                        ...(declaration ? { schema: declaration.schema ?? null } : {})
                    };
                },
                async call(fn, args) {
                    if (!live())
                        return failure('CANCELLED');
                    const port = Reflect.get(runtime, callsKey);
                    if (!port?.callResult)
                        return failure('UNAVAILABLE');
                    const result = await port.callResult(fn, args, callerId, { signal });
                    if (!live())
                        return failure('CANCELLED');
                    if (!result.ok)
                        return result;
                    return jsonError(result.value) ? failure('INVALID_RETURN') : success(result.value);
                }
            }).openTable(ref);
        }
    };
}
