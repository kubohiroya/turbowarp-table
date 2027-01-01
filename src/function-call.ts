import type {Result} from './api.js';
import {failure} from './values.js';

const key = Symbol.for('@kubohiroya/turbowarp-named-functions/function-calls/v1');
interface Calls {
  tryCall?(fn: unknown, args: unknown[], targetId: string, options: {signal: AbortSignal}): Promise<Result<unknown>>;
}

/** Named Functions 0.30.0 or later decides what a target may call, and reports failure and cancellation itself. */
export async function invoke(runtime: object, fn: unknown, args: unknown[], targetId: string,
  signal: AbortSignal): Promise<Result<unknown>> {
  const port: Calls | undefined = Reflect.get(runtime, key);
  return port?.tryCall ? port.tryCall(fn, args, targetId, {signal}) : failure('UNAVAILABLE');
}
