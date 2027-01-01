import {listen} from '@kubohiroya/turbowarp-runtime-adapter/extension';

type Variable = {type: string; name: string};
type Field = {value: unknown};
type Target = {
  isStage?: boolean;
  isOriginal?: boolean;
  variables: Record<string, Variable>;
  sprite?: {name?: string};
  blocks?: {
    _blocks?: Record<string, {opcode?: string; fields?: {lists?: Field}} | undefined>;
    resetCache?(): void;
  };
};
export type ListEditor = {
  runtime: {targets: readonly Target[]};
  on?(event: string, listener: () => void): void;
  off?(event: string, listener: () => void): void;
  removeListener?(event: string, listener: () => void): void;
};

/**
 * Keeps the choices of a duplicated sprite on its own lists. The VM gives these lists new IDs, but corrects only the
 * blocks of Scratch. Returns a function that stops it.
 */
export function followCopies(vm: ListEditor, menuOpcode: string): () => void {
  const known = new WeakSet<object>();

  const fields = (target: Target) => Object.values(target.blocks?._blocks ?? {}).flatMap(block =>
    block?.opcode === menuOpcode && block.fields?.lists ? [block.fields.lists] : []);
  const listOf = (target: Target, id: string) =>
    Object.hasOwn(target.variables, id) && target.variables[id]?.type === 'list' ? target.variables[id] : undefined;
  const base = (target: Target) => (target.sprite?.name ?? '').replace(/\d+$/, '');
  const signature = (target: Target) => JSON.stringify([base(target),
    Object.values(target.variables).map(({name, type}) => [name, type]).sort(),
    fields(target).map(({value}) => String(value)).sort()]);

  function useOwn(copy: Target, others: readonly Target[]) {
    const choices = fields(copy).flatMap(field => {
      const listId = spriteList(field.value);
      // A sprite from a file keeps its list IDs.
      return listId === undefined || listOf(copy, listId) ? [] : [{field, listId}];
    });
    if (!choices.length) return;
    const same = signature(copy);
    const sources = others.filter(target => signature(target) === same);
    const own = new Map(Object.entries(copy.variables).flatMap(([id, {type, name}]) => type === 'list' ? [[name, id]] : []));
    let changed = false;
    for (const {field, listId} of choices) {
      const source = sources.find(target => listOf(target, listId));
      const id = source && own.get(listOf(source, listId)!.name);
      if (!id) continue;
      field.value = JSON.stringify({listId: id, scope: 'sprite'});
      changed = true;
    }
    if (changed) copy.blocks?.resetCache?.();
  }

  // This also runs while sprites move, so blocks are read only after sprites were added.
  function follow() {
    const {targets} = vm.runtime;
    const stage = targets.find(target => target.isStage);
    const sprites = targets.filter(target => !target.isStage && target.isOriginal !== false && target.sprite);
    const added = sprites.filter(target => !known.has(target.sprite!));
    // Without a known stage this is another project, and none of its sprites is a copy.
    if (stage && known.has(stage) && added.length) {
      const before = sprites.filter(target => known.has(target.sprite!));
      for (const target of added) useOwn(target, before);
    }
    if (stage) known.add(stage);
    for (const target of added) known.add(target.sprite!);
  }

  follow();
  // The VM has no event for a duplicated sprite. It tells the editor about its targets before it shows their blocks.
  return vm.on ? listen(vm, {targetsUpdate: follow}) : () => undefined;
}

function spriteList(value: unknown): string | undefined {
  try {
    const ref = typeof value === 'string' ? JSON.parse(value) : undefined;
    return ref?.scope === 'sprite' && typeof ref.listId === 'string' ? ref.listId : undefined;
  } catch { /* Not a saved choice. */ }
}
