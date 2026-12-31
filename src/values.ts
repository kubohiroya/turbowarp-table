import type {Failure, Json, Result} from './api.js';

export const success = <T>(value: T): Result<T> => ({ok: true, value});
export const failure = (code: string, row?: number): Failure =>
  row === undefined ? {ok: false, code} : {ok: false, code, row};

/** Reject values JSON would round, erase, or turn into null. */
export function jsonError(value: unknown, ancestors = new Set<object>()): string | undefined {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return;
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return 'NOT_FINITE';
    if (Number.isInteger(value) && !Number.isSafeInteger(value)) return 'PRECISION';
    return;
  }
  if (typeof value !== 'object' || ancestors.has(value) || ancestors.size > 512) return 'INVALID_JSON';
  if (!Array.isArray(value) && ![Object.prototype, null].includes(Object.getPrototypeOf(value))) return 'INVALID_JSON';
  ancestors.add(value);
  for (const child of Array.isArray(value) ? value : Object.values(value)) {
    const issue = jsonError(child, ancestors);
    if (issue) return issue;
  }
  ancestors.delete(value);
}

/** Independent copy, including held values with a custom Symbol.toPrimitive. */
export function copy(value: Json): Json {
  if (value === null || typeof value !== 'object') return value;
  return Array.isArray(value) ? value.map(copy)
    : Object.fromEntries(Object.entries(value).map(([key, item]) => [key, copy(item)]));
}

export function equal(a: Json, b: Json): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((x, i) => equal(x, b[i]!));
  if (Array.isArray(b)) return false;
  return Object.keys(a).length === Object.keys(b).length &&
    Object.entries(a).every(([key, value]) => Object.hasOwn(b, key) && equal(value, b[key]!));
}
