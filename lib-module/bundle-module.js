import { moduleMetadata } from '@kubohiroya/turbowarp-runtime-adapter/extension';
import { extensionConfig } from './config.js';
import { TableExtension } from './extension.js';
export { TableExtension };
export const bundleModuleMetadata = moduleMetadata(extensionConfig);
/** The host owns the provider and registers the extension explicitly. */
export function createExtension(scratch, api, lists) {
    return new TableExtension(scratch, api, lists);
}
export { createTableHost } from './table.js';
export { createScratchLists } from './scratch-lists.js';
