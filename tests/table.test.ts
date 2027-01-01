import {describe, expect, it, vi} from 'vitest';
import * as model from '@kubohiroya/turbowarp-plus-editor-variable-table/model';
import {createTableHost, type Json, type ListBinding, type Result, type TableSource} from '../src/bundle-module.js';

const ref = {ownerId: 'clone', listId: 'products'};
const unwrap = <T>(result: Result<T>): T => {
  if (!result.ok) throw Error(result.code);
  return result.value;
};

function setup(value: Json[], declaration: Omit<ListBinding<model.Schema>, 'list'> = {},
  call?: TableSource<model.Schema>['call']) {
  const list = {value, _monitorUpToDate: true};
  const resolve = vi.fn((): ListBinding<model.Schema> | undefined => ({list, ...declaration}));
  const host = createTableHost(model, {resolve, ...(call ? {call} : {})});
  return {list, resolve, host, table: unwrap(host.openTable(ref))};
}

describe('live table', () => {
  it('preserves mixed text/native rows and replaces only the edited item', () => {
    const original = model.holdValue({price: 120, details: {name: 'tea'}});
    const {list, table} = setup(['{"price":100,"code":"001"}', original]);
    expect(unwrap(table.columns())).toEqual(['price', 'code', 'details']);
    expect(unwrap(table.sum('price'))).toBe(220);
    expect(unwrap(table.rowsWhere('price', 'gt', 100))).toEqual([2]);
    expect(unwrap(table.findFirst('code', 1))).toBe(0);
    expect(unwrap(table.findFirst('code', '001'))).toBe(1);
    expect(unwrap(table.findFirst('details', {name: 'tea'}))).toBe(2);
    unwrap(table.setCell(2, 'price', 150));
    expect(unwrap(table.sum('price'))).toBe(250);
    expect(list.value).toEqual(['{"price":100,"code":"001"}', {price: 150, details: {name: 'tea'}}]);
    expect(original.price).toBe(120);
    expect(list._monitorUpToDate).toBe(false);
    unwrap(table.setCell(1, 'price', 110));
    expect(list.value[0]).toBe('{"price":110,"code":"001"}');
    const details = unwrap(table.cell(2, 'details')) as {name: string};
    details.name = 'modified';
    expect(unwrap(table.cell(2, 'details'))).toEqual({name: 'tea'});
  });

  it('uses one-based matrix indices and never extends short rows', () => {
    const {table, list} = setup([[1], '[3,4]']);
    expect(unwrap(table.columns())).toEqual([1, 2]);
    expect(unwrap(table.sum(2))).toBe(4);
    expect(unwrap(table.hasCell(1, 2))).toBe(false);
    expect(table.cell(1, 2)).toEqual({ok: false, code: 'MISSING', row: 1});
    expect(table.setCell(1, 2, 10).ok).toBe(false);
    expect(list.value[0]).toEqual([1]);
    for (const index of [0, 1.5, 3, NaN]) {
      expect(table.cell(index, 1).ok).toBe(false);
      expect(table.cell(1, index).ok).toBe(false);
    }
    unwrap(table.setCell(2, 2, 0));
    expect(list.value[1]).toBe('[3,0]');
  });

  it('distinguishes missing, null, zero, empty text and numeric object keys', () => {
    const {table} = setup([{x: null, '1': ''}, {x: 0}, {}]);
    expect(unwrap(table.hasCell(1, 'x'))).toBe(true);
    expect(unwrap(table.hasCell(3, 'x'))).toBe(false);
    expect(unwrap(table.cell(1, '1'))).toBe('');
    expect(unwrap(table.sum('x'))).toBe(0);
    expect(unwrap(table.rowsWhere('x', 'eq', null))).toEqual([1]);
    expect(table.sum('1')).toEqual({ok: false, code: 'NOT_NUMBER', row: 1});
    expect(table.cell(1, 1).ok).toBe(false);
    expect(unwrap(setup([]).table.columns())).toEqual([]);
    expect(unwrap(setup([]).table.sum('x'))).toBe(0);
  });

  it('keeps native strings as strings and fails closed on malformed rows', () => {
    const cases: [Json[], Omit<ListBinding<model.Schema>, 'list'>, string][] = [
      [['{"v":1}'], {storage: 'native'}, 'INVALID_ROW'],
      [[{v: 1}], {storage: 'json-text'}, 'WRONG_STORAGE'],
      [['{"v":9007199254740993}'], {}, 'PRECISION'],
      [['{"v":'], {}, 'INVALID_JSON'],
      [[{v: Infinity}], {}, 'NOT_FINITE'],
      [[{}, []], {}, 'MIXED_ROWS']
    ];
    for (const [rows, declaration, code] of cases) {
      const {table, list} = setup([...rows], declaration);
      expect(table.setCell(1, 'v', 7)).toMatchObject({ok: false, code});
      expect(list.value).toEqual(rows);
      expect(list._monitorUpToDate).toBe(true);
    }
    expect(unwrap(setup([{v: '{"p":1}'}], {storage: 'native'}).table.cell(1, 'v'))).toBe('{"p":1}');
  });

  it('validates the complete row and rejects unresolved declarations', () => {
    const schema: model.Schema = {
      type: 'object', properties: {code: {type: 'string'}, price: {type: 'number', minimum: 0}},
      required: ['price'], additionalProperties: false
    };
    const {table, list} = setup([{price: 5}, {price: -1}], {schema});
    expect(unwrap(table.columns())).toEqual(['code', 'price']);
    expect(unwrap(table.invalidRows())).toEqual([2]);
    expect(unwrap(table.validate(2))).toHaveLength(1);
    expect(table.setCell(2, 'code', 'x').ok).toBe(false);
    expect(table.setCell(1, 'discount', 2).ok).toBe(false);
    expect(list._monitorUpToDate).toBe(true);
    unwrap(table.setCell(2, 'price', 1));
    expect(unwrap(table.invalidRows())).toEqual([]);
    expect(setup([{}], {schema: null}).table.setCell(1, 'x', 2)).toMatchObject({code: 'NO_SCHEMA'});
    expect(setup([{}]).table.validate(1)).toMatchObject({code: 'NO_SCHEMA'});
  });

  it('rejects a removed or replaced list even when the IDs are unchanged', () => {
    const {resolve, list, table} = setup([{price: 1}]);
    resolve.mockReturnValue(undefined);
    expect(table.cell(1, 'price')).toMatchObject({code: 'NO_LIST'});
    resolve.mockReturnValue({list: {value: [{price: 5}]}});
    expect(table.setCell(1, 'price', 3)).toMatchObject({code: 'NO_LIST'});
    expect(list.value).toEqual([{price: 1}]);
  });

  it('calls host functions on snapshots, sorts stably and reports failed rows', async () => {
    const data = [{p: 2, i: 0}, {p: 1, i: 1}, {p: 2, i: 2}];
    const {table} = setup(data, {}, async (fn, args) => {
      const [a, b] = args as {p: number}[];
      if (fn === 'error' && a!.p === 1) return {ok: false, code: 'CANCELLED'};
      if (fn === 'sum') return {ok: true, value: Number(args[0]) + b!.p};
      if (fn === 'compare') return {ok: true, value: a!.p - b!.p};
      if (fn === 'map') return {ok: true, value: a!.p};
      const match = a!.p === 1;
      a!.p = -1;
      return {ok: true, value: match};
    });
    expect(unwrap(await table.filterRows('one'))).toEqual([data[1]]);
    expect(unwrap(await table.findRow('one'))).toBe(2);
    expect(unwrap(await table.mapRows('map'))).toEqual([2, 1, 2]);
    expect(unwrap(await table.reduceRows('sum', 0))).toBe(5);
    expect(unwrap(await table.sortRows('compare'))).toEqual([data[1], data[0], data[2]]);
    expect(await table.mapRows('error')).toEqual({ok: false, code: 'CANCELLED', row: 2});
    expect(await table.filterRows('map')).toEqual({ok: false, code: 'INVALID_RETURN', row: 1});
    expect(data.map(item => item.p)).toEqual([2, 1, 2]);
  });
});

