import * as model from '@kubohiroya/turbowarp-plus-editor-variable-table/model';
import {createExtension} from './bundle-module.js';
import {createScratchLists, type ListDeclarations, type ListRuntime} from './scratch-lists.js';
import type {ScratchApi} from './runtime-api.js';

type Runtime = ListRuntime & {ext_kubohiroyanamedvalues?: ListDeclarations};

export function standalone(scratch: ScratchApi & {vm?: {runtime: Runtime}}) {
  const runtime = scratch.extensions.unsandboxed && scratch.vm?.runtime;
  if (!runtime) return createExtension(scratch);

  // The provider may be loaded after Table or replaced on the next project.
  const lists = createScratchLists(model, runtime, {
    getListStorage: (owner, id) => runtime.ext_kubohiroyanamedvalues?.getListStorage?.(owner, id),
    getListDeclaration: (owner, id) => runtime.ext_kubohiroyanamedvalues?.getListDeclaration?.(owner, id)
  });
  return Object.assign(createExtension(scratch, undefined, lists), {dispose: lists.dispose});
}
