# TurboWarp Table

<img src="assets/block-icon.svg" alt="" width="48" height="48">

English | [日本語](README.ja.md)

Query, update and summarize rows and columns in Scratch lists.

## Current behavior

The host supplies a live Scratch list and [Variable Table's pure model](https://github.com/kubohiroya/turbowarp-plus-editor-variable-table/blob/0f219cbb3b9d59b94966637d3d400f5eee4a3b2f/src/model.ts). The extension implements table operations without loading React. The development ID `kubohiroyatable` and block opcodes are provisional.

When authorized to run unsandboxed, the standalone bundle uses the included model with live lists in the current VM. For example, a sprite list containing `{"price":10}` and `{"price":20}` sums to 30 in the price column. Table looks up Named Values declarations on the original sprite each time it opens a list. The standalone bundle refuses registration without unsandboxed permission. Operations report `UNAVAILABLE` without a VM. Add Named Values for list declarations and Named Functions for row functions as needed.

Use **sum of price in table**, then **set table row 2 column price to 150 as number**. In the example below, the sum changes from 220 to 250. Other blocks list columns, test existence, read a value, type or JSON, find the first exact match, check schemas, and report the last error code and row for this thread.

- Row and matrix column numbers start at 1. Object columns use exact string keys. Missing cells and JSON null are distinct. Empty sums are zero. Missing cells and null do not contribute to a sum. Numeric strings cause an error.
- Reads return copies. Writes validate the replacement row against any declared schema before replacing one list item and invalidating the monitor. Set `storage` to `native` or `json-text` for declared lists. Omit it to preserve each row's original format. Use `schema: null` for unresolved declarations to prevent writes.
- Operation results are discriminated by `ok`. Failures carry a code and, when known, a one-based row. A successful block clears the thread's previous error. Error queries preserve it.

## Build and test

Use Node.js 26 and pnpm 12.31.0. The build produces the standalone extension, its manifest, and the typed ESM entry in `lib-module/`.

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm check
```

To prepare local ZIP and npm archives, run `pnpm run release:archive` and `npm pack --ignore-scripts`. The `pnpm check` command verifies standalone permissions, explicit ESM registration and distribution parity. The release workflow expects a tag matching `v` followed by the package version.

## Host integration

Build locally and supply the model from Variable Table 0.7.1. The library accepts a [structural model and host interface](src/api.ts). Importing it does not register any blocks.

```ts
import * as model from '@kubohiroya/turbowarp-plus-editor-variable-table/model';
import {createExtension, createTableHost, type Json, type ScratchApi} from '@kubohiroya/turbowarp-table';

export function register(scratch: ScratchApi) {
  const list: {value: Json[]} = {value: ['{"price":100}', {price: 120}]};
  const host = createTableHost(model, {
    resolve: ref => ref.ownerId === 'stage' && ref.listId === 'goods' ? {list} : undefined
  });
  const opened = host.openTable({ownerId: 'stage', listId: 'goods'});
  if (!opened.ok) throw Error(opened.code);
  const table = opened.value;
  console.log(table.sum('price')); // {ok: true, value: 220}
  table.setCell(2, 'price', 150);
  console.log(table.sum('price')); // {ok: true, value: 250}
  scratch.extensions.register(createExtension(scratch, table));
}
```

For a list menu use `createExtension(scratch, undefined, lists)` with a `BlockLists` adapter. Its `choices()` supplies stable IDs and display text. Its `open(ref, callerTargetId)` must verify access on each call, resolve shared lists on the stage, and read local data from the executing clone with declarations from the original sprite. Return the same live list object while it exists. Stop resolving it on deletion or project change. Never fall back to a name match at run time.

`createScratchLists` stores a list ID and scope in the menu, for example `{"listId":"goods","scope":"sprite"}`. Use `stage` for shared lists and `sprite` for lists local to the executing instance. Target IDs can change on reload. `sprite` is always the list of the executing instance's original, so a sprite that is imported twice uses its own list in each copy although both lists have the same ID. A missing list reports `NO_LIST`. When a sprite is duplicated in the editor, the standalone bundle points the copied blocks to the list with the same name in the copy. Choose the list again in sprites that were duplicated with 0.0.3 or earlier. Older `ownerId` references require a live matching ID. Deleting or replacing the list on the original invalidates existing handles and discards pending row function results even when a clone still has its copy.

Row operations snapshot JSON function references and their captures at the start. Named Functions resolves references with IDs after a rename and legacy references by name and sprite.

`TableSource.call` can invoke a Named Functions reference on a snapshot for filter, map, reduce, find, and stable sort. The five function blocks use these operations. Hosts may implement `TableSource.isCurrent(ref, list)` to check identity without loading declarations on every comparison. By default Table checks `resolve(ref)?.list === list`. If the list disappears or is replaced while waiting for the function, the operation returns `CANCELLED` with the original row number. Sorting reports the left row of the interrupted comparison and returns no partial order. The loop `forEachRow` snapshots one-based row numbers and values before the first branch, including nested loops. Inside the loop, use `currentRow` and `currentCell`.

To wire a VM use `const lists = createScratchLists(model, runtime, namedValuesExtension)` and register `createExtension(scratch, undefined, lists)`. The adapter reads `getListDeclaration` and `getListStorage` on the original. It calls functions in the executing target through `callResult` of the `function-calls/v1` port, which needs Named Functions 0.30.0 or later. Without it, calls report `UNAVAILABLE`. Otherwise the code is the one that Named Functions reports, such as `NOT_FOUND`, `OUT_OF_SCOPE` or `EXECUTION_FAILED`. Reset cancels pending calls, and Named Functions stops their scripts. Stop or reload invalidates existing handles. Call `lists.dispose()` at teardown. The sum was verified after SB3 reloads and in offline HTML with a local Plus Editor build. To roll back, disconnect the provider and restore the previous pinned package without rewriting lists or declarations.

## Tracking

[#442](https://github.com/kubohiroya/turbowarp-plus-packages/issues/442) · [#430](https://github.com/kubohiroya/turbowarp-plus-packages/issues/430) · [#454](https://github.com/kubohiroya/turbowarp-plus-packages/issues/454) · [#455](https://github.com/kubohiroya/turbowarp-plus-packages/issues/455) · [#447](https://github.com/kubohiroya/turbowarp-plus-packages/issues/447)

Build tooling adapted from [turbowarp-extension-template 0.13.5](https://github.com/kubohiroya/turbowarp-extension-template/tree/57bc0de6de4babb5211cc14da9110bed00e1c2a5). [MPL-2.0](LICENSE).
