import { BaseError, NotFoundError } from 'lo';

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

export {
    NotFoundError
};
