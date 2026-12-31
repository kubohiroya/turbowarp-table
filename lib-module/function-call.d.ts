import type { Result } from './api.js';
/** Prefer a signal-aware provider. On 0.29.1 stop just the thread owned by this call if the VM supports it. */
export declare function invoke(runtime: {
    _stopThread?(thread: object): void;
}, fn: unknown, args: unknown[], targetId: string, signal: AbortSignal): Promise<Result<unknown>>;