it('discards a suspended comparison if the source now resolves a different list', async () => {
  const rows = [{p: 3}, {p: 2}, {p: 1}];
  const replacement = {value: [{p: 0}]};
  const call = vi.fn(async () => ({ok: true as const, value: 1}));
  const {table, resolve, list} = setup(rows, {}, call);
  const pending = table.sortRows('compare');
  resolve.mockReturnValue({list: replacement});
  expect(await pending).toEqual({ok: false, code: 'CANCELLED', row: 1});
  expect(call).toHaveBeenCalledTimes(1);
  expect(list.value).toEqual([{p: 3}, {p: 2}, {p: 1}]);
  expect(replacement.value).toEqual([{p: 0}]);
});

it.each(['native', 'json-text'] as const)('checks safe integer boundaries after %s restoration', storage => {
  const max = Number.MAX_SAFE_INTEGER;
  const rows = [{'01': max - 1, '1': 0}, {'01': 1, '1': max}];
  const saved = JSON.stringify(rows.map(row => model[storage === 'native' ? 'native' : 'jsonText'].encode(row)));
  const {table, list} = setup(JSON.parse(saved), {storage});
  expect(unwrap(table.sum('01'))).toBe(max);
  expect(unwrap(table.cell(1, '1'))).toBe(0);
  expect(table.setCell(1, '01', max + 1)).toEqual({ok: false, code: 'PRECISION', row: 1});
  expect(JSON.stringify(list.value)).toBe(saved);
  unwrap(table.setCell(1, '01', max));
  expect(table.sum('01')).toEqual({ok: false, code: 'PRECISION', row: 2});
});
