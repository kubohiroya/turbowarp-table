import type { ListRef, Result, Table, TableModel, TableSource } from './api.js';
/** Each operation resolves the current list anew; a recreated list cannot inherit old handles. */
export declare function createTableHost<S, F = unknown>(model: TableModel<S>, source: TableSource<S, F>): {
    openTable: (reference: ListRef) => Result<Table<F>>;
};
