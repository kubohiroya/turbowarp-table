import { TableExtension } from './extension.js';
import type { Table, BlockLists } from './api.js';
import type { ExtensionModuleMetadata, ScratchApi } from './runtime-api.js';
export type * from './api.js';
export type * from './runtime-api.js';
export { TableExtension };
export declare const bundleModuleMetadata: ExtensionModuleMetadata;
/** The host owns the provider and registers the extension explicitly. */
export declare function createExtension(scratch: ScratchApi, api?: Table, lists?: BlockLists): TableExtension;
export { createTableHost } from './table.js';
export { createScratchLists, type ListRuntime, type ListDeclarations } from './scratch-lists.js';
