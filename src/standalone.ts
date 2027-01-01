import * as model from '@kubohiroya/turbowarp-plus-editor-variable-table/model';
import {createExtension} from './bundle-module.js';
import {extensionConfig} from './config.js';
import {followCopies, type ListEditor} from './list-copies.js';
import {createScratchLists, type ListDeclarations, type ListRuntime} from './scratch-lists.js';
import type {ScratchApi} from './runtime-api.js';

type Runtime = ListRuntime & {ext_kubohiroyanamedvalues?: ListDeclarations};

export function standalone(scratch: ScratchApi & {vm?: ListEditor & {runtime: Runtime}}) {
  const vm = scratch.extensions.unsandboxed && scratch.vm;
  if (!vm) return createExtension(scratch);
  const {runtime} = vm;

  // The provider may be loaded after Table or replaced on the next project.
  const lists = createScratchLists(model, runtime, {
    getListStorage: (owner, id) => runtime.ext_kubohiroyanamedvalues?.getListStorage?.(owner, id),
    getListDeclaration: (owner, id) => runtime.ext_kubohiroyanamedvalues?.getListDeclaration?.(owner, id)
  });
  const stop = followCopies(vm, extensionConfig.id + '_menu_lists');
  return Object.assign(createExtension(scratch, undefined, lists), {dispose() {
    stop();
    lists.dispose();
  }});
}
