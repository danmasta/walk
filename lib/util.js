import { BaseError, getType, NotFoundError, TYPES } from 'lo';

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

// Return true for streams that can be read from
// Note: Web readable and transform streams, and node readable streams where they exist
// Note: Node duplex and transform streams are readable, writable streams are not
// Note: Local until lo has a stream check for web streams in every entrypoint
export function isReadable (obj) {
    let type = getType(obj);
    if (type === TYPES.ReadableStream || type === TYPES.TransformStream) {
        return true;
    }
    return !!TYPES.Readable && obj instanceof TYPES.Readable.ctor;
}

export {
    NotFoundError
};
