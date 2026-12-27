export const FILETYPE: {
    readonly UNKNOWN: 0,
    readonly FILE: 1,
    readonly DIR: 2,
    readonly LINK: 4,
    readonly FIFO: 8,
    readonly SOCKET: 16,
    readonly BLOCK: 32,
    readonly CHAR: 64
};

// Typed arrays, node buffers, and data views
export type View = ArrayBufferView;

// Note: File wraps array buffers in a Uint8Array, adapters only get views
export type Bytes = View | ArrayBuffer | SharedArrayBuffer;

// Converts file contents to a string or bytes when copying
export type Serialize = (contents: any, file: File, dest: File) => string | Bytes | Promise<string | Bytes>;

export interface Stat {
    type: number,
    size: number,
    mtime: Date,
    mode?: number
}

export interface Entry {
    name: string,
    type: number,
    size?: number,
    mtime?: Date
}

export interface ListEntry {
    path: string,
    type: number,
    size?: number,
    mtime?: Date
}

export interface ParsedPath {
    dir: string,
    base: string,
    name: string,
    ext: string
}

export interface ReadOptions {
    encoding?: string | null,
    [key: string]: any
}

export interface WriteOptions {
    encoding?: string | null,
    [key: string]: any
}

export interface RemoveOptions {
    recursive?: boolean
}

export class FSAdapter {
    sep: string;
    cwd (): string;
    resolve (...paths: string[]): string;
    relative (from: string, to: string): string;
    parse (path: string): ParsedPath;
    stat (path: string, follow?: boolean): Promise<Stat | undefined>;
    statSync (path: string, follow?: boolean): Stat | undefined;
    readdir (dir: string): Promise<Entry[]>;
    readdirSync (dir: string): Entry[];
    // Note: Optional, used in place of readdir when defined
    list? (dir: string): AsyncIterable<ListEntry>;
    realpath (path: string): Promise<string>;
    realpathSync (path: string): string;
    read (path: string, opts?: ReadOptions): Promise<string | Uint8Array>;
    readSync (path: string, opts?: ReadOptions): string | Uint8Array;
    write (path: string, data: string | View, opts?: WriteOptions): Promise<void>;
    writeSync (path: string, data: string | View, opts?: WriteOptions): void;
    append (path: string, data: string | View, opts?: WriteOptions): Promise<void>;
    appendSync (path: string, data: string | View, opts?: WriteOptions): void;
    mkdir (path: string): Promise<void>;
    mkdirSync (path: string): void;
    remove (path: string, opts?: RemoveOptions): Promise<void>;
    removeSync (path: string, opts?: RemoveOptions): void;
    slice (path: string, start: number, end: number): Promise<Uint8Array>;
    sliceSync (path: string, start: number, end: number): Uint8Array;
    readable (path: string, opts?: object): ReadableStream<Uint8Array>;
    writable (path: string, opts?: object): WritableStream<string | View>;
    import (path: string, ext?: string): Promise<any>;
}

export class NodeAdapter extends FSAdapter {}

export interface FileOptions {
    path: string,
    cwd?: string,
    root?: string,
    type?: number,
    stat?: Stat,
    contents?: any,
    resolved?: boolean,
    encoding?: string | null,
    serialize?: Serialize,
    fs?: FSAdapter
}

export interface CopyOptions {
    serialize?: Serialize
}

export class File {
    constructor (opts: FileOptions);
    path: string;
    cwd: string;
    root: string;
    dir: string;
    base: string;
    name: string;
    ext: string;
    type: number | undefined;
    contents: any;
    encoding: string | null;
    serialize: Serialize;
    fs: FSAdapter;
    relative (from?: string): string;
    stat (refresh?: boolean): Promise<Stat | undefined>;
    statSync (refresh?: boolean): Stat | undefined;
    read (opts?: ReadOptions): Promise<string | Uint8Array>;
    readSync (opts?: ReadOptions): string | Uint8Array;
    readText (opts?: ReadOptions): Promise<string>;
    readTextSync (opts?: ReadOptions): string;
    readBytes (opts?: ReadOptions): Promise<Uint8Array>;
    readBytesSync (opts?: ReadOptions): Uint8Array;
    write (data: string | Bytes, opts?: WriteOptions): Promise<void>;
    writeSync (data: string | Bytes, opts?: WriteOptions): void;
    append (data: string | Bytes, opts?: WriteOptions): Promise<void>;
    appendSync (data: string | Bytes, opts?: WriteOptions): void;
    mkdir (): Promise<void>;
    mkdirSync (): void;
    remove (opts?: RemoveOptions): Promise<void>;
    removeSync (opts?: RemoveOptions): void;
    // Note: Returns undefined for links to directories and broken links
    copyTo (dest: File | string, opts?: CopyOptions): Promise<File | undefined>;
    moveTo (dest: File | string, opts?: CopyOptions): Promise<File | undefined>;
    readable (opts?: object): ReadableStream<Uint8Array>;
    // Note: Chunks go to the adapter as is, so no array buffers
    writable (opts?: object): WritableStream<string | View>;
    import (): Promise<any>;
    isModule (): boolean;
    isBytes (): boolean;
    isStream (): boolean;
    isNull (): boolean;
    isNil (): boolean;
    isString (): boolean;
    isFile (): boolean;
    isDirectory (): boolean;
    isSymbolicLink (): boolean;
    isBlockDevice (): boolean;
    isCharacterDevice (): boolean;
    isFIFO (): boolean;
    isSocket (): boolean;
    isEmpty (): Promise<boolean>;
    isEmptySync (): boolean;
    bom (): Promise<string | undefined>;
    bomSync (): string | undefined;
    static bom (bytes: ArrayLike<number>): string | undefined;
    static readonly FileError: typeof FileError;
    static readonly TYPE: typeof FILETYPE;
}

