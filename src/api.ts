// Draft contract for https://github.com/kubohiroya/turbowarp-plus-packages/issues/430. External references are supplied by the host.
export type Json = null | boolean | number | string | Json[] | {[key: string]: Json};
export type ListRef = {ownerId: string, listId: string};
export type Column = string | number;
export type Result<T> = {ok: true, value: T} | {ok: false, code: string, row?: number};

export interface Table<FunctionRef = unknown> {
  filterRows(predicate: FunctionRef): Promise<Result<readonly Json[]>>;
  mapRows(transform: FunctionRef): Promise<Result<readonly Json[]>>;
  reduceRows(reducer: FunctionRef, initial: Json): Promise<Result<Json>>;
  sortRows(compare: FunctionRef): Promise<Result<readonly Json[]>>;
  findRow(predicate: FunctionRef): Promise<Result<number>>;
  columns(): Result<readonly Column[]>;
  hasCell(row: number, column: Column): Result<boolean>;
  cell(row: number, column: Column): Result<Json>;
  setCell(row: number, column: Column, value: Json): Result<void>;
  findFirst(column: Column, value: Json): Result<number>;
  sum(column: Column): Result<number>;
  rowsWhere(column: Column, op: 'eq' | 'gt' | 'lt', value: Json): Result<readonly number[]>;
  validate(row: number): Result<readonly {path: string, reason: string}[]>;
  invalidRows(): Result<readonly number[]>;
}
