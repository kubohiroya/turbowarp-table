# TurboWarp Table

<img src="assets/block-icon.svg" alt="" width="48" height="48">

English | [日本語](README.ja.md)

Query, update and summarize rows and columns in Scratch lists. This is the development scaffold for [#430](https://github.com/kubohiroya/turbowarp-plus-packages/issues/430). The feature runtime is still planned.

## Current behavior

The **Table API connected?** block checks only whether the host supplied a provider. Loading `dist/turbowarp-table.js` on its own registers one block and returns false when queried. It starts no background work or network connections. The development ID `kubohiroyatable` and opcode `hasProvider` are provisional.

## Build and test

Use Node.js 26 and pnpm 11.28.8. The build produces the standalone extension, its manifest, and the typed ESM entry in `lib-module/`.

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm check
```

## Host integration

After building, use the local package or its `/bundle-module` export. Importing it does not register blocks. The host supplies and owns the [draft Table interface](src/api.ts) implementation.

```ts
import {createExtension, type Table, type ScratchApi} from '@kubohiroya/turbowarp-table';

export function register(scratch: ScratchApi, api: Table) {
  scratch.extensions.register(createExtension(scratch, api));
}
```

## Tracking

[#442](https://github.com/kubohiroya/turbowarp-plus-packages/issues/442) · [#430](https://github.com/kubohiroya/turbowarp-plus-packages/issues/430) · [#454](https://github.com/kubohiroya/turbowarp-plus-packages/issues/454) · [#455](https://github.com/kubohiroya/turbowarp-plus-packages/issues/455) · [#447](https://github.com/kubohiroya/turbowarp-plus-packages/issues/447)

Build tooling adapted from [turbowarp-extension-template 0.13.5](https://github.com/kubohiroya/turbowarp-extension-template/tree/57bc0de6de4babb5211cc14da9110bed00e1c2a5). [MPL-2.0](LICENSE).
