export type Json = null | boolean | number | string | Json[] | {
    [key: string]: Json;
};
export type ListRef = {
    ownerId: string;
    listId: string;
};
export type Column = string | number;
export type Result<T> = {
    ok: true;
    value: T;
} | {
    ok: false;
    code: string;
    row?: number;
};
export type Match = {
    index: number;
    value: Json;
};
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
    matchingRows?(column: Column, op: 'eq' | 'gt' | 'lt', value: Json): Result<readonly Match[]>;
    rowsWhere(column: Column, op: 'eq' | 'gt' | 'lt', value: Json): Result<readonly number[]>;
    validate(row: number): Result<readonly {
        path: string;
        reason: string;
    }[]>;
    invalidRows(): Result<readonly number[]>;
}
export type Failure = Extract<Result<never>, {
    ok: false;
}>;
export type StorageMode = 'native' | 'json-text';
type Decoded = {
    ok: true;
    value: Json;
} | {
    ok: false;
    text: string;
    reason: 'syntax' | 'precision';
};
type Kind = 'objects' | 'matrix' | 'nested' | 'scalars' | 'mixed';
interface Storage {
    decode(item: Json): Decoded;
    encode(value: Json, held?: Json): Json;
}
/** The pure ./model subpath of Variable Table. Inject it without loading its React views. */
export interface TableModel<Schema> {
    native: Storage;
    jsonText: Storage;
    guessStorage(items: readonly Json[]): Storage;
    columnKeys(items: readonly Decoded[], kind: Kind, declared?: Schema): Column[];
    schemaKind(schema: Schema | undefined): Kind;
    getAt(value: Json, path: readonly Column[]): Json | undefined;
    setAt(value: Json, path: readonly Column[], next: Json): Json;
    misfitAt(item: Json, schema: Schema): string | undefined;
}
/** Supply the executing instance's list object and its original sprite's declarations. */
export interface ListBinding<Schema> {
    list: {
        value: Json[];
        _monitorUpToDate?: boolean;
    };
    storage?: StorageMode;
    /** null indicates a declaration that could not be resolved. */
    schema?: Schema | null;
}
export interface TableSource<Schema, FunctionRef = unknown> {
    resolve(ref: Readonly<ListRef>): ListBinding<Schema> | undefined;
    /** Optional identity-only check for suspended calls. Equivalent to resolve(ref)?.list === list. */
    isCurrent?(ref: Readonly<ListRef>, list: ListBinding<Schema>['list']): boolean;
    call?(fn: FunctionRef, args: Json[]): Promise<Result<Json>>;
}
/** Resolve menu identities in the executing target, including its own clone-local list. */
export type SavedList = {
    listId: string;
    scope: 'stage' | 'sprite';
};
export interface BlockLists {
    choices(): readonly {
        text: string;
        ref: ListRef;
        saved?: SavedList;
    }[];
    openSaved?(ref: SavedList, callerTargetId: string): Result<Table>;
    open(ref: ListRef, callerTargetId: string): Result<Table>;
}
export {};
