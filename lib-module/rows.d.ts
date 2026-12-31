import type { Json, Result, Table } from './api.js';
type RowMethods<F> = Pick<Table<F>, 'filterRows' | 'mapRows' | 'findRow' | 'reduceRows' | 'sortRows'>;
/** A host invokes a Named Functions reference in the caller's scope. Never evaluate project text. */
export declare function rowOperations<F>(snapshot: () => Result<Json[]>, call?: (fn: F, args: Json[]) => Promise<Result<Json>>): RowMethods<F>;
export {};
