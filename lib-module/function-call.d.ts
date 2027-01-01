import type { Result } from './api.js';
/** Named Functions 0.30.0 or later decides what a target may call, and reports failure and cancellation itself. */
export declare function invoke(runtime: object, fn: unknown, args: unknown[], targetId: string, signal: AbortSignal): Promise<Result<unknown>>;
