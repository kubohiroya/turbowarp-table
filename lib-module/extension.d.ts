import type { ScratchApi, TurboWarpExtension } from './runtime-api.js';
import type { BlockLists, Column, Json, Table } from './api.js';
type Args = Record<string, unknown>;
type Util = {
    thread: object;
    target?: {
        id: string;
    };
};
export declare class TableExtension implements TurboWarpExtension {
    private readonly scratch;
    readonly api?: Table | undefined;
    private readonly lists?;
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
            modes: {
                items: {
                    value: string;
                    text: string | undefined;
                }[];
                acceptReporters: boolean;
            };
        };
        blocks: {
            opcode: string;
            blockType: string;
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
                } | {
                    type: string;
                    defaultValue: string;
                } | {
                    type: string;
                    menu: string;
                    defaultValue: string;
                };
            };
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
}
export {};
