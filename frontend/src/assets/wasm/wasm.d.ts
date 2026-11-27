/* tslint:disable */
/* eslint-disable */

export class WebSocketClient {
    free(): void;
    [Symbol.dispose](): void;
    disconnect(): Promise<void>;
    protected_send(_payload: string): Promise<void>;
    protected_send_file(payload: string, bytes: Uint8Array | number[]): Promise<void>;
    send(_payload: string): Promise<void>;
    send_file(payload: string, bytes: Uint8Array | number[]): Promise<void>;
    constructor(url: string, on_message: Function, on_close: Function);
}

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly __wbg_websocketclient_free: (a: number, b: number) => void;
    readonly websocketclient_disconnect: (a: number) => any;
    readonly websocketclient_protected_send: (a: number, b: number, c: number) => any;
    readonly websocketclient_protected_send_file: (a: number, b: number, c: number, d: number, e: number) => any;
    readonly websocketclient_send: (a: number, b: number, c: number) => any;
    readonly websocketclient_send_file: (a: number, b: number, c: number, d: number, e: number) => any;
    readonly websocketclient_start: (a: number, b: number, c: any, d: any) => number;
    readonly __wasm_bindgen_func_elem_577: (a: number, b: number, c: number, d: any) => void;
    readonly __wasm_bindgen_func_elem_644: (a: number, b: number, c: any, d: any) => void;
    readonly __wasm_bindgen_func_elem_539: (a: number, b: number, c: any) => void;
    readonly __wasm_bindgen_func_elem_539_10: (a: number, b: number, c: any) => void;
    readonly __wasm_bindgen_func_elem_539_9: (a: number, b: number, c: any) => void;
    readonly __wasm_bindgen_func_elem_543: (a: number, b: number) => void;
    readonly __wbindgen_export: (a: number, b: number) => number;
    readonly __wbindgen_export2: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_export3: (a: number, b: number, c: number) => void;
    readonly __wbindgen_export4: (a: number) => void;
    readonly __wbindgen_export5: () => number;
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __wbindgen_export6: (a: number, b: number) => void;
    readonly __wbindgen_add_to_stack_pointer: (a: number) => number;
    readonly __wbindgen_export7: (a: number) => void;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
