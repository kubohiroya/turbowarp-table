import {extensionConfig} from './config.js';
import definitions from './block-definitions.json' with {type: 'json'};
import type {ScratchApi, TurboWarpExtension} from './runtime-api.js';
import type {BlockLists, Column, Failure, Json, Result, Table} from './api.js';
import {failure, jsonError, success} from './values.js';

type Args = Record<string, unknown>;
type Util = {thread: object, target?: {id: string}};
const modeNames: Record<string, string> = {value: '値のまま', string: '文字列', number: '数値', boolean: '真偽', json: 'JSON'};

function input({MODE, VALUE}: Args): Result<Json> {
  let value: unknown;
  if (MODE === 'value') value = VALUE;
  else if (MODE === 'string') value = String(VALUE);
  else if (MODE === 'number' && (typeof VALUE === 'number' || (typeof VALUE === 'string' && VALUE.trim()))) {
    value = Number(VALUE);
  } else if (MODE === 'boolean' && (VALUE === true || VALUE === false || VALUE === 'true' || VALUE === 'false')) {
    value = VALUE === true || VALUE === 'true';
  } else if (MODE === 'json' && typeof VALUE === 'string') {
    try { value = JSON.parse(VALUE); } catch { return failure('INVALID_JSON'); }
  } else return failure('INVALID_INPUT');
  const problem = jsonError(value);
  return problem ? failure(problem) : success(value as Json);
}

export class TableExtension implements TurboWarpExtension {
  private readonly errors = new WeakMap<object, Failure>();
  constructor(private readonly scratch: ScratchApi, readonly api?: Table, private readonly lists?: BlockLists) {}

  private get japanese() { return this.scratch.translate.language?.split('-')[0] === 'ja'; }

  getInfo() {
    return {
      id: extensionConfig.id,
      name: this.japanese ? '表' : this.scratch.translate(definitions.extensionName),
      docsURI: extensionConfig.docsURI,
      blockIconURI: extensionConfig.blockIconURI,
      menus: {
        lists: definitions.menus.lists,
        modes: {...definitions.menus.modes, items: definitions.menus.modes.items.map(value => ({
          value, text: this.japanese ? modeNames[value] : value
        }))}
      },
      blocks: definitions.blocks.map(block => ({
        opcode: block.opcode,
        blockType: this.scratch.BlockType[block.blockType as keyof ScratchApi['BlockType']],
        text: this.japanese ? block.ja : this.scratch.translate(block.text),
        arguments: Object.fromEntries(Object.entries(block.arguments).map(([name, arg]) => [name, {
          ...arg, type: this.scratch.ArgumentType[arg.type as keyof ScratchApi['ArgumentType']]
        }]))
      }))
    };
  }

  getLists() {
    const options = this.lists?.choices().map(({text, ref}) => ({text, value: JSON.stringify(ref)}));
    return options?.length ? options : [{text: this.japanese ? '表' : 'table', value: ''}];
  }

  hasProvider(): boolean { return this.api != null || this.lists != null; }
  lastError(_: Args, util: Util) { return this.errors.get(util.thread)?.code ?? ''; }
  errorRow(_: Args, util: Util) { return this.errors.get(util.thread)?.row ?? 0; }

  private open(value: unknown, util: Util): Result<Table> {
    if (!this.lists) {
      if (!this.api) return failure('UNAVAILABLE');
      return value == null || value === '' ? success(this.api) : failure('NO_LIST');
    }
    if (!util.target) return failure('NO_TARGET');
    let ref = value;
    if (typeof value === 'string') {
      try { ref = JSON.parse(value); } catch { return failure('NO_LIST'); }
    }
    if (!ref || typeof ref !== 'object' || !('ownerId' in ref) || !('listId' in ref) ||
      typeof ref.ownerId !== 'string' || typeof ref.listId !== 'string') return failure('NO_LIST');
    return this.lists.open({ownerId: ref.ownerId, listId: ref.listId}, util.target.id);
  }

  private run<T>(args: Args, util: Util, action: (table: Table, key: Column) => Result<T>, fallback: false | '' = '') {
    const opened = this.open(args.LIST, util);
    const result = (() => {
      if (!opened.ok) return opened;
      let key = args.COLUMN as Column;
      if (typeof key === 'string' && /^[1-9]\d*$/.test(key)) {
        const keys = opened.value.columns();
        if (!keys.ok) return keys;
        if (typeof keys.value[0] === 'number') key = Number(key);
      }
      return action(opened.value, key);
    })();
    if (!result.ok) {
      this.errors.set(util.thread, result);
      return fallback;
    }
    this.errors.delete(util.thread);
    return result.value;
  }

  columns(a: Args, u: Util) { return this.run(a, u, t => t.columns()); }
  sum(a: Args, u: Util) { return this.run(a, u, (t, k) => t.sum(k)); }
  cell(a: Args, u: Util) { return this.run(a, u, (t, k) => t.cell(Number(a.ROW), k)); }
  hasCell(a: Args, u: Util) { return this.run(a, u, (t, k) => t.hasCell(Number(a.ROW), k), false); }

  cellType(a: Args, u: Util) {
    return this.run(a, u, (t, k) => {
      const x = t.cell(Number(a.ROW), k);
      if (!x.ok) return x.code === 'MISSING' ? success('missing') : x;
      return success(x.value === null ? 'null' : Array.isArray(x.value) ? 'array' : typeof x.value);
    });
  }

  cellJson(a: Args, u: Util) {
    return this.run(a, u, (t, k) => {
      const x = t.cell(Number(a.ROW), k);
      return x.ok ? success(JSON.stringify(x.value)) : x;
    });
  }

  setCell(a: Args, u: Util) {
    this.run(a, u, (t, k) => {
      const next = input(a);
      return next.ok ? t.setCell(Number(a.ROW), k, next.value) : next;
    });
  }

  findFirst(a: Args, u: Util) {
    return this.run(a, u, (t, k) => {
      const test = input(a);
      return test.ok ? t.findFirst(k, test.value) : test;
    });
  }

  validRow(a: Args, u: Util) {
    return this.run(a, u, t => {
      const x = t.validate(Number(a.ROW));
      return x.ok ? success(!x.value.length) : x;
    }, false);
  }

  invalidCount(a: Args, u: Util) {
    return this.run(a, u, t => {
      const x = t.invalidRows();
      return x.ok ? success(x.value.length) : x;
    });
  }
}
