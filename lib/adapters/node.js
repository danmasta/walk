import fs from 'node:fs';
import { parse, relative, resolve, sep } from 'node:path';
import { cwd } from 'node:process';
import { Readable, Writable } from 'node:stream';
import { pathToFileURL } from 'node:url';
import { FILETYPE } from '../constants.js';
import { FSAdapter } from './base.js';

const { promises, constants } = fs;

// Get type from a Stats mode
function modeType (mode) {
    switch (mode & constants.S_IFMT) {
        case constants.S_IFREG:
            return FILETYPE.FILE;
        case constants.S_IFDIR:
            return FILETYPE.DIR;
        case constants.S_IFLNK:
            return FILETYPE.LINK;
        case constants.S_IFIFO:
            return FILETYPE.FIFO;
        case constants.S_IFSOCK:
            return FILETYPE.SOCKET;
        case constants.S_IFBLK:
            return FILETYPE.BLOCK;
        case constants.S_IFCHR:
            return FILETYPE.CHAR;
        default:
            return FILETYPE.UNKNOWN;
    }
}

// Get type from a Dirent
// Note: Dirent has no public numeric type, only the check methods
function direntType (ent) {
    if (ent.isFile()) {
        return FILETYPE.FILE;
    }
    if (ent.isDirectory()) {
        return FILETYPE.DIR;
    }
    if (ent.isSymbolicLink()) {
        return FILETYPE.LINK;
    }
    if (ent.isFIFO()) {
        return FILETYPE.FIFO;
    }
    if (ent.isSocket()) {
        return FILETYPE.SOCKET;
    }
    if (ent.isBlockDevice()) {
        return FILETYPE.BLOCK;
    }
    if (ent.isCharacterDevice()) {
        return FILETYPE.CHAR;
    }
    return FILETYPE.UNKNOWN;
}

function toStat (stat) {
    if (stat) {
        return { type: modeType(stat.mode), size: stat.size, mtime: stat.mtime, mode: stat.mode };
    }
}

function toEntry (ent) {
    return { name: ent.name, type: direntType(ent) };
}

// Return undefined for not found errors, otherwise throw
function notFound (err) {
    if (err.code !== 'ENOENT' && err.code !== 'ENOTDIR') {
        throw err;
    }
}

// Adapter for the local file system using node:fs
export class NodeAdapter extends FSAdapter {

    sep = sep;

    cwd () {
        return cwd();
    }

    resolve (...paths) {
        return resolve(...paths);
    }

    relative (from, to) {
        return relative(from, to);
    }

    parse (path) {
        return parse(path);
    }

    async stat (path, follow=true) {
        return toStat(await (follow ? promises.stat(path) : promises.lstat(path)).catch(notFound));
    }

    statSync (path, follow=true) {
        let opts = { throwIfNoEntry: false };
        try {
            return toStat(follow ? fs.statSync(path, opts) : fs.lstatSync(path, opts));
        } catch (err) {
            notFound(err);
        }
    }

    async readdir (dir) {
        return (await promises.readdir(dir, { withFileTypes: true })).map(toEntry);
    }

    readdirSync (dir) {
        return fs.readdirSync(dir, { withFileTypes: true }).map(toEntry);
    }

    async realpath (path) {
        return promises.realpath(path);
    }

    realpathSync (path) {
        return fs.realpathSync(path);
    }

    async read (path, opts) {
        return promises.readFile(path, opts);
    }

    readSync (path, opts) {
        return fs.readFileSync(path, opts);
    }

    async write (path, data, opts) {
        return promises.writeFile(path, data, opts);
    }

    writeSync (path, data, opts) {
        return fs.writeFileSync(path, data, opts);
    }

    async append (path, data, opts) {
        return promises.appendFile(path, data, opts);
    }

    appendSync (path, data, opts) {
        return fs.appendFileSync(path, data, opts);
    }

    async mkdir (path) {
        await promises.mkdir(path, { recursive: true });
    }

    mkdirSync (path) {
        fs.mkdirSync(path, { recursive: true });
    }

    // Note: Rm rejects directories unless recursive, so empty ones use rmdir
    async remove (path, { recursive=false }={}) {
        try {
            await promises.rm(path, { recursive, force: true });
        } catch (err) {
            if (err.code !== 'ERR_FS_EISDIR') {
                throw err;
            }
            await promises.rmdir(path);
        }
    }

    removeSync (path, { recursive=false }={}) {
        try {
            fs.rmSync(path, { recursive, force: true });
        } catch (err) {
            if (err.code !== 'ERR_FS_EISDIR') {
                throw err;
            }
            fs.rmdirSync(path);
        }
    }

    async slice (path, start, end) {
        let buff = new Uint8Array(end - start);
        let fd = await promises.open(path, 'r');
        try {
            let { bytesRead } = await fd.read(buff, 0, buff.length, start);
            return buff.subarray(0, bytesRead);
        } finally {
            await fd.close();
        }
    }

    sliceSync (path, start, end) {
        let buff = new Uint8Array(end - start);
        let fd = fs.openSync(path, 'r');
        try {
            return buff.subarray(0, fs.readSync(fd, buff, 0, buff.length, start));
        } finally {
            fs.closeSync(fd);
        }
    }

    readable (path, opts) {
        return Readable.toWeb(fs.createReadStream(path, opts));
    }

    writable (path, opts) {
        return Writable.toWeb(fs.createWriteStream(path, opts));
    }

    async import (path, ext) {
        let url = pathToFileURL(path).href;
        if (ext === '.json') {
            return import(url, { with: { type: 'json' } });
        }
        return import(url);
    }

}

// Default adapter instance
export const adapter = new NodeAdapter();

export default adapter;
