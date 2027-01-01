import {invoke} from './function-call.js';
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
  _stopThread?(thread: object): void;
  getEditingTarget?(): Target | undefined;
  on?(event: string, listener: () => void): void;
  off?(event: string, listener: () => void): void;
  removeListener?(event: string, listener: () => void): void;
};
export interface ListDeclarations {
  getListStorage(targetId: string, listId: string): StorageMode | undefined;
  getListDeclaration(targetId: string, listId: string): {schema?: unknown} | undefined;
}
const original = (target: Target) => target.isOriginal === false ? target.sprite?.clones[0] : target;
const boundaries = ['PROJECT_STOP_ALL', 'PROJECT_START', 'PROJECT_LOADED', 'RUNTIME_DISPOSED'];

/** Resolve saved owner IDs against the caller, never against the currently edited target. */
export function createScratchLists<S>(model: TableModel<S>, runtime: ListRuntime, values?: ListDeclarations):
BlockLists & {reset(): void; dispose(): void} {
  let generation = new AbortController();
  let disposed = false;
  function reset() {
    generation.abort();
    if (!disposed) generation = new AbortController();
  }
  for (const event of boundaries) runtime.on?.(event, reset);
  function savedOwner({scope, listId}: SavedList) {
    let owner: Target | undefined;
    for (const target of runtime.targets) {
      if (scope === 'stage' ? !target.isStage : target.isStage || target.isOriginal === false) continue;
      if (!Object.hasOwn(target.variables, listId) || target.variables[listId]?.type !== 'list') continue;
      if (owner) return;
      owner = target;
    }
    return owner;
  }
  const lists = {
    reset,
    dispose() {
      if (disposed) return;
      disposed = true;
      reset();
      for (const event of boundaries) (runtime.off ?? runtime.removeListener)?.call(runtime, event, reset);
    },
    choices() {
      if (disposed) return [];
      const editing = runtime.getEditingTarget?.();
      const owner = editing && original(editing);
      return runtime.targets.filter(t => t.isStage || t === owner).flatMap(t =>
        Object.entries(t.variables).filter(([, v]) => v.type === 'list').map(([listId, v]) =>
          ({text: v.name, ref: {listId, ownerId: t.id}, saved: {listId, scope: t.isStage ? 'stage' as const : 'sprite' as const}})));
    },
    openSaved({scope, listId}: SavedList, callerId: string) {
      // VM target IDs are regenerated when a project is loaded. List IDs persist.
      if (disposed || !runtime.targets.some(t => t.id === callerId)) return failure('NO_TARGET');
      const saved = {scope, listId};
      const owner = savedOwner(saved);
      return owner ? lists.open({ownerId: owner.id, listId}, callerId, saved) : failure('NO_LIST');
    },
    open(ref: ListRef, callerId: string, saved?: SavedList) {
      const {signal} = generation;
      const caller = runtime.targets.find(t => t.id === callerId);
      const owner = runtime.targets.find(t => t.id === ref.ownerId);
      if (disposed || !caller) return failure('NO_TARGET');
      if (!owner || (!owner.isStage && original(caller) !== owner)) return failure('NO_LIST');
      const instance = owner.isStage ? owner : caller;
      // A clone can outlive a list declaration or keep a copy of the old list.
      const {listId} = ref;
      const declared = owner.variables[listId];
      const initial = instance.variables[listId];
      const live = () => !signal.aborted && runtime.targets.includes(caller) && runtime.targets.includes(owner) &&
        (!saved || savedOwner(saved) === owner) && (owner.isStage || original(caller) === owner) &&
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
          const result = await invoke(runtime, fn, args, callerId, signal);
          if (!result.ok) return result;
          return jsonError(result.value) ? failure('INVALID_RETURN') : success(result.value as Json);
        }
      }).openTable(ref);
    }
  };
  return lists;
}
