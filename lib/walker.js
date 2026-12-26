import { defaults, Glob, isFunction, isObject } from 'lo';
import adapter from './adapters/node.js';
import { IGNORE, FILETYPE } from './constants.js';
import { File } from './file.js';
import { NotFoundError } from './util.js';

const defs = {
    src: undefined,
    ignore: undefined,
    defaultIgnore: true,
    include: undefined,
    exclude: undefined,
    cwd: undefined,
    dot: true,
    nocase: false,
    follow: false,
    dirs: false,
    encoding: 'utf8',
    serialize: undefined,
    fs: undefined,
    File: undefined,
    onError: undefined
};

// Join a walk path and entry name
function join (dir, name) {
    if (!dir) {
        return name;
    }
    return dir.endsWith('/') ? dir + name : dir + '/' + name;
}

// Parent of a walk path
function parent (path) {
    let i = path.lastIndexOf('/');
    return i > 0 ? path.slice(0, i) : path.slice(0, i + 1);
}

// Return true if path is below dir
function inside (path, dir) {
    if (path === dir) {
        return false;
    }
    if (!dir) {
        return path[0] !== '/' && path !== '..' && !path.startsWith('../');
    }
    return path.startsWith(dir.endsWith('/') ? dir : dir + '/');
}

// Reverse items in place from index to the end
// Note: Lets pop return items in the order they were pushed
function reverse (arr, from=0) {
    let tmp;
    for (let i = from, j = arr.length - 1; i < j; i++, j--) {
        tmp = arr[i];
        arr[i] = arr[j];
        arr[j] = tmp;
    }
}

// Base walk class, extended by Walk and WalkSync
// Note: Walk paths are relative to cwd and use forward slashes
export class Walker {

    constructor (paths, opts) {
        if (isObject(paths)) {
            [paths, opts] = [opts, paths];
        }
        this.opts = opts = defaults(opts, defs);
        this.fs = opts.fs ?? adapter;
        this.File = opts.File ?? this.constructor.File;
        this.cwd = opts.cwd ?? this.fs.cwd();
        // Note: Custom exclude fn replaces ignore and the default ignore list
        let ignore = [];
        if (!opts.exclude) {
            ignore = [].concat(opts.defaultIgnore ? IGNORE : [], opts.ignore ?? []);
        }
        this.glob = new Glob(paths ?? opts.src, { dot: opts.dot, nocase: opts.nocase, ignore });
        if (!this.glob.include.length) {
            this.glob.add('');
        }
        this.explicit = new Set();
        this.expanded = new Set();
        // Note: Plain paths win over glob bases for the same path
        let roots = new Map();
        for (let { base, glob } of this.glob.include) {
            if (!roots.has(base) || !glob) {
                roots.set(base, { path: base, glob });
            }
        }
        this.roots = [...roots.values()];
        // Note: A root nested in another root is reached by walking the outer one
        for (let root of this.roots) {
            root.nested = this.roots.some(other => inside(root.path, other.path));
        }
    }

    // Native absolute path for a walk path
    abs (path) {
        return this.fs.resolve(this.cwd, path);
    }

    // Join a native dir path and entry name
    // Note: Dir is already absolute, so this avoids a resolve per entry
    child (dir, name) {
        let { sep } = this.fs;
        return dir.endsWith(sep) ? dir + name : dir + sep + name;
    }

    error (err, path) {
        if (isFunction(this.opts.onError)) {
            this.opts.onError(err, path);
        } else {
            throw err;
        }
    }

    isExcluded (path) {
        return this.glob.ignored(path) || (!!this.opts.exclude && this.opts.exclude(path));
    }

    // Return true if path should be emitted
    isMatch (path) {
        let { include, exclude } = this.opts;
        if (include) {
            return !this.isExcluded(path) && include(path);
        }
        return this.glob.match(path) && !(exclude && exclude(path));
    }

    // Return true if dir should be read
    isWalked (path) {
        let { include, exclude } = this.opts;
        if (include) {
            return !this.isExcluded(path);
        }
        return this.glob.partial(path) && !(exclude && exclude(path));
    }

    // Create a File from native absolute paths
    file (path, type, root, stat) {
        return new this.File({
            path,
            type,
            root,
            stat,
            resolved: true,
            cwd: this.cwd,
            encoding: this.opts.encoding,
            serialize: this.opts.serialize,
            fs: this.fs
        });
    }

    // Handle a root path, stack it if a dir, return a File if an explicit file
    // Note: Explicit files are always emitted, plain dirs match everything below
    root (root, stat, real, stack) {
        let { path, glob, nested } = root;
        if (!stat) {
            if (glob) {
                return;
            }
            throw new NotFoundError(this.abs(path));
        }
        if (stat.type === FILETYPE.DIR) {
            if (!glob && !this.expanded.has(path)) {
                this.expanded.add(path);
                this.glob.add(join(Glob.escape(path), '**'));
            }
            if (!nested) {
                let abs = this.abs(path);
                stack.push({ path, abs, root: abs, real });
            }
        } else if (!glob) {
            this.explicit.add(path);
            return this.file(this.abs(path), stat.type, this.abs(parent(path)), stat);
        }
    }

