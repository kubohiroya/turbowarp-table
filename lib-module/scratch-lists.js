import { listen, projectBoundaries } from '@kubohiroya/turbowarp-runtime-adapter/extension';
import { callFunction, originalOf } from '@kubohiroya/turbowarp-runtime-adapter/ports';
import { createTableHost } from './table.js';
import { failure, jsonError, success } from './values.js';
/** Resolve saved owner IDs against the caller, never against the currently edited target. */
export function createScratchLists(model, runtime, values) {
    let generation = new AbortController();
    let disposed = false;
    function reset() {
        generation.abort();
        if (!disposed)
            generation = new AbortController();
    }
    const stop = listen(runtime, projectBoundaries(reset));
    // List IDs persist, but importing a sprite twice gives both the same ones. A sprite list is always the caller's own.
    function savedOwner({ scope, listId }, caller) {
        const owner = scope === 'stage' ? runtime.targets.find(target => target.isStage) : originalOf(caller);
        if (!owner || (scope === 'sprite' && owner.isStage))
            return;
        return Object.hasOwn(owner.variables, listId) && owner.variables[listId]?.type === 'list' ? owner : undefined;
    }
    const lists = {
        reset,
        dispose() {
            if (disposed)
                return;
            disposed = true;
            reset();
            stop();
        },
        choices() {
            if (disposed)
                return [];
            const editing = runtime.getEditingTarget?.();
            const owner = editing && originalOf(editing);
            return runtime.targets.filter(t => t.isStage || t === owner).flatMap(t => Object.entries(t.variables).filter(([, v]) => v.type === 'list').map(([listId, v]) => ({ text: v.name, ref: { listId, ownerId: t.id }, saved: { listId, scope: t.isStage ? 'stage' : 'sprite' } })));
        },
        openSaved({ scope, listId }, callerId) {
            // VM target IDs are regenerated when a project is loaded.
            const caller = runtime.targets.find(t => t.id === callerId);
            if (disposed || !caller)
                return failure('NO_TARGET');
            const saved = { scope, listId };
            const owner = savedOwner(saved, caller);
            return owner ? lists.open({ ownerId: owner.id, listId }, callerId, saved) : failure('NO_LIST');
        },
        open(ref, callerId, saved) {
            const { signal } = generation;
            const caller = runtime.targets.find(t => t.id === callerId);
            const owner = runtime.targets.find(t => t.id === ref.ownerId);
            if (disposed || !caller)
                return failure('NO_TARGET');
            if (!owner || (!owner.isStage && originalOf(caller) !== owner))
                return failure('NO_LIST');
            const instance = owner.isStage ? owner : caller;
            // A clone can outlive a list declaration or keep a copy of the old list.
            const { listId } = ref;
            const declared = owner.variables[listId];
            const initial = instance.variables[listId];
            const live = () => !signal.aborted && runtime.targets.includes(caller) && runtime.targets.includes(owner) &&
                (!saved || savedOwner(saved, caller) === owner) && (owner.isStage || originalOf(caller) === owner) &&
                Object.hasOwn(owner.variables, listId) && owner.variables[listId] === declared && declared?.type === 'list' &&
                Object.hasOwn(instance.variables, listId) && instance.variables[listId] === initial && initial?.type === 'list';
            return createTableHost(model, {
                resolve() {
                    if (!live() || !initial || !Array.isArray(initial.value))
                        return;
                    const storage = values?.getListStorage(owner.id, listId);
                    const declaration = values?.getListDeclaration(owner.id, listId);
                    return {
                        list: initial,
                        ...(storage ? { storage } : {}),
                        ...(declaration ? { schema: declaration.schema ?? null } : {})
                    };
                },
                isCurrent: (_, list) => list === initial && live() && Array.isArray(initial.value),
                async call(fn, args) {
                    if (!live())
                        return failure('CANCELLED');
                    const result = await callFunction(runtime, fn, args, callerId, { signal });
                    if (!live())
                        return failure('CANCELLED');
                    if (!result.ok)
                        return result;
                    return jsonError(result.value) ? failure('INVALID_RETURN') : success(result.value);
                }
            }).openTable(ref);
        }
    };
    return lists;
}
