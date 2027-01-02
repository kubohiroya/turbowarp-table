import {createExtension as namedFunctions} from '@kubohiroya/turbowarp-named-functions/bundle-module';
import {EventEmitter} from 'node:events';
import {describe, expect, it, vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {parseExtensionBuildSettings} from '@kubohiroya/turbowarp-extension-manifest/build-profile';
import * as model from '@kubohiroya/turbowarp-plus-editor-variable-table/model';
import {bundleModuleMetadata, createScratchLists, createTableHost, createExtension, type Table, type ScratchApi} from '../src/bundle-module.js';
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
  it('restores stage and sprite menus with new target IDs and rejects lost lists', () => {
    const list = (price: number) => ({name: 'goods', type: 'list', value: [{price}]});
    const make = (id: string, price: number, isStage = false) => ({id, isStage, variables: {x: list(price)}});
    const targets = [make('oldStage', 1, true), make('oldCat', 2)];
    const runtime = Object.assign(new EventEmitter(), {targets, getEditingTarget: () => targets[1]});
    const lists = createScratchLists(model, runtime);
    const ext = createExtension(host('en'), undefined, lists);
    const menu = ext.getLists();
    expect(menu.map(item => JSON.parse(item.value))).toEqual([
      {listId: 'x', scope: 'stage'}, {listId: 'x', scope: 'sprite'}
    ]);
    const previous = lists.open({ownerId: 'oldCat', listId: 'x'}, 'oldCat');
    if (!previous.ok) throw Error(previous.code);
    runtime.emit('RUNTIME_DISPOSED');
    expect(previous.value.sum('price')).toMatchObject({ok: false, code: 'NO_LIST'});
    const cat = make('newCat', 3);
    targets.splice(0, 2, make('newStage', 4, true), cat);
    runtime.emit('PROJECT_LOADED');
    expect(ext.getLists()).toEqual(menu);
    const util = {target: cat, thread: {}};
    const read = (LIST: string) => ext.sum({LIST, COLUMN: 'price'}, util);
    expect(read(menu[0]!.value)).toBe(4);
    expect(read(menu[1]!.value)).toBe(3);
    expect(read(JSON.stringify({ownerId: 'oldCat', listId: 'x'}))).toBe('');
    // The same sprite, imported again, has a list with the same ID.
    const again = make('again', 9);
    targets.push(again);
    expect(read(menu[1]!.value)).toBe(3);
    expect(ext.sum({LIST: menu[1]!.value, COLUMN: 'price'}, {target: again, thread: {}})).toBe(9);
    Reflect.deleteProperty(cat.variables, 'x');
    expect(read(menu[1]!.value)).toBe('');
    expect(ext.lastError({}, util)).toBe('NO_LIST');
    lists.dispose();
  });

  it('keeps restored rows typed and invalidates clone handles on deletion or replacement', async () => {
    const rows = (price: number) => ({name: 'goods', type: 'list', value: [{price,
      code: '005', text: '{"x":1}', fn: {$function: 'f'}, nested: [false, null]}]});
    const original = {id: 'cat', variables: {x: rows(10)}};
    const clone = (id: string, price: number) => ({id, isOriginal: false, sprite: {clones: [original]},
      variables: {x: rows(price)}});
    const first = clone('first', 20);
    const second = clone('second', 30);
    const runtime = {targets: [original, first, second],
      [Symbol.for('@kubohiroya/turbowarp-named-functions/function-calls/v1')]: {
        callResult: vi.fn(async () => ({ok: true, value: 1}))
      }};
    const lists = createScratchLists(model, runtime);
    const ref = {ownerId: 'cat', listId: 'x'};
    const opened = lists.open(ref, first.id);
    if (!opened.ok) throw Error(opened.code);
    const table = opened.value;
    const saved = JSON.stringify(first.variables.x.value);
    expect(table.setCell(1, 'price', 41).ok).toBe(true);
    first.variables.x.value = JSON.parse(saved);
    expect(table.sum('price')).toEqual({ok: true, value: 20});
    expect(table.setCell(1, 'price', Number.MAX_SAFE_INTEGER + 1)).toMatchObject({code: 'PRECISION'});
    expect(first.variables.x.value).toEqual(rows(20).value);
    expect(original.variables.x).toEqual(rows(10));
    expect(second.variables.x).toEqual(rows(30));

    const pending = table.mapRows({$function: 'f'});
    Reflect.deleteProperty(original.variables, 'x');
    expect(lists.open(ref, first.id)).toEqual({ok: false, code: 'NO_LIST'});
    original.variables.x = rows(70);
    expect(await pending).toMatchObject({ok: false, code: 'CANCELLED'});
    expect(table.setCell(1, 'price', 99)).toEqual({ok: false, code: 'NO_LIST'});
    expect(first.variables.x.value).toEqual(rows(20).value);
    expect(original.variables.x).toEqual(rows(70));
    lists.dispose();
  });

  it('uses the executing clone, resolves declarations on the original, and cancels stale calls', async () => {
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

it('passes on what the function calls port reports and cancels only the pending call on reset', async () => {
  const target = {id: 'cat', variables: {x: {type: 'list', name: 'x', value: [{price: 4}]}}};
  const key = Symbol.for('@kubohiroya/turbowarp-named-functions/function-calls/v1');
  const callResult = vi.fn((fn: unknown, args: {price: number}[], _: string, {signal}: {signal: AbortSignal}) => {
    if (fn === 'hidden') return Promise.resolve({ok: false, code: 'OUT_OF_SCOPE', message: 'hidden'});
    if (fn !== 'wait') return Promise.resolve({ok: true, value: args[0]!.price});
    return new Promise(resolve => signal.addEventListener('abort', () =>
      resolve({ok: false, code: 'CANCELLED', message: 'stopped'})));
  });
  const runtime: {targets: typeof target[]; [key]?: object} = {targets: [target]};
  const lists = createScratchLists(model, runtime);
  function open() {
    const result = lists.open({ownerId: target.id, listId: 'x'}, target.id);
    if (!result.ok) throw Error(result.code);
    return result.value;
  }
  const rows = open();
  expect(await rows.mapRows('price')).toEqual({ok: false, code: 'UNAVAILABLE', row: 1});
  // A version of Named Functions before 0.30.0.
  runtime[key] = {resolve: () => ({}), call: async () => 1};
  expect(await rows.mapRows('price')).toEqual({ok: false, code: 'UNAVAILABLE', row: 1});
  runtime[key] = {callResult};
  expect(await rows.mapRows('hidden')).toEqual({ok: false, code: 'OUT_OF_SCOPE', row: 1});
  expect(await rows.mapRows({$function: 'price'})).toEqual({ok: true, value: [4]});
  expect(callResult).toHaveBeenLastCalledWith({$function: 'price'}, [{price: 4}], 'cat', {signal: expect.any(AbortSignal)});
  const pending = rows.mapRows('wait');
  lists.reset();
  expect(await pending).toEqual({ok: false, code: 'CANCELLED', row: 1});
  expect(await open().mapRows('price')).toEqual({ok: true, value: [4]});
  lists.dispose();
});

describe('Variable Table model and block interchange', () => {
  it.each([model.native, model.jsonText])('round-trips $id without interpreting cell data', storage => {
    const schema: model.Schema = {type: 'object', required: ['price'], properties: {price: {type: 'integer'}}};
    const original = {price: 10, code: '001', text: '{"x":1}', callback: {$function: 'never'}, value: null};
    const row = model.setAt(original, ['price'], model.parseInput('１００', 'number'));
    expect(model.misfitAt(row, schema)).toBeUndefined();
    const value = [storage.encode(row), storage.encode({...original, price: 120})];
    const list = {name: 'goods', type: 'list', value};
    const target = {id: 'cat', variables: {goods: list}};
    const adapter = createScratchLists(model, {targets: [target]}, {
      getListStorage: () => storage.id, getListDeclaration: () => ({schema})
    });
    const extension = createExtension(host('ja'), undefined, adapter);
    const util = {target, thread: {}};
    const cell = {LIST: JSON.stringify({listId: 'goods', ownerId: 'cat'}), COLUMN: 'price', ROW: 2};
    expect(extension.sum(cell, util)).toBe(220);
    extension.setCell({...cell, MODE: 'number', VALUE: '150'}, util);
    expect(extension.sum(cell, util)).toBe(250);
    const saved = JSON.stringify({value: list.value, storage: storage.id, schema});
    for (const VALUE of ['9007199254740993', '3.5']) {
      extension.setCell({...cell, MODE: 'number', VALUE}, util);
      expect(JSON.stringify({value: list.value, storage: storage.id, schema})).toBe(saved);
    }
    adapter.dispose();
    const restored = JSON.parse(saved);
    const decoded = restored.value.map((v: model.Json) => storage.decode(v));
    expect(decoded).toEqual([100, 150].map(price => ({ok: true, value: {...original, price}})));
    expect(restored.value.map((v: model.Json) => typeof v)).toEqual(
      storage.id === 'native' ? ['object', 'object'] : ['string', 'string']);
    expect(restored.schema).toEqual(schema);
  });
});

it('uses released Named Functions to resolve saved IDs, legacy names, scopes and captures', async () => {
  const sprite = (name: string, id: string) => ({
    id: name, sprite: {clones: []}, isOriginal: true, getName: () => name,
    variables: {goods: {name: 'goods', type: 'list', value: [{price: 100}, {price: 120}]}},
    blocks: {_blocks: {hat: {id: 'hat', opcode: 'kubohiroyanamedfunctions_defineFunction', topLevel: true,
      mutation: {blockInfo: {namedDefinition: {name: 'expensive', id, scope: 'sprite', run: 'frames',
        schema: '{"type":"object","properties":{"row":{"type":"object"}},"required":["row"]}'}}}
    }}}
  });
  const catId = 'a'.repeat(32);
  const cat = sprite('Cat', catId);
  const dog = sprite('Dog', 'b'.repeat(32));
  const targets = [cat, dog];
  type Thread = {topBlock: string, target: typeof cat};
  const threads: Thread[] = [];
  const runtime = Object.assign(new EventEmitter(), {
    targets, threads, getTargetById: (id: string) => targets.find(t => t.id === id),
    _pushThread(topBlock: string, target: typeof cat) {
      const thread = {topBlock, target};
      threads.push(thread);
      queueMicrotask(() => {
        const util = {thread};
        const price = Number(functions.functionArgument({PATH: 'row.price'}, util));
        const minimum = Number(functions.functionArgument({PATH: 'minimum'}, util));
        functions.returnValue({VALUE: price > minimum}, util);
      });
      return thread;
    }
  });
  const scratch = host('en');
  const functions = namedFunctions({...scratch, extensions: {unsandboxed: true, register: vi.fn()},
    BlockType: {...scratch.BlockType, LOOP: 'loop', CONDITIONAL: 'conditional', XML: 'xml'},
    ArgumentType: {...scratch.ArgumentType, IMAGE: 'image'}, vm: {runtime}});
  const lists = createScratchLists(model, runtime);
  const opened = lists.open({ownerId: cat.id, listId: 'goods'}, cat.id);
  if (!opened.ok) throw Error(opened.code);
  const table = opened.value;
  const captured = {args: {minimum: 110}};
  const saved = {$function: catId + ':beforeRename', with: captured};
  const pending = table.filterRows(saved);
  captured.args.minimum = 200;
  expect(await pending).toEqual({ok: true, value: [{price: 120}]});
  const legacy = {$function: 'expensive', sprite: 'Cat', with: {args: {minimum: 110}}};
  expect(await table.findRow(JSON.stringify(legacy))).toEqual({ok: true, value: 2});
  expect(await table.findRow({...legacy, sprite: 'Dog'})).toEqual({ok: false, code: 'OUT_OF_SCOPE', row: 1});
  // A replacement with the same name has a different persistent definition ID.
  cat.blocks = sprite('Cat', 'c'.repeat(32)).blocks;
  expect(await table.findRow({$function: catId + ':expensive'})).toEqual({ok: false, code: 'NOT_FOUND', row: 1});
  expect(threads.map(t => t.target.id)).toEqual(['Cat', 'Cat', 'Cat', 'Cat']);
  lists.dispose();
  functions.dispose();
});

it('connects the standalone bundle only to the current VM and releases its listeners', async () => {
  const {standalone} = await import('../src/standalone.js');
  const target = {id: 'sprite', isOriginal: true, variables: {
    rows: {type: 'list', name: 'prices', value: ['{"price":10}', '{"price":20}']}
  }};
  const runtime = Object.assign(new EventEmitter(), {targets: [target], getEditingTarget: () => target});
  const scratch = {...host('en'), vm: {runtime}};
  const util = {target, thread: {}};
  const args = {LIST: JSON.stringify({scope: 'sprite', listId: 'rows'}), COLUMN: 'price'};
  const sandbox = standalone(scratch);
  expect(sandbox.hasProvider()).toBe(false);
  expect(sandbox.sum(args, util)).toBe('');
  expect(sandbox.lastError({}, util)).toBe('UNAVAILABLE');
  expect(runtime.eventNames()).toEqual([]);

  scratch.extensions.unsandboxed = true;
  const table = standalone(scratch);
  expect(table.sum(args, util)).toBe(30);
  const getListStorage = vi.fn(() => 'json-text');
  Object.assign(runtime, {ext_kubohiroyanamedvalues: {getListStorage}});
  expect(table.sum(args, util)).toBe(30);
  expect(getListStorage).toHaveBeenCalledWith('sprite', 'rows');
  expect(table.sum(args, {...util, target: {id: 'unknown'}})).toBe('');
  expect(runtime.listenerCount('PROJECT_START')).toBe(1);
  if (!('dispose' in table) || typeof table.dispose !== 'function') throw Error('missing standalone cleanup');
  table.dispose();
  expect(runtime.eventNames()).toEqual([]);
  expect(table.sum(args, util)).toBe('');
});

it('keeps to the list of the caller when another original with the same ID is imported', async () => {
  const make = (id: string, key: string, price: number) => ({id, variables: {
    [key]: {type: 'list', name: 'items', value: [{price}, {price: 1}, {price: 2}]}
  }});
  const cat = make('cat', 'x', 3);
  const copy = make('copy', 'y', 4);
  const clone = {...make('clone', 'x', 5), isOriginal: false, sprite: {clones: [cat]}};
  const targets = [cat, clone, copy];
  const callResult = vi.fn(async () => ({ok: true, value: 1}));
  const runtime = {targets, [Symbol.for('@kubohiroya/turbowarp-named-functions/function-calls/v1')]: {callResult}};
  const lists = createScratchLists(model, runtime);
  const ref = {scope: 'sprite' as const, listId: 'x'};
  const current = lists.openSaved!(ref, clone.id);
  if (!current.ok) throw Error(current.code);
  expect(current.value.sum('price')).toEqual({ok: true, value: 8});
  expect(lists.openSaved!(ref, copy.id)).toMatchObject({code: 'NO_LIST'});
  const pending = current.value.sortRows('compare');
  targets.push(make('import', 'x', 7));
  expect((await pending).ok).toBe(true);
  expect(callResult.mock.calls.length).toBeGreaterThan(1);
  expect(current.value.setCell(1, 'price', 0).ok).toBe(true);
  const imported = lists.openSaved!(ref, 'import');
  if (!imported.ok) throw Error(imported.code);
  expect(imported.value.setCell(1, 'price', 8).ok).toBe(true);
  expect(targets.map(t => Object.values(t.variables)[0]!.value[0]!.price)).toEqual([3, 0, 4, 8]);
  lists.dispose();
});

it('cancels a suspended second comparison on stop and ignores the late result', async () => {
  const data = [{p: 4}, {p: 1}, {p: 3}, {p: 2}];
  const cat = {id: 'cat', variables: {x: {type: 'list', name: 'items', value: data}}};
  let ready!: () => void;
  const waiting = new Promise<void>(resolve => { ready = resolve; });
  // The second call finishes just as it is cancelled. Its result must not be used.
  const callResult = vi.fn().mockResolvedValueOnce({ok: true, value: 1})
    .mockImplementationOnce((_fn, _args, _id, {signal}: {signal: AbortSignal}) => {
      ready();
      return new Promise(resolve => signal.addEventListener('abort', () => resolve({ok: true, value: 1})));
    });
  const runtime = Object.assign(new EventEmitter(), {targets: [cat],
    [Symbol.for('@kubohiroya/turbowarp-named-functions/function-calls/v1')]: {callResult}});
  const lists = createScratchLists(model, runtime);
  const ext = createExtension(host('ja'), undefined, lists);
  const util = {thread: {}, target: cat};
  const pending = ext.sortRows({LIST: JSON.stringify({listId: 'x', scope: 'sprite'}), FN: 'compare'}, util);
  await waiting;
  runtime.emit('PROJECT_STOP_ALL');
  expect(await pending).toBe('');
  expect(ext.lastError({}, util)).toBe('CANCELLED');
  expect(ext.errorRow({}, util)).toBe(3);
  expect(callResult).toHaveBeenCalledTimes(2);
  expect(cat.variables.x.value.map(row => row.p)).toEqual([4, 1, 3, 2]);
  lists.dispose();
});
