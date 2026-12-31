import type { ScratchApi, TurboWarpExtension } from './runtime-api.js';
import type { BlockLists, Column, Json, Table } from './api.js';
type Args = Record<string, unknown>;
type Util = {
    thread: object;
    target?: {
        id: string;
    };
};
type LoopUtil = Util & {
    stackFrame: object;
    startBranch(branch: number, loop: boolean): void;
};
export declare class TableExtension implements TurboWarpExtension {
    private readonly scratch;
    readonly api?: Table | undefined;
    private readonly lists?;
    private readonly loops;
    private readonly errors;
    constructor(scratch: ScratchApi, api?: Table | undefined, lists?: BlockLists | undefined);
    private get japanese();
    getInfo(): {
        id: string;
        name: string;
        docsURI: string;
        blockIconURI: string;
        menus: {
            lists: {
                acceptReporters: boolean;
                items: string;
            };
            ops: {
                acceptReporters: boolean;
                items: {
                    value: string;
                    text: string;
                }[];
            };
            modes: {
                items: {
                    value: string;
                    text: string | undefined;
                }[];
                acceptReporters: boolean;
            };
        };
        blocks: {
            text: string;
            arguments: {
                [k: string]: {
                    type: string;
                    menu: string;
                } | {
                    type: string;
                    defaultValue: number;
                } | {
                    type: string;
                    defaultValue: string;
                };
            };
            branchCount?: number;
            opcode: string;
            blockType: string;
        }[];
    };
    getLists(): {
        text: string;
        value: string;
    }[];
    hasProvider(): boolean;
    lastError(_: Args, util: Util): string;
    errorRow(_: Args, util: Util): number;
    private open;
    private run;
    columns(a: Args, u: Util): false | "" | readonly Column[];
    sum(a: Args, u: Util): number | false | "";
    cell(a: Args, u: Util): Json;
    hasCell(a: Args, u: Util): boolean | "";
    cellType(a: Args, u: Util): string | false;
    cellJson(a: Args, u: Util): string | false;
    setCell(a: Args, u: Util): void;
    findFirst(a: Args, u: Util): number | false | "";
    validRow(a: Args, u: Util): boolean | "";
    invalidCount(a: Args, u: Util): number | false | "";
    private apply;
    filterRows(a: Args, u: Util): Promise<string | number | boolean | {
        [key: string]: Json;
    } | readonly Json[] | null>;
    findRow(a: Args, u: Util): Promise<string | number | boolean | {
        [key: string]: Json;
    } | readonly Json[] | null>;
    mapRows(a: Args, u: Util): Promise<string | number | boolean | {
        [key: string]: Json;
    } | readonly Json[] | null>;
    reduceRows(a: Args, u: Util): Promise<string | number | boolean | {
        [key: string]: Json;
    } | readonly Json[] | null>;
    sortRows(a: Args, u: Util): Promise<string | number | boolean | {
        [key: string]: Json;
    } | readonly Json[] | null>;
    forEachRow(args: Args, util: LoopUtil): void;
    private current;
    currentRow(_: Args, u: Util): number | "";
    currentCell(a: Args, u: Util): Json;
}
export {};
