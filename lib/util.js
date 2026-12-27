import { BaseError, isBytes, isReadableStream, isView, NotFoundError } from 'lo';

export class WalkError extends BaseError {
    static code = 'ERR_WALK';
}

export class FileError extends BaseError {
    static code = 'ERR_FILE';
}

export class NotImplementedError extends BaseError {
    constructor (name) {
        super('Adapter method not implemented: %s', name);
        this.method = name;
    }
    static code = 'ERR_NOT_IMPLEMENTED';
}

// Get a web ReadableStream from a readable
// Note: Node streams have no pipeTo
// Note: Local until lo has toReadable
export function toReadable (src) {
    return isReadableStream(src) ? src : ReadableStream.from(src);
}

// Get data an adapter can write
// Note: Adapters take strings and views, array buffers are wrapped
export function toData (data) {
    return isBytes(data) && !isView(data) ? new Uint8Array(data) : data;
}

export {
    NotFoundError
};
