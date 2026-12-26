import { File } from './file.js';
import { FileError } from './util.js';

// Writable stream that copies File objects into a directory
// Note: Paths are relative to each file's root, or to the root option if set
export function dest (dir, { root, fs, serialize, File: Fn=File }={}) {
    return new WritableStream({
        async write (file) {
            let path = file.relative(root ?? file.root);
            // Note: Source and dest adapters can use different separators
            if (file.fs.sep !== '/') {
                path = path.split(file.fs.sep).join('/');
            }
            if (path === '..' || path.startsWith('../')) {
                throw new FileError('File is outside of root: %s', file.path);
            }
            await file.copyTo(new Fn({ path, cwd: dir, encoding: file.encoding, fs }), { serialize: serialize ?? file.serialize });
        }
    });
}

export default dest;
