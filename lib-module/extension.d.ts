import type { ScratchApi, TurboWarpExtension } from './runtime-api.js';
import type { Table } from './api.js';
export declare class TableExtension implements TurboWarpExtension {
    private readonly scratch;
    readonly api?: Table | undefined;
    constructor(scratch: ScratchApi, api?: Table | undefined);
    getInfo(): {
        id: string;
        name: string;
        docsURI: string;
        blockIconURI: string;
        blocks: {
            opcode: string;
            blockType: string;
            text: string;
            arguments: {};
        }[];
    };
    hasProvider(): boolean;
}
