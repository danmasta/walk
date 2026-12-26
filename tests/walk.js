import { FSAdapter, GlobError, NotFoundError, NotImplementedError, FILETYPE } from '../index.js';

const all = ['.env', 'a.js', 'b.txt', 'bom.txt', 'broken', 'link', 'sub/.hidden/f.js', 'sub/c.js', 'sub/d.json', 'sub/deep/e.js', 'sub/deep/loop'];

describe('Walk', () => {

    it('walk cwd by default', async () => {
        expect(rel(await walk({ cwd: dir }).toArray())).to.eql(all);
        expect(rel(await walk('.', { cwd: dir }).toArray())).to.eql(all);
    });

    it('walk a plain directory', async () => {
        let files = await walk('sub', { cwd: dir }).toArray();
        expect(rel(files)).to.eql(['sub/.hidden/f.js', 'sub/c.js', 'sub/d.json', 'sub/deep/e.js', 'sub/deep/loop']);
        expect(rel(files, files[0].root)).to.include('deep/e.js');
        expect(files.every(file => file instanceof File)).to.be.true;
    });

    it('walk an absolute path', async () => {
        expect(rel(await walk(dir).toArray())).to.eql(all);
    });

    it('walk paths outside cwd', async () => {
        let cwd = dir + '/sub/deep';
        expect(rel(await walk('../../a.js', { cwd }).toArray())).to.eql(['a.js']);
        expect(rel(await walk('../*.js', { cwd }).toArray())).to.eql(['sub/c.js']);
    });

    it('walk glob patterns', async () => {
        expect(rel(await walk('**/*.js', { cwd: dir }).toArray())).to.eql(['a.js', 'sub/.hidden/f.js', 'sub/c.js', 'sub/deep/e.js']);
        expect(rel(await walk('sub/*.{js,json}', { cwd: dir }).toArray())).to.eql(['sub/c.js', 'sub/d.json']);
        expect(rel(await walk({ src: '*.txt', cwd: dir }).toArray())).to.eql(['b.txt', 'bom.txt']);
        expect(await walk('nope/**', { cwd: dir }).toArray()).to.eql([]);
    });

    it('walk depth first in root order', async () => {
        let opts = { cwd: dir, defaultIgnore: false };
        let res = await walk(['node_modules', 'sub'], opts).map(file => file.relative(dir));
        expect(res[0]).to.equal('node_modules/pkg/index.js');
        expect(res.slice(1).every(path => path.startsWith('sub/'))).to.be.true;
        expect(walkSync(['node_modules', 'sub'], opts).map(file => file.relative(dir))).to.eql(res);
        res = walkSync(['sub', 'node_modules'], opts).map(file => file.relative(dir));
        expect(res.at(-1)).to.equal('node_modules/pkg/index.js');
    });

    it('exclude dot files', async () => {
        expect(rel(await walk('**/*.js', { cwd: dir, dot: false }).toArray())).to.eql(['a.js', 'sub/c.js', 'sub/deep/e.js']);
    });

    it('negated patterns and ignore option', async () => {
        expect(rel(await walk(['sub/**', '!sub/deep', '!**/*.json'], { cwd: dir }).toArray())).to.eql(['sub/.hidden/f.js', 'sub/c.js']);
        expect(rel(await walk('sub', { cwd: dir, ignore: ['**/deep', '**/*.json'] }).toArray())).to.eql(['sub/.hidden/f.js', 'sub/c.js']);
    });

    it('default ignore list', async () => {
        let files = rel(await walk({ cwd: dir, defaultIgnore: false }).toArray());
        expect(files).to.include('node_modules/pkg/index.js');
        expect(files).to.include('.git/config');
        expect(files.length).to.equal(all.length + 2);
    });

    it('always emit explicit files', async () => {
        expect(rel(await walk('node_modules/pkg/index.js', { cwd: dir }).toArray())).to.eql(['node_modules/pkg/index.js']);
        let [file] = await walk('sub/c.js', { cwd: dir, ignore: '**/c.js' }).toArray();
        expect(file.relative(file.root)).to.equal('c.js');
        expect(file.type).to.equal(FILETYPE.FILE);
    });

    it('not emit duplicates for overlapping paths', async () => {
        let files = await walk(['sub/**', 'sub/c.js', 'sub', 'sub/deep/*.js'], { cwd: dir }).toArray();
        expect(rel(files)).to.eql(['sub/.hidden/f.js', 'sub/c.js', 'sub/d.json', 'sub/deep/e.js', 'sub/deep/loop']);
    });

    it('custom include and exclude functions', async () => {
        let include = path => path.endsWith('.js');
        let exclude = path => path.startsWith('sub/deep') || path === '.git';
        expect(rel(await walk({ cwd: dir, include }).toArray())).to.eql(['a.js', 'sub/.hidden/f.js', 'sub/c.js', 'sub/deep/e.js']);
        expect(rel(await walk('**/*.js', { cwd: dir, exclude }).toArray())).to.eql(['a.js', 'node_modules/pkg/index.js', 'sub/.hidden/f.js', 'sub/c.js']);
    });

    it('emit directories', async () => {
        let files = await walk({ cwd: dir, dirs: true }).toArray();
        let dirs = files.filter(file => file.isDirectory());
        expect(rel(dirs)).to.eql(['empty', 'sub', 'sub/.hidden', 'sub/deep']);
        expect(files.length).to.equal(all.length + 4);
    });

    it('not follow symlinks by default', async () => {
        let files = await walk({ cwd: dir }).toArray();
        let links = files.filter(file => file.isSymbolicLink());
        expect(rel(links)).to.eql(['broken', 'link', 'sub/deep/loop']);
    });

    it('follow symlinks and stop on cycles', async () => {
        let files = await walk({ cwd: dir, follow: true }).toArray();
        expect(rel(files)).to.eql([
            '.env', 'a.js', 'b.txt', 'bom.txt', 'broken',
            'link/.hidden/f.js', 'link/c.js', 'link/d.json', 'link/deep/e.js',
            'sub/.hidden/f.js', 'sub/c.js', 'sub/d.json', 'sub/deep/e.js'
        ]);
        expect(rel(walkSync({ cwd: dir, follow: true }).toArray())).to.eql(rel(files));
    });

    it('throw for missing paths', async () => {
        let err;
        await walk('missing.js', { cwd: dir }).toArray().catch(e => err = e);
        expect(err).to.be.instanceOf(NotFoundError);
        expect(() => walkSync('missing.js', { cwd: dir }).toArray()).to.throw(NotFoundError);
        expect(() => walk('*.!(js)')).to.throw(GlobError);
    });

    it('continue on errors with onError', async () => {
        let errors = [];
        let onError = (err, path) => errors.push([err, path]);
        let files = await walk(['missing.js', 'a.js'], { cwd: dir, onError }).toArray();
        expect(rel(files)).to.eql(['a.js']);
        expect(errors.length).to.equal(1);
        expect(errors[0][0]).to.be.instanceOf(NotFoundError);
        expect(errors[0][1]).to.equal(dir + '/missing.js');
    });

    it('walk sync', () => {
        expect(rel(walkSync({ cwd: dir }).toArray())).to.eql(all);
        expect(rel(walkSync('**/*.js', { cwd: dir, dot: false }).toArray())).to.eql(['a.js', 'sub/c.js', 'sub/deep/e.js']);
    });

    it('walk as web stream', async () => {
        let stream = walk({ cwd: dir }).stream();
        let files = [];
        expect(stream).to.be.instanceOf(ReadableStream);
        for await (let file of stream) {
            files.push(file);
        }
        expect(rel(files)).to.eql(all);
    });

    it('walk sync as web stream', async () => {
        let stream = walkSync({ cwd: dir }).stream();
        let files = [];
        expect(stream).to.be.instanceOf(ReadableStream);
        for await (let file of stream) {
            files.push(file);
        }
        expect(rel(files)).to.eql(all);
    });

    it('custom File class', async () => {
        class Custom extends File {}
        class CustomWalk extends Walk {
            static File = Custom;
        }
        let [a] = await walk('a.js', { cwd: dir, File: Custom }).toArray();
        let [b] = await new CustomWalk('a.js', { cwd: dir }).toArray();
        expect(a).to.be.instanceOf(Custom);
        expect(b).to.be.instanceOf(Custom);
    });

    it('custom adapter with recursive list', async () => {
        let data = { 'logs/a.json': 'x', 'logs/2026/b.json': 'yy', 'logs/2026/c.txt': 'z', 'other/d.json': 'q' };
        let keys = Object.keys(data);
        let calls = { stat: 0, list: [] };
        class MemAdapter extends FSAdapter {
            async stat (path) {
                let key = path.slice(1);
                calls.stat++;
                if (key in data) {
                    return { type: FILETYPE.FILE, size: data[key].length };
                }
                if (keys.some(k => k.startsWith(key + '/'))) {
                    return { type: FILETYPE.DIR };
                }
            }
            async * list (dir) {
                let prefix = dir.slice(1) + '/';
                calls.list.push(prefix);
                for (let key of keys) {
                    if (key.startsWith(prefix)) {
                        yield { path: key.slice(prefix.length), type: FILETYPE.FILE, size: data[key].length };
                    }
                }
            }
            async read (path) {
                return data[path.slice(1)];
            }
        }
        let fs = new MemAdapter();
        let files = await walk('logs/**/*.json', { fs }).toArray();
        expect(rel(files, '/')).to.eql(['logs/2026/b.json', 'logs/a.json']);
        expect(calls.list).to.eql(['logs/']);
        let file = files.find(file => file.base === 'b.json');
        expect((await file.stat()).size).to.equal(2);
        expect(calls.stat).to.equal(1);
        expect(await file.read()).to.equal('yy');
        expect(file.path).to.equal('/logs/2026/b.json');
        expect(file.relative(file.root)).to.equal('2026/b.json');
        expect(file.ext).to.equal('.json');
        expect(file.dir).to.equal('/logs/2026');
        expect(() => walkSync('logs/**', { fs }).toArray()).to.throw(NotImplementedError);
        expect(() => file.readSync()).to.throw(NotImplementedError);
    });

});
