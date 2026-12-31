import { extensionConfig } from './config.js';
import { TableExtension } from './extension.js';
export { TableExtension };
export const bundleModuleMetadata = Object.freeze({
    formatVersion: 1,
    id: extensionConfig.id,
    unsandboxed: extensionConfig.unsandboxed ? 'required' : 'not-needed'
});
/** The host owns the provider and registers the extension explicitly. */
export function createExtension(scratch, api, lists) {
    return new TableExtension(scratch, api, lists);
}
export { createTableHost } from './table.js';
export { createScratchLists } from './scratch-lists.js';
