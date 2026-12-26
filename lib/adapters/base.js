import { posix } from 'lo/polyfill/path';
import { NotImplementedError } from '../util.js';

// Base file system adapter
// Extend and implement the methods the backend supports
// Note: Path helpers use posix rules by default
// Note: An adapter can also define list(dir), an async iterable of
// { path, type, size, mtime } for everything below dir, path relative to dir
export class FSAdapter {

    // Path separator
    sep = posix.sep;

    // Default base for relative paths
    cwd () {
        return '/';
    }

    // Resolve paths to an absolute path
    // Note: Relative paths resolve from the adapter cwd, not the process cwd
    resolve (...paths) {
        return posix.resolve(this.cwd(), ...paths);
    }

    // Relative path between two paths
    relative (from, to) {
        return posix.relative(this.resolve(from), this.resolve(to));
    }

    // Parse a path to { dir, base, name, ext }
    parse (path) {
        return posix.parse(path);
    }

    // Return { type, size, mtime, mode } or undefined if path doesn't exist
    // Note: Follow is false to stat a link and not its target
    async stat (path, follow) {
        throw new NotImplementedError('stat');
    }

    statSync (path, follow) {
        throw new NotImplementedError('statSync');
    }

    // Return [{ name, type }] for a directory
    // Note: Entries can include size and mtime if the backend has them
    async readdir (dir) {
        throw new NotImplementedError('readdir');
    }

    readdirSync (dir) {
        throw new NotImplementedError('readdirSync');
    }

    // Resolve links in a path, used to detect cycles when following links
    async realpath (path) {
        return path;
    }

    realpathSync (path) {
        return path;
    }

    async read (path, opts) {
        throw new NotImplementedError('read');
    }

    readSync (path, opts) {
        throw new NotImplementedError('readSync');
    }

    async write (path, data, opts) {
        throw new NotImplementedError('write');
    }

    writeSync (path, data, opts) {
        throw new NotImplementedError('writeSync');
    }

    async append (path, data, opts) {
        throw new NotImplementedError('append');
    }

    appendSync (path, data, opts) {
        throw new NotImplementedError('appendSync');
    }

    // Create a directory and its parents, no error if it exists
    // Note: Default does nothing, for backends without directories
    async mkdir (path) {

    }

    mkdirSync (path) {

    }

    // Remove a file or empty directory, no error if missing
    // Note: Recursive is required to remove a directory with contents
    async remove (path, opts) {
        throw new NotImplementedError('remove');
    }

    removeSync (path, opts) {
        throw new NotImplementedError('removeSync');
    }

    // Read a byte range, end is exclusive
    async slice (path, start, end) {
        throw new NotImplementedError('slice');
    }

    sliceSync (path, start, end) {
        throw new NotImplementedError('sliceSync');
    }

    // Web ReadableStream of bytes
    readable (path, opts) {
        throw new NotImplementedError('readable');
    }

    // Web WritableStream
    writable (path, opts) {
        throw new NotImplementedError('writable');
    }

    async import (path, ext) {
        throw new NotImplementedError('import');
    }

}

export default FSAdapter;
