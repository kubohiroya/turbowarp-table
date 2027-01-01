import {moduleMetadata} from '@kubohiroya/turbowarp-runtime-adapter/extension';
import {extensionConfig} from './config.js';
import {TableExtension} from './extension.js';
import type {Table, BlockLists} from './api.js';
import type {ExtensionModuleMetadata, ScratchApi} from './runtime-api.js';

export type * from './api.js';
export type * from './runtime-api.js';
export {TableExtension};

export const bundleModuleMetadata: ExtensionModuleMetadata = moduleMetadata(extensionConfig);

/** The host owns the provider and registers the extension explicitly. */
export function createExtension(scratch: ScratchApi, api?: Table, lists?: BlockLists): TableExtension {
  return new TableExtension(scratch, api, lists);
}
export {createTableHost} from './table.js';
export {createScratchLists, type ListRuntime, type ListDeclarations} from './scratch-lists.js';
