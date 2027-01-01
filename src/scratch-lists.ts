import {listen, projectBoundaries} from '@kubohiroya/turbowarp-runtime-adapter/extension';
import {callFunction, originalOf} from '@kubohiroya/turbowarp-runtime-adapter/ports';
import type {BlockLists, Json, ListBinding, ListRef, SavedList, StorageMode, TableModel} from './api.js';
import {createTableHost} from './table.js';
import {failure, jsonError, success} from './values.js';

interface Variable {
  type: string;
  name: string;
  value: unknown;
  _monitorUpToDate?: boolean;
}
type Target = {
  id: string;
  isStage?: boolean;
  isOriginal?: boolean;
  variables: Record<string, Variable>;
  sprite?: {clones: readonly Target[]};
};
export type ListRuntime = {
  targets: readonly Target[];
  getEditingTarget?(): Target | undefined;
  on?(event: string, listener: () => void): void;
  off?(event: string, listener: () => void): void;
  removeListener?(event: string, listener: () => void): void;
};
export interface ListDeclarations {
  getListStorage(targetId: string, listId: string): StorageMode | undefined;
  getListDeclaration(targetId: string, listId: string): {schema?: unknown} | undefined;
}

/** Resolve saved owner IDs against the caller, never against the currently edited target. */
export function createScratchLists<S>(model: TableModel<S>, runtime: ListRuntime, values?: ListDeclarations):
BlockLists & {reset(): void; dispose(): void} {
  let generation = new AbortController();
  let disposed = false;
  function reset() {
    generation.abort();
    if (!disposed) generation = new AbortController();
  }
  const stop = listen(runtime, projectBoundaries(reset));
  // List IDs persist, but importing a sprite twice gives both the same ones. A sprite list is always the caller's own.
  function savedOwner({scope, listId}: SavedList, caller: Target) {
    const owner = scope === 'stage' ? runtime.targets.find(target => target.isStage) : originalOf(caller);
    if (!owner || (scope === 'sprite' && owner.isStage)) return;
    return Object.hasOwn(owner.variables, listId) && owner.variables[listId]?.type === 'list' ? owner : undefined;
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
      return runtime.targets.filter(t => t.isStage || t === owner).flatMap(t =>
        Object.entries(t.variables).filter(([, v]) => v.type === 'list').map(([listId, v]) =>
          ({text: v.name, ref: {listId, ownerId: t.id}, saved: {listId, scope: t.isStage ? 'stage' as const : 'sprite' as const}})));
    },
    openSaved({scope, listId}: SavedList, callerId: string) {
      // VM target IDs are regenerated when a project is loaded.
      const caller = runtime.targets.find(t => t.id === callerId);
      if (disposed || !caller) return failure('NO_TARGET');
      const saved = {scope, listId};
      const owner = savedOwner(saved, caller);
      return owner ? lists.open({ownerId: owner.id, listId}, callerId, saved) : failure('NO_LIST');
    },
    open(ref: ListRef, callerId: string, saved?: SavedList) {
      const {signal} = generation;
      const caller = runtime.targets.find(t => t.id === callerId);
      const owner = runtime.targets.find(t => t.id === ref.ownerId);
      if (disposed || !caller) return failure('NO_TARGET');
      if (!owner || (!owner.isStage && originalOf(caller) !== owner)) return failure('NO_LIST');
      const instance = owner.isStage ? owner : caller;
      // A clone can outlive a list declaration or keep a copy of the old list.
      const {listId} = ref;
      const declared = owner.variables[listId];
      const initial = instance.variables[listId];
      const live = () => !signal.aborted && runtime.targets.includes(caller) && runtime.targets.includes(owner) &&
        (!saved || savedOwner(saved, caller) === owner) && (owner.isStage || originalOf(caller) === owner) &&
        Object.hasOwn(owner.variables, listId) && owner.variables[listId] === declared && declared?.type === 'list' &&
        Object.hasOwn(instance.variables, listId) && instance.variables[listId] === initial && initial?.type === 'list';
      return createTableHost<S>(model, {
        resolve() {
          if (!live() || !initial || !Array.isArray(initial.value)) return;
          const storage = values?.getListStorage(owner.id, listId);
          const declaration = values?.getListDeclaration(owner.id, listId);
          return {
            list: initial as ListBinding<S>['list'],
            ...(storage ? {storage} : {}),
            ...(declaration ? {schema: (declaration.schema as S | undefined) ?? null} : {})
          };
        },
        isCurrent: (_, list) => list === initial && live() && Array.isArray(initial.value),
        async call(fn, args) {
          if (!live()) return failure('CANCELLED');
          const result = await callFunction(runtime, fn, args, callerId, {signal});
          if (!live()) return failure('CANCELLED');
          if (!result.ok) return result;
          return jsonError(result.value) ? failure('INVALID_RETURN') : success(result.value as Json);
        }
      }).openTable(ref);
    }
  };
  return lists;
}
