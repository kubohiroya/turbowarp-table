import { failure } from './values.js';
const key = Symbol.for('@kubohiroya/turbowarp-named-functions/function-calls/v1');
/** Named Functions 0.30.0 or later decides what a target may call, and reports failure and cancellation itself. */
export async function invoke(runtime, fn, args, targetId, signal) {
    const port = Reflect.get(runtime, key);
    return port?.tryCall ? port.tryCall(fn, args, targetId, { signal }) : failure('UNAVAILABLE');
}