export type Paths = string | string[];

// Note: F is the class of the returned files, set with the File option
export interface WalkOptions<F extends File = File> {
    src?: Paths,
    ignore?: Paths,
    defaultIgnore?: boolean,
    include?: (path: string) => boolean,
    exclude?: (path: string) => boolean,
    cwd?: string,
    dot?: boolean,
    nocase?: boolean,
    follow?: boolean,
    dirs?: boolean,
    encoding?: string | null,
    serialize?: Serialize,
    fs?: FSAdapter,
    File?: new (opts: FileOptions) => F,
    onError?: (err: Error, path: string) => void
}

export class Walker<F extends File = File> {
    constructor (paths?: Paths | null, opts?: WalkOptions<F>);
    constructor (opts: WalkOptions<F>);
    iterate (): AsyncGenerator<F, void, undefined>;
    iterateSync (): Generator<F, void, undefined>;
    static File: typeof File;
}

export class Walk<F extends File = File> extends Walker<F> implements AsyncIterable<F> {
    [Symbol.asyncIterator] (): AsyncGenerator<F, void, undefined>;
    values (): AsyncGenerator<F, void, undefined>;
    keys (): AsyncGenerator<string, void, undefined>;
    entries (): AsyncGenerator<[string, F], void, undefined>;
    each (fn: (file: F) => any): Promise<this>;
    map<T> (fn: (file: F) => T | Promise<T>): Promise<T[]>;
    tap (fn: (file: F) => any): Promise<F[]>;
    toArray (): Promise<F[]>;
    toMap (): Promise<Map<string, F>>;
    stream (): ReadableStream<F>;
}

export class WalkSync<F extends File = File> extends Walker<F> implements Iterable<F> {
    [Symbol.iterator] (): Generator<F, void, undefined>;
    values (): Generator<F, void, undefined>;
    keys (): Generator<string, void, undefined>;
    entries (): Generator<[string, F], void, undefined>;
    each (fn: (file: F) => any): this;
    map<T> (fn: (file: F) => T): T[];
    tap (fn: (file: F) => any): F[];
    toArray (): F[];
    toMap (): Map<string, F>;
    stream (): ReadableStream<F>;
}

export function walk<F extends File = File> (paths?: Paths | null, opts?: WalkOptions<F>): Walk<F>;
export function walk<F extends File = File> (opts: WalkOptions<F>): Walk<F>;

export function walkSync<F extends File = File> (paths?: Paths | null, opts?: WalkOptions<F>): WalkSync<F>;
export function walkSync<F extends File = File> (opts: WalkOptions<F>): WalkSync<F>;

export interface DestOptions {
    root?: string,
    serialize?: Serialize,
    fs?: FSAdapter,
    File?: new (opts: FileOptions) => File
}

export function dest (dir: string, opts?: DestOptions): WritableStream<File>;

export interface GlobOptions {
    src?: Paths,
    dot?: boolean,
    nocase?: boolean,
    ignore?: Paths
}

// Parsed pattern, one per brace expanded pattern
export interface GlobPattern {
    pattern: string,
    abs: boolean,
    base: string,
    glob: boolean,
    segs: (string | RegExp | symbol)[],
    last: number
}

export class Glob {
    constructor (patterns?: Paths | null, opts?: GlobOptions);
    constructor (opts: GlobOptions);
    opts: GlobOptions;
    include: GlobPattern[];
    exclude: GlobPattern[];
    readonly bases: string[];
    add (pattern: string, exclude?: boolean): void;
    match (path: string): boolean;
    partial (dir: string): boolean;
    ignored (path: string): boolean;
    static escape (str: string): string;
    static readonly GlobError: typeof GlobError;
    static readonly MODE: {
        readonly EXACT: 0,
        readonly PARTIAL: 1,
        readonly PREFIX: 2
    };
}

// Note: Message supports format specifiers, like %s
declare class BaseError extends Error {
    constructor (msg?: string | Error, ...args: any[]);
    code: string;
    static code: string;
}

export class WalkError extends BaseError {}

export class FileError extends BaseError {}

export class GlobError extends BaseError {}

export class NotFoundError extends BaseError {
    constructor (path: string);
    path: string;
}

export class NotImplementedError extends BaseError {
    constructor (name: string);
    method: string;
}

export { walk as default };
