import {EventEmitter} from 'node:events';
import {expect, it, vi} from 'vitest';
import {followCopies} from '../src/list-copies.js';

const menu = 'kubohiroyatable_menu_lists';
const choice = (listId: string, scope = 'sprite') => JSON.stringify({listId, scope});

function sprite(name: string, lists: Record<string, string>, values: string[]) {
  return {
    isOriginal: true, isStage: false, sprite: {name},
    variables: Object.fromEntries(Object.entries(lists).map(([id, list]) => [id, {name: list, type: 'list'}])),
    blocks: {
      _blocks: Object.fromEntries(values.map((value, i) => ['b' + i, {opcode: menu, fields: {lists: {value}}}])),
      resetCache: vi.fn()
    }
  };
}
const values = (target: ReturnType<typeof sprite>) => Object.values(target.blocks._blocks).map(block => block.fields.lists.value);
function editor(...sprites: ReturnType<typeof sprite>[]) {
  const stage = {...sprite('Stage', {shared: 'goods'}, []), isStage: true};
  return Object.assign(new EventEmitter(), {runtime: {targets: [stage, ...sprites]}});
}

it('points the blocks of a duplicated sprite to its own lists', () => {
  const all = [choice('x'), choice('y'), choice('shared', 'stage'), 'other'];
  const cat = sprite('Cat', {x: 'goods', y: 'sold'}, all);
  const vm = editor(cat, sprite('Dog', {z: 'goods'}, [choice('z')]));
  const stop = followCopies(vm, menu);
  const copy = sprite('Cat2', {x2: 'goods', y2: 'sold'}, all);
  vm.runtime.targets.push(copy);
  vm.emit('targetsUpdate');
  expect(values(copy)).toEqual([choice('x2'), choice('y2'), choice('shared', 'stage'), 'other']);
  expect(copy.blocks.resetCache).toHaveBeenCalledTimes(1);
  expect(values(cat)).toEqual(all);
  expect(cat.blocks.resetCache).not.toHaveBeenCalled();

  // A copy of the copy.
  const third = sprite('Cat3', {x3: 'goods', y3: 'sold'}, values(copy));
  vm.runtime.targets.push(third);
  vm.emit('targetsUpdate');
  expect(values(third).slice(0, 2)).toEqual([choice('x3'), choice('y3')]);

  stop();
  expect(vm.listenerCount('targetsUpdate')).toBe(0);
});

it('leaves imported sprites, lost lists and opened projects alone', () => {
  const vm = editor(sprite('Cat', {x: 'goods'}, [choice('x')]));
  followCopies(vm, menu);
  const imported = sprite('Cat2', {x: 'goods'}, [choice('x')]);
  const lost = sprite('Mouse', {m: 'goods'}, [choice('x')]);
  vm.runtime.targets.push(imported, lost);
  vm.emit('targetsUpdate');
  expect(values(imported)).toEqual([choice('x')]);
  expect(values(lost)).toEqual([choice('x')]);

  const old = sprite('Cat2', {n: 'goods'}, [choice('x')]);
  vm.runtime.targets = editor(sprite('Cat', {x: 'goods'}, [choice('x')]), old).runtime.targets;
  vm.emit('targetsUpdate');
  expect(values(old)).toEqual([choice('x')]);
});
