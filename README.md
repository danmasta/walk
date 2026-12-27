# Walk
Simple directory and file walking utility

#### Features:
* Easy to use
* Async and sync interfaces
* Supports `for await`, `for of`, generators, web streams, and promises
* Built in glob matching with negation and ignore patterns
* Normalized [`File`](#file) objects with helpers for reading, writing, and copying
* Copy files and directories with web streams
* File system adapters for multiple runtimes and backends
* Lazy stat, lightweight directory reads
* Depth first order
* Optional symlink following with cycle detection
* 0 external dependencies

## About
Utility library for walking directories and reading files. It can walk plain file paths or glob patterns, and returns normalized [`File`](#file) objects with helper methods for common tasks. All file system access works through an fs [adapter](#adapters), so the same interface can be used for multiple runtimes and/or storage backends.

## Usage
Add `walk` as a dependency and install via npm
```sh
npm install walk@danmasta/walk --save
```
Install a specific [version](https://github.com/danmasta/walk/tags)
```sh
npm install walk@danmasta/walk#semver:^v0.0.0 --save
```
*See documentation regarding git dependencies [here](https://danmasta.github.io/lo/installation)*

Import functions
```js
import { walk, walkSync } from 'walk';
```

## Documentation
### Walk
`walk` returns an async iterable, and `walkSync` returns a sync iterable. Paths can be directories, files, or globs. Plain directories include everything below them, and plain files are always returned if they exist. Nothing is read until iteration starts, and a walk instance can be iterated more than once

#### Signature
```js
walk(paths?, opts?);
```

#### Options
Name | Type | Description
-----|----- | -----------
`src` | *`string\|string[]`* | Paths to walk, supports globs. Used when `paths` is not set. Default is `cwd`
`ignore` | *`string\|string[]`* | Paths to ignore, supports globs. Extends the default ignore list. Ignored directories are not read. Default is `undefined`
`defaultIgnore` | *`boolean`* | Ignore `**/.git` and `**/node_modules` in addition to `ignore` patterns. Set to `false` to disable. Default is `true`
`include` | *`function`* | Custom matcher function used to include files. Replaces glob matching for files. Receives the path relative to `cwd`. Default is `undefined`
`exclude` | *`function`* | Custom matcher function used to exclude files and directories. Replaces `ignore` and the default ignore list. Receives the path relative to `cwd`. Default is `undefined`
`cwd` | *`string`* | Base path to resolve relative paths from. Default is `process.cwd`
`dot` | *`boolean`* | Whether or not wildcards match dot files. Default is `true`
`nocase` | *`boolean`* | Enable case insensitive matching. Default is `false`
`follow` | *`boolean`* | Follow symbolic links. Links that point back to a parent directory are skipped. When disabled links are returned as files and not read. Default is `false`
`dirs` | *`boolean`* | Return directories in addition to files. Default is `false`
`encoding` | *`string\|null`* | Default encoding for reading and writing [`File`](#file) contents. Default is `utf8`
`serialize` | *`function`* | Default function for [`File`](#file) objects to convert `contents` when [copying](#copying). Default is `JSON.stringify`
`fs` | *`FSAdapter`* | [Adapter](#adapters) to use for file system access. Default is a `NodeAdapter` instance
`File` | *`class`* | Class to use for creating file objects. Default is [`File`](#file)
`onError` | *`function`* | Called with `err, path` when a path can't be read. When set, the walk skips that path and continues. When not set, errors are thrown. Default is `undefined`

#### Methods
Methods on `walk` are async and return promises. The same methods on `walkSync` are sync

Name | Description
-----|------------
`each(fn)` | Run a function for each file. Returns the walk instance
`map(fn)` | Run a function for each file. Returns an `array` of return values
`tap(fn)` | Run a function for each file. Returns an `array` of files
`toArray()` | Returns an `array` of files
`toMap()` | Returns a `Map` of file path to file
`keys()` | Returns an iterator of file paths
`values()` | Returns an iterator of files
`entries()` | Returns an iterator of `[path, file]` pairs
`stream()` | Returns a web [`ReadableStream`](https://developer.mozilla.org/en-US/docs/Web/API/ReadableStream) of files. For `walkSync`, file system reads still block
`iterate()` | Returns an [`AsyncGenerator`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/AsyncGenerator) of files
`iterateSync()` | Returns a [`Generator`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Generator) of files

### Patterns
Glob matching is built in. Patterns use forward slashes on all platforms

Pattern | Description
--------|------------
`*` | Match any characters in a single path segment
`**` | Match zero or more path segments
`?` | Match a single character
`[abc]` | Match one character from a set or range, like `[a-z]`
`[!abc]` | Match one character not in a set, `[^abc]` also works
`{a,b}` | Match any of the alternatives, can be nested
`{1..5}` | Match a number or letter range
`\` | Escape the next character
`!pattern` | Exclude matches when used in a list of patterns

#### Notes
* A leading `!` only works in a list, like `['src/**', '!src/vendor']`. It works the same as the `ignore` option
* Excluding a directory excludes everything below it
* Wildcards match dot files by default, set `dot` to `false` to disable
* Extglobs like `!(a|b)` and posix classes like `[[:alpha:]]` are not supported and will throw a `GlobError`
* To walk a path that has glob characters in its name, escape it first with [`Glob.escape(path)`](#glob)

#### Support
Glob syntax varies between tools. This library supports the basic and common tiers, plus brace ranges

Tier | Syntax | Supported | Similar to
-----|--------|-----------|-----------
Basic | `*`, `?`, `[abc]` | Yes | bash defaults, Go `filepath.Match`, Python `fnmatch`
Common | Basic + `**`, `{a,b}` | Yes | bash with `globstar`, Rust `globset`, VS Code
Full | Common + extglobs, posix classes | No | bash with `extglob`, `minimatch`, `picomatch`

### File
Each file returned from a walk is a `File` object. You can also create them directly
```js
import { File } from 'walk';

const file = new File({ path: 'src/index.js' });
```

#### Properties
Name | Type | Description
-----|----- | -----------
`path` | *`string`* | Absolute path
`cwd` | *`string`* | Base path used to resolve relative paths
`root` | *`string`* | Absolute path of the walk path that found the file. For a glob this is the part before the first wildcard
`dir` | *`string`* | Parent directory
`base` | *`string`* | File name with extension
`name` | *`string`* | File name without extension
`ext` | *`string`* | File extension
`type` | *`number`* | File [type](#types). Set from the directory listing, so no stat is needed
`contents` | *`any`* | Not set by walk, available for your own use. Default is `undefined`
`encoding` | *`string\|null`* | Default encoding for reading and writing. Default is `utf8`
`serialize` | *`function`* | Default function used to convert `contents` when [copying](#copying). Default is `JSON.stringify`
`fs` | *`FSAdapter`* | [Adapter](#adapters) used for file system access

#### Methods
Name | Description
-----|------------
`relative(from?)` | Returns the relative path from `from`. Default is `cwd`
`stat(refresh?)` | Returns a promise with `{ type, size, mtime, mode }`. The result is cached, pass `true` to read again
`read(opts?)` | Read contents. Returns a `string` or bytes based on encoding
`readText(opts?)` | Read contents as a `string`. Throws if no encoding is set
`readBytes(opts?)` | Read contents as bytes
`write(data, opts?)` | Write data, a `string` or bytes
`append(data, opts?)` | Append data, a `string` or bytes
`mkdir()` | Create the parent directory and its parents, or the path itself if the file is a directory. No error if it exists
`remove(opts?)` | Remove a file or empty directory. Pass `{ recursive: true }` to remove a directory and its contents. No error if it doesn't exist
`copyTo(dest, opts?)` | Copy to `dest`, a `File` or path. Creates parent directories. Returns a promise with the dest `File`. See [copying](#copying)
`moveTo(dest, opts?)` | Copy to `dest`, then remove the file. Returns a promise with the dest `File`
`readable(opts?)` | Returns a web [`ReadableStream`](https://developer.mozilla.org/en-US/docs/Web/API/ReadableStream) of bytes
`writable(opts?)` | Returns a web [`WritableStream`](https://developer.mozilla.org/en-US/docs/Web/API/WritableStream)
`import()` | Read contents using `import`. Supports `json` files
`isEmpty()` | Returns a promise with `true` if size is zero
`bom()` | Returns a promise with the encoding name from the file's [byte order mark](https://en.wikipedia.org/wiki/Byte_order_mark), like `utf8` or `utf16le`. Returns `undefined` if there is no mark
`File.bom(bytes)` | Static version of `bom` for bytes you already have. Returns the encoding name or `undefined`
`isFile()` | Returns `true` if type is a regular file
`isDirectory()` | Returns `true` if type is a directory
`isSymbolicLink()` | Returns `true` if type is a symbolic link
`isFIFO()` | Returns `true` if type is a FIFO pipe
`isSocket()` | Returns `true` if type is a socket
`isBlockDevice()` | Returns `true` if type is a block device
`isCharacterDevice()` | Returns `true` if type is a character device
`isString()` | Returns `true` if `contents` is a `string`
`isBytes()` | Returns `true` if `contents` is bytes: a typed array, node buffer, `DataView`, `ArrayBuffer`, or `SharedArrayBuffer`
`isStream()` | Returns `true` if `contents` is a `stream` that can be read from, including transform, compression, and text encoding streams
`isModule()` | Returns `true` if `contents` is a module
`isNull()` | Returns `true` if `contents` is `null`
`isNil()` | Returns `true` if `contents` is `null` or `undefined`

Sync versions: `statSync`, `readSync`, `readTextSync`, `readBytesSync`, `writeSync`, `appendSync`, `mkdirSync`, `removeSync`, `isEmptySync`, `bomSync`

#### Copying
`copyTo` writes `contents` if it is set, otherwise it copies the file's bytes by stream. This also works between files that use different fs adapters

Contents | Written as
---------|-----------
`null` or `undefined` | The source file's bytes
`string` | The string, using the file's encoding
`Buffer`, typed array, `DataView`, `ArrayBuffer`, `SharedArrayBuffer` | The bytes
`ReadableStream`, node readable stream, `Blob` | Piped to dest
`TransformStream`, compression and text encoding streams | The readable side is piped to dest
Async iterable, like a generator | Piped to dest
Anything else | Passed to the `serialize` function, then written. Default is `JSON.stringify`

The `serialize` function receives `contents, file, dest` and returns a `string` or bytes. If it returns anything else a `FileError` is thrown. It can be set as an option on `walk`, `dest`, or `File`, or passed to `copyTo` directly
```js
await file.copyTo('build/data.json', {
    serialize: obj => JSON.stringify(obj, null, 4)
});
```

##### Notes
* Directories are created at dest without their contents
* Links to files copy the file they point to
* Links to directories and broken links are skipped, and `copyTo` returns `undefined`

### Dest
`dest` returns a web [`WritableStream`](https://developer.mozilla.org/en-US/docs/Web/API/WritableStream) that copies `File` objects into a directory using `copyTo`. Each file keeps its path relative to the walk path that found it

#### Signature
```js
dest(dir, opts?);
```

#### Options
Name | Type | Description
-----|----- | -----------
`root` | *`string`* | Path to make file paths relative to. Files outside of `root` throw a `FileError`. Default is each file's `root`
`serialize` | *`function`* | Function used to convert `contents` that are not a string, bytes, or stream. See [copying](#copying). Default is each file's `serialize`
`fs` | *`FSAdapter`* | [Adapter](#adapters) to write with. Default is a `NodeAdapter` instance
`File` | *`class`* | Class to use for creating dest file objects. Default is [`File`](#file)

### Types
File types are bit flags, so they can be combined and tested as a mask
```js
import { FILETYPE } from 'walk';

if (file.type & (FILETYPE.FILE | FILETYPE.LINK)) {
    ...
}
```

Name | Value
-----|------
`UNKNOWN` | `0`
`FILE` | `1`
`DIR` | `2`
`LINK` | `4`
`FIFO` | `8`
`SOCKET` | `16`
`BLOCK` | `32`
`CHAR` | `64`

### Adapters
All file system access goes through an adapter. `NodeAdapter` is the default and uses `node:fs`. To support another runtime or backend, extend `FSAdapter` and implement the methods it supports. Methods that are not implemented throw a `NotImplementedError`

```js
import { FILETYPE, FSAdapter, walk } from 'walk';

class MyAdapter extends FSAdapter {
    async stat (path) {
        ...
    }
    async readdir (dir) {
        ...
    }
    async read (path, opts) {
        ...
    }
}

const files = await walk('logs/**/*.json', { fs: new MyAdapter() }).toArray();
```

#### Methods
Name | Used by | Description
-----|---------|------------
`cwd()` | Walk, File | Default base for relative paths. Default is `/`
`resolve(...paths)` | Walk, File | Resolve paths to an absolute path. Default uses posix rules
`relative(from, to)` | File | Relative path between two paths. Default uses posix rules
`parse(path)` | File | Returns `{ dir, base, name, ext }`. Default uses posix rules
`sep` | Walk | Path separator. Default is `/`
`stat(path, follow)` | Walk, File | Returns `{ type, size, mtime, mode }`, or `undefined` if the path doesn't exist
`readdir(dir)` | Walk | Returns an `array` of `{ name, type }`. Entries can include `size` and `mtime` if the backend has them
`list(dir)` | Walk | Optional. Async iterable of `{ path, type, size, mtime }` for everything below `dir`, with `path` relative to `dir`. Used in place of `readdir` when defined, which suits backends that list by prefix
`realpath(path)` | Walk | Resolve links in a path. Used for cycle detection when `follow` is enabled. Default returns `path`
`read(path, opts)` | File | Read contents
`write(path, data, opts)` | File | Write data
`append(path, data, opts)` | File | Append data
`mkdir(path)` | File | Create a directory and its parents, no error if it exists. Default does nothing, for backends without directories
`remove(path, opts)` | File | Remove a file or empty directory, no error if missing. Removes a directory and its contents if `opts.recursive` is `true`
`slice(path, start, end)` | File | Read a byte range, `end` is exclusive
`readable(path, opts)` | File | Returns a web `ReadableStream`
`writable(path, opts)` | File | Returns a web `WritableStream`
`import(path, ext)` | File | Import a path as a module

Sync versions are optional and only needed for `walkSync` and the sync `File` methods: `statSync`, `readdirSync`, `realpathSync`, `readSync`, `writeSync`, `appendSync`, `mkdirSync`, `removeSync`, `sliceSync`

### Glob
The `Glob` class used for matching is exported and can be used on its own
```js
import { Glob } from 'walk';

const glob = new Glob(['src/**/*.js', '!src/vendor'], { dot: true });

glob.match('src/lib/util.js'); // true
glob.match('src/vendor/a.js'); // false
glob.partial('src/lib'); // true
glob.ignored('src/vendor'); // true
glob.bases; // ['src']
```

Use `Glob.escape` to walk a path that has glob characters in its name
```js
import { Glob, walk } from 'walk';

walk(Glob.escape('notes [old]'));
```

The Glob class is inherited from [lo](https://github.com/danmasta/lo). For options, methods, and matching details see the [Glob docs](https://danmasta.github.io/lo/modules/glob)

## Examples
Walk the current working directory asynchronously
```js
for await (const file of walk()) {
    console.log(file.path);
}
```
Walk a directory and get an array of files
```js
const files = await walk('src').toArray();
```
Walk synchronously
```js
for (const file of walkSync('src')) {
    console.log(file.path);
}
```
Walk synchronously and get an array of files
```js
const files = walkSync('src').toArray();
```
Walk using glob patterns
```js
const files = await walk('src/**/*.{js,ts}').toArray();
```
Walk multiple paths and exclude some using negation
```js
const files = await walk(['assets/js/**', '!assets/js/templates.js', 'lib/rpc.js']).toArray();
```
Exclude paths using the `ignore` option
```js
const files = await walk('src', { ignore: ['**/*.test.js', 'src/vendor'] }).toArray();
```
Read the contents of all `pug` files in the `views` directory
```js
const templates = await walk('views/**/*.pug').map(file => {
    return file.read();
});
```
Import all `js` files in the `routes` directory
```js
await walk('routes/**/*.js').each(async file => {
    app.use(await file.import());
});
```
Get paths relative to the walked directory
```js
for await (const file of walk('src')) {
    console.log(file.relative(file.root));
}
```
Get a `Map` of path to file
```js
const files = await walk('src').toMap();
const sync = new Map(walkSync('src').entries());
```
Walk as a web stream
```js
const stream = walk('src').stream();
```
Walk as a node stream
```js
import { Readable } from 'node:stream';

const stream = Readable.from(walk('src'));
```
Follow symbolic links and include directories
```js
const files = await walk('data', { follow: true, dirs: true }).toArray();
```
Skip paths that can't be read
```js
const files = await walk('/var/log', {
    onError: (err, path) => {
        console.error('Failed to read:', path);
    }
}).toArray();
```
Copy a file
```js
const file = new File({ path: 'data/input.csv' });

await file.copyTo('data/output.csv');
```
Copy a directory
```js
import { dest, walk } from 'walk';

await walk('src').stream().pipeTo(dest('build'));
```
Change file contents while copying
```js
await walk('views/**/*.pug')
    .stream()
    .pipeThrough(new TransformStream({
        async transform (file, ctrl) {
            file.contents = render(await file.read());
            ctrl.enqueue(file);
        }
    }))
    .pipeTo(dest('build'));
```
Copy between adapters
```js
await walk('saves/**').stream().pipeTo(dest('backups', { fs: new MyAdapter() }));
```
Stop iteration early with `lo`
```js
import { BREAK, map } from 'lo';

const res = await map(walk('src'), async file => {
    if (file.ext === '.json') {
        return BREAK;
    }
    return file.base;
});
```

## Testing
Tests are currently run using mocha and chai. To execute tests run `make test`. To generate unit test coverage reports run `make coverage`

## Contact
If you have any questions feel free to get in touch
