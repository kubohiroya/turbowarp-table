import {invoke} from './function-call.js';
import type {BlockLists, Json, ListBinding, StorageMode, TableModel} from './api.js';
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
  return {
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
    openSaved({scope, listId}, callerId) {
      // VM target IDs are regenerated when a project is loaded. List IDs persist.
      const caller = runtime.targets.find(t => t.id === callerId);
      if (!caller || disposed) return failure('NO_TARGET');
      const candidates = runtime.targets.filter(t =>
        (scope === 'stage' ? t.isStage : !t.isStage && t.isOriginal !== false) &&
        Object.hasOwn(t.variables, listId) && t.variables[listId]?.type === 'list');
      const owner = candidates[0];
      if (candidates.length !== 1 || !owner || (!owner.isStage && original(caller) !== owner)) return failure('NO_LIST');
      return this.open({ownerId: owner.id, listId}, callerId);
    },
    open(ref, callerId) {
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
        (owner.isStage || original(caller) === owner) &&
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
        async call(fn, args) {
          if (!live()) return failure('CANCELLED');
          const result = await invoke(runtime, fn, args, callerId, signal);
          if (!live()) return failure('CANCELLED');
          if (!result.ok) return result;
          return jsonError(result.value) ? failure('INVALID_RETURN') : success(result.value as Json);
        }
      }).openTable(ref);
    }
  };
}
