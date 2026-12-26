import { assert, expect, should } from 'chai';
import { cpSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { File, walk, Walk, walkSync, WalkSync } from '../index.js';

// Temp fixture tree used by walk tests
const dir = mkdtempSync(join(tmpdir(), 'walk-'));
const files = [
    'a.js',
    'b.txt',
    '.env',
    'sub/c.js',
    'sub/d.json',
    'sub/deep/e.js',
    'sub/.hidden/f.js',
    'node_modules/pkg/index.js',
    '.git/config'
];

for (let file of files) {
    mkdirSync(join(dir, file, '..'), { recursive: true });
    writeFileSync(join(dir, file), file.endsWith('.json') ? '{"a":1}' : 'export default 1;\n');
}
mkdirSync(join(dir, 'empty'));
cpSync('tests/bom.txt', join(dir, 'bom.txt'));
symlinkSync('sub', join(dir, 'link'));
symlinkSync('..', join(dir, 'sub/deep/loop'));
symlinkSync('missing', join(dir, 'broken'));

// Sorted relative paths with forward slashes
function rel (files, from=dir) {
    return files.map(file => file.relative(from).split('\\').join('/')).sort();
}

before(() => {
    Object.assign(global, { assert, expect, should: should(), File, walk, Walk, walkSync, WalkSync, dir, rel });
});

after(() => {
    rmSync(dir, { recursive: true, force: true });
});
