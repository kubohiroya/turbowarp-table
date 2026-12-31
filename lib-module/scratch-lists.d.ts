import type { BlockLists, StorageMode, TableModel } from './api.js';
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
    sprite?: {
        clones: readonly Target[];
    };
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
    getListDeclaration(targetId: string, listId: string): {
        schema?: unknown;
    } | undefined;
}
/** Resolve saved owner IDs against the caller, never against the currently edited target. */
export declare function createScratchLists<S>(model: TableModel<S>, runtime: ListRuntime, values?: ListDeclarations): BlockLists & {
    reset(): void;
    dispose(): void;
};
export {};
