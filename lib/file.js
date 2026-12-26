import { getType, isAsyncIterable, isModule, isNil, isString, isTypedArray, TYPES } from 'lo';
import adapter from './adapters/node.js';
import { BOM, FILETYPE } from './constants.js';
import { FileError, isReadable } from './util.js';

// File object with path fields and helpers for reading and writing
// Note: All fs access goes through the adapter in file.fs
// Note: Resolved skips path normalization, for callers that pass absolute paths
export class File {

    #stat;

    constructor ({ path, cwd, root, type, stat, contents, resolved, encoding='utf8', serialize=JSON.stringify, fs=adapter }={}) {
        if (!path) {
            throw new FileError('Path is required');
        }
        this.fs = fs;
        this.cwd = cwd ?? fs.cwd();
        this.root = resolved ? root : fs.resolve(this.cwd, root ?? '.');
        this.path = resolved ? path : fs.resolve(this.cwd, path);
        let { dir, base, name, ext } = fs.parse(this.path);
        this.dir = dir;
        this.base = base;
        this.name = name;
        this.ext = ext;
        this.type = type ?? stat?.type;
        this.contents = contents;
        this.encoding = encoding;
        this.serialize = serialize;
        this.#stat = stat;
    }

    // Relative path from a base path, default is cwd
    relative (from=this.cwd) {
        return this.fs.relative(this.fs.resolve(this.cwd, from), this.path);
    }

    // Get stat object: { type, size, mtime, mode }
    // Note: Cached after the first call, pass refresh to read again
    async stat (refresh) {
        if (!this.#stat || refresh) {
            this.#stat = await this.fs.stat(this.path);
        }
        return this.#stat;
    }

    statSync (refresh) {
        if (!this.#stat || refresh) {
            this.#stat = this.fs.statSync(this.path);
        }
        return this.#stat;
    }

    async read (opts) {
        return this.fs.read(this.path, { encoding: this.encoding, ...opts });
    }

    readSync (opts) {
        return this.fs.readSync(this.path, { encoding: this.encoding, ...opts });
    }

    async readText (opts) {
        if (!opts?.encoding && !this.encoding) {
            throw new FileError('Encoding is required to read as text');
        }
        return this.read(opts);
    }

    readTextSync (opts) {
        if (!opts?.encoding && !this.encoding) {
            throw new FileError('Encoding is required to read as text');
        }
        return this.readSync(opts);
    }

    async readBytes (opts) {
        return this.read({ ...opts, encoding: null });
    }

    readBytesSync (opts) {
        return this.readSync({ ...opts, encoding: null });
    }

    async write (data, opts) {
        return this.fs.write(this.path, data, { encoding: this.encoding, ...opts });
    }

    writeSync (data, opts) {
        return this.fs.writeSync(this.path, data, { encoding: this.encoding, ...opts });
    }

    async append (data, opts) {
        return this.fs.append(this.path, data, { encoding: this.encoding, ...opts });
    }

    appendSync (data, opts) {
        return this.fs.appendSync(this.path, data, { encoding: this.encoding, ...opts });
    }

    // Create the parent directory, or the path itself if a directory
    async mkdir () {
        return this.fs.mkdir(this.isDirectory() ? this.path : this.dir);
    }

    mkdirSync () {
        return this.fs.mkdirSync(this.isDirectory() ? this.path : this.dir);
    }

    // Remove file or empty directory, pass recursive to remove contents
    async remove (opts) {
        this.#stat = undefined;
        return this.fs.remove(this.path, opts);
    }

    removeSync (opts) {
        this.#stat = undefined;
        return this.fs.removeSync(this.path, opts);
    }

