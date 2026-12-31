import {describe, expect, it, vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {parseExtensionBuildSettings} from '@kubohiroya/turbowarp-extension-manifest/build-profile';
import * as model from '@kubohiroya/turbowarp-plus-editor-variable-table/model';
import {bundleModuleMetadata, createTableHost, createExtension, type Table, type ScratchApi} from '../src/bundle-module.js';
import {extensionConfig} from '../src/config.js';
import definitions from '../src/block-definitions.json' with {type: 'json'};

function host(language: string): ScratchApi {
  return {
    extensions: {unsandboxed: false, register: vi.fn()},
    BlockType: {COMMAND: 'command', REPORTER: 'reporter', BOOLEAN: 'Boolean', HAT: 'hat'},
    ArgumentType: {STRING: 'string', NUMBER: 'number', BOOLEAN: 'Boolean'},
    Cast: {toString: String, toNumber: Number, toBoolean: Boolean},
    translate: Object.assign((message: string | {default: string}) =>
      typeof message === 'string' ? message : message.default, {language})
  };
}

describe('Table', () => {
  it('matches the build settings, block definition and icon', () => {
    expect(parseExtensionBuildSettings(extensionConfig).id).toBe('kubohiroyatable');
    expect(bundleModuleMetadata.id).toBe(extensionConfig.id);
    expect(extensionConfig.blockIconURI).toBe('data:image/svg+xml;base64,' +
      readFileSync('assets/block-icon.svg').toString('base64'));
    const scratch = host('en');
    const instance = createExtension(scratch);
    expect(scratch.extensions.register).not.toHaveBeenCalled();
    expect(instance.getInfo().blocks.slice(0, 1)).toEqual([{
      opcode: 'hasProvider', blockType: 'Boolean', text: definitions.blocks[0]!.text, arguments: {}
    }]);
    expect(instance.hasProvider()).toBe(false);
  });

  it('keeps provider state per instance and never calls it during inspection', () => {
    const provider = new Proxy({} as Table, {get() { throw Error('unexpected provider access'); }});
    const scratch = host('ja-JP');
    const connected = createExtension(scratch, provider);
    expect(connected.getInfo().name).toBe('表');
    expect(connected.getInfo().blocks[0]?.text).toBe('表 API に接続している');
    expect(connected.api).toBe(provider);
    expect(connected.hasProvider()).toBe(true);
    expect(createExtension(scratch).hasProvider()).toBe(false);
  });
});

describe('table blocks', () => {
  it('preserves same-name identities and lets the host select the executing clone', () => {
    const stage = {value: [{price: 1}]};
    const original = {value: [{price: 10}]};
    const clone = {value: original.value.slice()};
    const hostApi = createTableHost(model, {
      resolve: ref => ref.listId !== 'goods' ? undefined :
        {list: ref.ownerId === 'stage' ? stage : ref.ownerId === 'original' ? original : clone}
    });
    const instance = createExtension(host('ja'), undefined, {
      choices: () => ['stage', 'original'].map(ownerId => ({text: '商品', ref: {ownerId, listId: 'goods'}})),
      open: (ref, caller) => hostApi.openTable({...ref, ownerId: ref.ownerId === 'stage' ? 'stage' : caller})
    });
    const [shared, local] = instance.getLists();
    const util = {thread: {}, target: {id: 'clone'}};
    const args = {LIST: local!.value, COLUMN: 'price', ROW: 1};
    instance.setCell({...args, MODE: 'number', VALUE: '20'}, util);
    expect(instance.sum(args, util)).toBe(20);
    expect(instance.cell({...args, LIST: shared!.value}, util)).toBe(1);
    expect(instance.cell(args, {...util, target: {id: 'original'}})).toBe(10);
    expect(instance.cell({...args, LIST: '商品'}, util)).toBe('');
    expect(instance.lastError({}, util)).toBe('NO_LIST');
  });

  it('keeps typed inputs and thread-local error state across reads', () => {
    const list = {value: [{'1': 1}]};
    const opened = createTableHost(model, {resolve: () => ({list})}).openTable({ownerId: 'stage', listId: 'x'});
    if (!opened.ok) throw Error(opened.code);
    const ext = createExtension(host('en'), opened.value);
    const a = {thread: {}}, b = {thread: {}};
    const args = {ROW: 1, COLUMN: '1', VALUE: '001', MODE: 'string'};
    ext.setCell(args, a);
    expect(ext.cellJson(args, a)).toBe('"001"');
    expect(ext.findFirst(args, a)).toBe(1);
    expect(ext.cell({...args, COLUMN: 'missing'}, a)).toBe('');
    expect(ext.lastError({}, a)).toBe('MISSING');
    expect(ext.errorRow({}, a)).toBe(1);
    expect(ext.lastError({}, b)).toBe('');
    expect(ext.lastError({}, a)).toBe('MISSING');
    expect(ext.cellType({...args, COLUMN: 'missing'}, a)).toBe('missing');
    expect(ext.lastError({}, a)).toBe('');
    ext.setCell({...args, MODE: 'json', VALUE: '{oops'}, a);
    expect(ext.lastError({}, a)).toBe('INVALID_JSON');
    expect(ext.cell(args, a)).toBe('001');
    ext.setCell({...args, MODE: 'json', VALUE: 'null'}, a);
    expect(ext.hasCell(args, a)).toBe(true);
    expect(ext.cellType(args, a)).toBe('null');
    expect(ext.cellJson(args, a)).toBe('null');
    ext.setCell({...args, MODE: 'boolean', VALUE: 'false'}, a);
    expect(ext.cell(args, a)).toBe(false);
  });
});

describe('VM list adapter', () => {
  it('uses the executing clone, resolves declarations on the original, and cancels stale calls', async () => {
    const {createScratchLists} = await import('../src/bundle-module.js');
    const original = {id: 'sprite', isOriginal: true, variables: {
      x: {name: 'goods', type: 'list', value: [{p: 2}]}
    }};
    const clone = {id: 'clone', isOriginal: false, sprite: {clones: [original]}, variables: {
      x: {name: 'goods', type: 'list', value: [{p: 5}, {p: 8}]}
    }};
    const port = {callResult: vi.fn(async (_fn: unknown, args: {p: number}[]) => ({ok: true, value: args[0]!.p}))};
    const runtime = {targets: [original, clone], getEditingTarget: () => original,
      [Symbol.for('@kubohiroya/turbowarp-named-functions/function-calls/v1')]: port};
    const values = {getListStorage: vi.fn(() => 'native' as const), getListDeclaration: vi.fn(() => undefined)};
    const lists = createScratchLists(model, runtime, values);
    const ext = createExtension(host('ja'), undefined, lists);
    const args = {LIST: ext.getLists()[0]!.value, FN: {$function: 'price'}};
    const util = {thread: {}, target: clone};
    expect(await ext.mapRows(args, util)).toEqual([5, 8]);
    expect(port.callResult).toHaveBeenCalledWith(args.FN, [{p: 5}], 'clone', expect.any(Object));
    expect(values.getListStorage).toHaveBeenCalledWith('sprite', 'x');
    expect(lists.open({ownerId: 'clone', listId: 'x'}, 'sprite').ok).toBe(false);
    const delayed = ext.mapRows(args, util);
    lists.reset();
    expect(await delayed).toBe('');
    expect(ext.lastError({}, util)).toBe('CANCELLED');
    lists.dispose();
    expect(lists.choices()).toEqual([]);
  });

  it('freezes matching rows for nested loops and keeps independent threads', () => {
    const list = {value: [{p: 2}, {p: 8}]};
    const opened = createTableHost(model, {resolve: () => ({list})}).openTable({ownerId: 'a', listId: 'x'});
    if (!opened.ok) throw Error(opened.code);
    const ext = createExtension(host('ja'), opened.value);
    const args = {COLUMN: 'p', OP: 'gt', MODE: 'number', VALUE: 0};
    const outer = {thread: {}, stackFrame: {}, startBranch: vi.fn()};
    const inner = {...outer, stackFrame: {}};
    ext.forEachRow(args, outer);
    expect(ext.currentRow({}, outer)).toBe(1);
    expect(ext.currentRow({}, {thread: {}})).toBe('');
    list.value[1]!.p = 14;
    ext.forEachRow({...args, VALUE: 10}, inner);
    expect(ext.currentCell(args, inner)).toBe(14);
    ext.forEachRow(args, inner);
    expect(ext.currentCell(args, outer)).toBe(2);
    ext.forEachRow(args, outer);
    expect(ext.currentCell(args, outer)).toBe(8);
    ext.forEachRow(args, outer);
    expect(ext.currentCell(args, outer)).toBe('');
    expect(outer.startBranch).toHaveBeenCalledTimes(3);
  });
});

it('uses public resolve/call, maps failures and retires only the pending invocation on reset', async () => {
  const {createScratchLists} = await import('../src/bundle-module.js');
  const target = {id: 'cat', variables: {x: {type: 'list', name: 'x', value: [{price: 4}]}}};
  const key = Symbol.for('@kubohiroya/turbowarp-named-functions/function-calls/v1');
  const thread = {};
  let finish!: (value: number) => void;
  const call = vi.fn(async (name: string, args: {price: number}[], _: string, options: {onThread(t: object): void}) => {
    if (name === 'fail') throw Error('invalid');
    if (name === 'wait') {
      options.onThread(thread);
      return new Promise<number>(resolve => { finish = resolve; });
    }
    return args[0]!.price;
  });
  const port = {resolve: (name: string) => name === 'missing' ? undefined : {}, call};
  const runtime = {targets: [target], _stopThread: vi.fn(), [key]: port};
  const lists = createScratchLists(model, runtime);
  function open() {
    const result = lists.open({ownerId: target.id, listId: 'x'}, target.id);
    if (!result.ok) throw Error(result.code);
    return result.value;
  }
  const rows = open();
  expect(await rows.mapRows('missing')).toEqual({ok: false, code: 'NOT_FOUND', row: 1});
  expect(call).not.toHaveBeenCalled();
  expect(await rows.mapRows('fail')).toEqual({ok: false, code: 'CALL_FAILED', row: 1});
  expect(await rows.mapRows({$function: 'price'})).toEqual({ok: true, value: [4]});
  expect(call).toHaveBeenLastCalledWith('{"$function":"price"}', [{price: 4}], 'cat', expect.anything());
  const pending = rows.mapRows('wait');
  lists.reset();
  expect(await pending).toEqual({ok: false, code: 'CANCELLED', row: 1});
  expect(runtime._stopThread).toHaveBeenCalledExactlyOnceWith(thread);
  finish(90);
  const next = open();
  expect(await next.mapRows('price')).toEqual({ok: true, value: [4]});
  const stale = next.mapRows('wait');
  runtime[key] = {...port};
  finish(91);
  expect(await stale).toMatchObject({ok: false, code: 'CANCELLED'});
  lists.dispose();
});
