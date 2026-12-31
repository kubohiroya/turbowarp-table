import type {Result} from './api.js';
import {failure, success} from './values.js';

const key = Symbol.for('@kubohiroya/turbowarp-named-functions/function-calls/v1');
interface Calls {
  resolve?(fn: string, targetId: string): unknown;
  call?(fn: string, args: unknown[], targetId: string, options: {onThread(thread: object): void}): Promise<unknown>;
  callResult?(fn: unknown, args: unknown[], targetId: string, options: {signal: AbortSignal}): Promise<Result<unknown>>;
}

/** Prefer a signal-aware provider. On 0.29.1 stop just the thread owned by this call if the VM supports it. */
export async function invoke(runtime: {_stopThread?(thread: object): void}, fn: unknown, args: unknown[],
  targetId: string, signal: AbortSignal): Promise<Result<unknown>> {
  const port: Calls | undefined = Reflect.get(runtime, key);
  if (signal.aborted) return failure('CANCELLED');
  if (!port) return failure('UNAVAILABLE');

  let thread: object | undefined;
  let abort: () => void;
  const cancelled = new Promise<Result<unknown>>(resolve => {
    abort = () => {
      resolve(failure('CANCELLED'));
      if (thread) runtime._stopThread?.(thread);
    };
    signal.addEventListener('abort', abort, {once: true});
  });
  try {
    const run = async () => {
      if (port.callResult) return port.callResult(fn, args, targetId, {signal});
      if (!port.call || !port.resolve) return failure('UNAVAILABLE');
      const name = typeof fn === 'string' ? fn : JSON.stringify(fn);
      if (!name || !port.resolve(name, targetId)) return failure('NOT_FOUND');
      if (signal.aborted) return failure('CANCELLED');
      return success(await port.call(name, args, targetId, {
        onThread(started) {
          thread = started;
          if (signal.aborted) runtime._stopThread?.(started);
        }
      }));
    };
    const result = await Promise.race([run(), cancelled]);
    return signal.aborted || Reflect.get(runtime, key) !== port ? failure('CANCELLED') : result;
  } catch {
    return failure(signal.aborted ? 'CANCELLED' : 'CALL_FAILED');
  } finally {
    signal.removeEventListener('abort', abort!);
  }
}