    // Copy to dest, a File or path string, returns the dest File
    // Note: Writes contents if set, otherwise copies the source bytes by stream
    // Note: Other content types are converted with the serialize fn
    // Note: Directories are created without their contents
    // Note: Links to directories and broken links are skipped, returns undefined
    async copyTo (dest, { serialize=this.serialize }={}) {
        let { contents } = this;
        if (!(dest instanceof File)) {
            dest = new this.constructor({
                path: dest,
                cwd: this.cwd,
                encoding: this.encoding,
                serialize: this.serialize,
                fs: this.fs
            });
        }
        if (this.isDirectory()) {
            await dest.fs.mkdir(dest.path);
            return dest;
        }
        if (this.isSymbolicLink()) {
            let stat = await this.fs.stat(this.path, true);
            if (!stat || stat.type === FILETYPE.DIR) {
                return;
            }
        }
        await dest.fs.mkdir(dest.dir);
        switch (getType(contents)) {
            case TYPES.Undefined:
            case TYPES.Null:
                await this.readable().pipeTo(dest.writable());
                break;
            case TYPES.String:
            case TYPES.Buffer:
            case TYPES.DataView:
                await dest.write(contents);
                break;
            case TYPES.ArrayBuffer:
                await dest.write(new Uint8Array(contents));
                break;
            case TYPES.ReadableStream:
                await contents.pipeTo(dest.writable());
                break;
            // Note: Reads the readable side, the caller writes to the writable side
            case TYPES.TransformStream:
                await contents.readable.pipeTo(dest.writable());
                break;
            case TYPES.Blob:
                await contents.stream().pipeTo(dest.writable());
                break;
            default:
                // Note: Covers typed arrays, node streams, generators, and subclasses
                if (isTypedArray(contents)) {
                    await dest.write(contents);
                } else if (isAsyncIterable(contents)) {
                    await ReadableStream.from(contents).pipeTo(dest.writable());
                } else {
                    contents = await serialize(contents, this, dest);
                    if (!isString(contents) && !ArrayBuffer.isView(contents)) {
                        throw new FileError('Contents could not be serialized: %s', this.path);
                    }
                    await dest.write(contents);
                }
        }
        return dest;
    }

    // Copy to dest then remove, returns the dest File
    // Note: Directories are created at dest and not removed
    async moveTo (dest, opts) {
        let res = await this.copyTo(dest, opts);
        if (res && !this.isDirectory()) {
            await this.remove();
        }
        return res;
    }

    // Web ReadableStream of bytes
    readable (opts) {
        return this.fs.readable(this.path, opts);
    }

    // Web WritableStream
    writable (opts) {
        return this.fs.writable(this.path, opts);
    }

    async import () {
        return this.fs.import(this.path, this.ext);
    }

    isModule () {
        return isModule(this.contents);
    }

    // Note: True for typed arrays, node buffers, and data views
    isBytes () {
        return ArrayBuffer.isView(this.contents);
    }

    // Note: True for streams that can be read from, including transform streams
    isStream () {
        return isReadable(this.contents);
    }

    isNull () {
        return this.contents === null;
    }

    isNil () {
        return isNil(this.contents);
    }

    isString () {
        return isString(this.contents);
    }

    isFile () {
        return this.type === FILETYPE.FILE;
    }

    isDirectory () {
        return this.type === FILETYPE.DIR;
    }

    isSymbolicLink () {
        return this.type === FILETYPE.LINK;
    }

    isBlockDevice () {
        return this.type === FILETYPE.BLOCK;
    }

    isCharacterDevice () {
        return this.type === FILETYPE.CHAR;
    }

    isFIFO () {
        return this.type === FILETYPE.FIFO;
    }

    isSocket () {
        return this.type === FILETYPE.SOCKET;
    }

    async isEmpty () {
        return (await this.stat()).size === 0;
    }

    isEmptySync () {
        return this.statSync().size === 0;
    }

    // Get encoding name from a byte order mark at the start of bytes
    // Returns undefined if there is no mark
    static bom (bytes) {
        for (let [name, mark] of BOM) {
            if (mark.every((byte, i) => byte === bytes[i])) {
                return name;
            }
        }
    }

    // Get encoding name from the file's byte order mark
    async bom () {
        return File.bom(await this.fs.slice(this.path, 0, 4));
    }

    bomSync () {
        return File.bom(this.fs.sliceSync(this.path, 0, 4));
    }

    static get FileError () {
        return FileError;
    }

    static get TYPE () {
        return FILETYPE;
    }

}

export default File;
