import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { dest, FILETYPE } from '../index.js';

describe('Dest', () => {

    let out;

    beforeEach(() => {
        out = mkdtempSync(join(tmpdir(), 'walk-out-'));
    });

    afterEach(() => {
        rmSync(out, { recursive: true, force: true });
    });

    it('copy to a path or File', async () => {
        let [file] = await walk('sub/c.js', { cwd: dir }).toArray();
        let a = await file.copyTo(out + '/a/b/c.js');
        let b = await file.copyTo(new File({ path: 'x/c.js', cwd: out }));
        expect(a).to.be.instanceOf(File);
        expect(await a.read()).to.equal(await file.read());
        expect(await b.read()).to.equal(await file.read());
        expect(b.path).to.equal(out + '/x/c.js');
    });

    it('copy contents when set', async () => {
        let read = name => readFileSync(join(out, name), 'utf8');
        let file = new File({ path: 'sub/c.js', cwd: dir });
        file.contents = 'string';
        await file.copyTo(out + '/a');
        file.contents = Buffer.from('buffer');
        await file.copyTo(out + '/b');
        file.contents = new TextEncoder().encode('bytes').buffer;
        await file.copyTo(out + '/c');
        file.contents = new Blob(['web']).stream();
        await file.copyTo(out + '/d');
        file.contents = Readable.from([Buffer.from('node')]);
        await file.copyTo(out + '/e');
        file.contents = (async function * () {
            yield new TextEncoder().encode('gen');
        })();
        await file.copyTo(out + '/f');
        file.contents = new Blob(['blob']);
        await file.copyTo(out + '/k');
        file.contents = new Uint16Array([0x6975, 0x3631]);
        await file.copyTo(out + '/l');
        file.contents = new DataView(new TextEncoder().encode('view').buffer);
        await file.copyTo(out + '/m');
        file.contents = new TransformStream();
        await Promise.all([
            new Blob(['transform']).stream().pipeTo(file.contents.writable),
            file.copyTo(out + '/n')
        ]);
        file.contents = new TextEncoderStream();
        await Promise.all([
            ReadableStream.from(['encoder']).pipeTo(file.contents.writable),
            file.copyTo(out + '/o')
        ]);
        file.contents = new TextDecoderStream();
        await Promise.all([
            new Blob(['decoder']).stream().pipeTo(file.contents.writable),
            file.copyTo(out + '/p')
        ]);
        file.contents = new DecompressionStream('gzip');
        await Promise.all([
            new Blob(['gzip']).stream().pipeThrough(new CompressionStream('gzip')).pipeTo(file.contents.writable),
            file.copyTo(out + '/q')
        ]);
        file.contents = new SharedArrayBuffer(6);
        new Uint8Array(file.contents).set(new TextEncoder().encode('shared'));
        await file.copyTo(out + '/r');
        expect(['a', 'b', 'c', 'd', 'e', 'f', 'k', 'l', 'm', 'n', 'o', 'p', 'q', 'r'].map(read)).to.eql(['string', 'buffer', 'bytes', 'web', 'node', 'gen', 'blob', 'ui16', 'view', 'transform', 'encoder', 'decoder', 'gzip', 'shared']);
        file.contents = { a: 1 };
        await file.copyTo(out + '/g');
        await file.copyTo(out + '/h', { serialize: (obj, src, dest) => src.base + ':' + dest.base + ':' + Object.keys(obj) });
        file.contents = 42;
        await file.copyTo(out + '/i');
        await file.copyTo(out + '/s', { serialize: num => new TextEncoder().encode('ab' + num).buffer });
        expect(['g', 'h', 'i', 's'].map(read)).to.eql(['{"a":1}', 'c.js:h:a', '42', 'ab42']);
        file.contents = () => {};
        let err;
        await file.copyTo(out + '/j').catch(e => err = e);
        expect(err).to.be.instanceOf(File.FileError);
    });

    it('move to a path', async () => {
        let src = await new File({ path: 'sub/c.js', cwd: dir }).copyTo(out + '/src.js');
        let res = await src.moveTo(out + '/moved/dest.js');
        expect(await res.read()).to.be.a('string');
        expect(await src.stat(true)).to.be.undefined;
    });

    it('create directories and skip directory links', async () => {
        let files = await walk({ cwd: dir, dirs: true }).toArray();
        let find = name => files.find(file => file.base === name);
        let made = await find('empty').copyTo(out + '/empty');
        expect((await made.stat()).type).to.equal(FILETYPE.DIR);
        expect(await find('link').copyTo(out + '/link')).to.be.undefined;
        expect(await find('broken').copyTo(out + '/broken')).to.be.undefined;
    });

    it('pipe a walk to dest', async () => {
        await walk('sub', { cwd: dir }).stream().pipeTo(dest(out));
        expect(rel(await walk({ cwd: out }).toArray(), out)).to.eql(['.hidden/f.js', 'c.js', 'd.json', 'deep/e.js']);
        expect(readFileSync(join(out, 'deep/e.js'), 'utf8')).to.equal(readFileSync(join(dir, 'sub/deep/e.js'), 'utf8'));
    });

    it('pipe with root, serialize, and a transform', async () => {
        await walk('sub/**/*.js*', { cwd: dir })
            .stream()
            .pipeThrough(new TransformStream({
                async transform (file, ctrl) {
                    if (file.ext === '.json') {
                        file.contents = { ...JSON.parse(await file.read()), b: 2 };
                    } else if (file.isFile()) {
                        file.contents = '// ' + file.base + '\n' + await file.read();
                    }
                    ctrl.enqueue(file);
                }
            }))
            .pipeTo(dest(out, { root: dir, serialize: obj => JSON.stringify(obj, null, 4) }));
        expect(rel(await walk({ cwd: out }).toArray(), out)).to.eql(['sub/.hidden/f.js', 'sub/c.js', 'sub/d.json', 'sub/deep/e.js']);
        expect(readFileSync(join(out, 'sub/d.json'), 'utf8')).to.equal('{\n    "a": 1,\n    "b": 2\n}');
        expect(readFileSync(join(out, 'sub/c.js'), 'utf8').startsWith('// c.js\n')).to.be.true;
    });

    it('serialize option from walk', async () => {
        let serialize = obj => 'walk:' + JSON.stringify(obj);
        let [file] = await walk('sub/d.json', { cwd: dir, serialize }).toArray();
        expect(file.serialize).to.equal(serialize);
        expect(new File({ path: 'a' }).serialize).to.equal(JSON.stringify);
        file.contents = { a: 1 };
        await file.copyTo(out + '/a.json');
        await file.copyTo(out + '/b.json', { serialize: obj => 'call:' + obj.a });
        await walk('sub/d.json', { cwd: dir, serialize }).each(src => {
            src.contents = [1];
        }).then(res => res.stream().pipeThrough(new TransformStream({
            transform (src, ctrl) {
                src.contents = [2];
                ctrl.enqueue(src);
            }
        })).pipeTo(dest(out)));
        let read = name => readFileSync(join(out, name), 'utf8');
        expect(['a.json', 'b.json', 'd.json'].map(read)).to.eql(['walk:{"a":1}', 'call:1', 'walk:[2]']);
    });

    it('reject files outside of root', async () => {
        let err;
        await walk('a.js', { cwd: dir }).stream().pipeTo(dest(out, { root: dir + '/sub' })).catch(e => err = e);
        expect(err).to.be.instanceOf(File.FileError);
    });

});