    // Handle a dir entry, stack it if a dir, return a File if it matches
    // Note: Stack items hold the walk path for matching and the native path for fs calls
    // Note: Entry has a real path when it is a followed link
    entry (dir, ent, stack) {
        let path = join(dir.path, ent.name);
        if (ent.type === FILETYPE.DIR) {
            if (this.isWalked(path) && !this.isCycle(dir, ent.real)) {
                let real = ent.real ?? (dir.real && this.child(dir.real, ent.name));
                stack.push({ path, abs: this.child(dir.abs, ent.name), root: dir.root, real, parent: dir });
            }
            if (!this.opts.dirs) {
                return;
            }
        }
        if (!this.explicit.has(path) && this.isMatch(path)) {
            return this.file(this.child(dir.abs, ent.name), ent.type, dir.root, ent.size === undefined ? undefined : ent);
        }
    }

    // Handle an entry from a recursive listing, path is relative to dir
    listed (dir, ent) {
        let path = join(dir.path, ent.path);
        if (ent.type === FILETYPE.DIR && !this.opts.dirs) {
            return;
        }
        if (!this.explicit.has(path) && this.isMatch(path)) {
            return this.file(this.fs.resolve(dir.abs, ent.path), ent.type, dir.root, ent.size === undefined ? undefined : ent);
        }
    }

    // Return true if a followed link points back to one of its parents
    isCycle (dir, real) {
        if (real) {
            for (let item = dir; item; item = item.parent) {
                if (item.real === real) {
                    return true;
                }
            }
        }
        return false;
    }


    // Walk files asynchronously, depth first
    // Note: Emits the entries of a dir, then walks its sub dirs in listed order
    // Note: Uses the adapter's recursive list fn if it has one
    async * iterate () {
        let { fs } = this, { follow } = this.opts;
        let stack = [], file, dir;
        for (let root of this.roots) {
            let path = this.abs(root.path);
            file = undefined;
            try {
                let stat = await fs.stat(path, true);
                let real = follow && stat?.type === FILETYPE.DIR ? await fs.realpath(path) : undefined;
                file = this.root(root, stat, real, stack);
            } catch (err) {
                this.error(err, path);
            }
            if (file) {
                yield file;
            }
        }
        reverse(stack);
        while ((dir = stack.pop())) {
            let path = dir.abs, from = stack.length, entries;
            if (isFunction(fs.list)) {
                try {
                    for await (let ent of fs.list(path)) {
                        if ((file = this.listed(dir, ent))) {
                            yield file;
                        }
                    }
                } catch (err) {
                    this.error(err, path);
                }
                continue;
            }
            try {
                entries = await fs.readdir(path);
            } catch (err) {
                this.error(err, path);
                continue;
            }
            for (let ent of entries) {
                file = undefined;
                try {
                    if (follow && ent.type === FILETYPE.LINK) {
                        let link = fs.resolve(path, ent.name);
                        let stat = await fs.stat(link, true);
                        if (stat) {
                            let real = stat.type === FILETYPE.DIR ? await fs.realpath(link) : undefined;
                            ent = { name: ent.name, type: stat.type, real };
                        }
                    }
                    file = this.entry(dir, ent, stack);
                } catch (err) {
                    this.error(err, fs.resolve(path, ent.name));
                }
                if (file) {
                    yield file;
                }
            }
            reverse(stack, from);
        }
    }

    // Walk files synchronously
    * iterateSync () {
        let { fs } = this, { follow } = this.opts;
        let stack = [], file, dir;
        for (let root of this.roots) {
            let path = this.abs(root.path);
            file = undefined;
            try {
                let stat = fs.statSync(path, true);
                let real = follow && stat?.type === FILETYPE.DIR ? fs.realpathSync(path) : undefined;
                file = this.root(root, stat, real, stack);
            } catch (err) {
                this.error(err, path);
            }
            if (file) {
                yield file;
            }
        }
        reverse(stack);
        while ((dir = stack.pop())) {
            let path = dir.abs, from = stack.length, entries;
            try {
                entries = fs.readdirSync(path);
            } catch (err) {
                this.error(err, path);
                continue;
            }
            for (let ent of entries) {
                file = undefined;
                try {
                    if (follow && ent.type === FILETYPE.LINK) {
                        let link = fs.resolve(path, ent.name);
                        let stat = fs.statSync(link, true);
                        if (stat) {
                            let real = stat.type === FILETYPE.DIR ? fs.realpathSync(link) : undefined;
                            ent = { name: ent.name, type: stat.type, real };
                        }
                    }
                    file = this.entry(dir, ent, stack);
                } catch (err) {
                    this.error(err, fs.resolve(path, ent.name));
                }
                if (file) {
                    yield file;
                }
            }
            reverse(stack, from);
        }
    }

    static File = File;

    static factory () {
        let Fn = this;
        return function factory (...args) {
            return new Fn(...args);
        };
    }

}

export default Walker;
