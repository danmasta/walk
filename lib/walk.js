import { Walker } from './walker.js';

// Async walk, iterate with for await
export class Walk extends Walker {

    [Symbol.asyncIterator] () {
        return this.iterate();
    }

    async * values () {
        yield * this.iterate();
    }

    // File paths
    async * keys () {
        for await (let file of this) {
            yield file.path;
        }
    }

    // Pairs of [path, file]
    async * entries () {
        for await (let file of this) {
            yield [file.path, file];
        }
    }

    // Run fn for each file, returns the Walk instance
    async each (fn) {
        for await (let file of this) {
            await fn(file);
        }
        return this;
    }

    // Run fn for each file, returns an array of return values
    async map (fn) {
        let res = [];
        for await (let file of this) {
            res.push(await fn(file));
        }
        return res;
    }

    // Run fn for each file, returns an array of files
    async tap (fn) {
        let res = [];
        for await (let file of this) {
            await fn(file);
            res.push(file);
        }
        return res;
    }

    async toArray () {
        let res = [];
        for await (let file of this) {
            res.push(file);
        }
        return res;
    }

    // Map of path to file
    async toMap () {
        let res = new Map();
        for await (let file of this) {
            res.set(file.path, file);
        }
        return res;
    }

    // Web ReadableStream of File objects
    stream () {
        return ReadableStream.from(this);
    }

}

// Sync walk, iterate with for of
export class WalkSync extends Walker {

    [Symbol.iterator] () {
        return this.iterateSync();
    }

    * values () {
        yield * this.iterateSync();
    }

    * keys () {
        for (let file of this) {
            yield file.path;
        }
    }

    * entries () {
        for (let file of this) {
            yield [file.path, file];
        }
    }

    each (fn) {
        for (let file of this) {
            fn(file);
        }
        return this;
    }

    map (fn) {
        let res = [];
        for (let file of this) {
            res.push(fn(file));
        }
        return res;
    }

    tap (fn) {
        let res = [];
        for (let file of this) {
            fn(file);
            res.push(file);
        }
        return res;
    }

    toArray () {
        return [...this];
    }

    toMap () {
        return new Map(this.entries());
    }

    // Web ReadableStream of File objects
    // Note: Reads still block, each pull runs the sync walk
    stream () {
        return ReadableStream.from(this);
    }

}

export const walk = Walk.factory();
export const walkSync = WalkSync.factory();

export default walk;
