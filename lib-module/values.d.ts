import type { Failure, Json, Result } from './api.js';
export declare const success: <T>(value: T) => Result<T>;
export declare const failure: (code: string, row?: number) => Failure;
/** Reject values JSON would round, erase, or turn into null. */
export declare function jsonError(value: unknown, ancestors?: Set<object>): string | undefined;
/** Independent copy, including held values with a custom Symbol.toPrimitive. */
export declare function copy(value: Json): Json;
export declare function equal(a: Json, b: Json): boolean;
