import { isModule } from 'lo';
import { Buffer } from 'node:buffer';
import { rmSync } from 'node:fs';
import { sep } from 'node:path';
import { Readable, Transform, Writable } from 'node:stream';
import { FILETYPE } from '../index.js';

describe('File', () => {

    let file;

    before(async () => {
        [file] = await walk('sub/c.js', { cwd: dir }).toArray();
    });

    it('instance of File', () => {
        expect(file).to.be.instanceOf(File);
    });

    it('properties', () => {
        expect(file.cwd).to.equal(dir);
        expect(file.root).to.equal(dir + sep + 'sub');
        expect(file.path).to.equal(dir + sep + 'sub' + sep + 'c.js');
        expect(file.dir).to.equal(dir + sep + 'sub');
        expect(file.base).to.equal('c.js');
        expect(file.name).to.equal('c');
        expect(file.ext).to.equal('.js');
        expect(file.type).to.equal(FILETYPE.FILE);
        expect(file.contents).to.be.undefined;
        expect(file.encoding).to.equal('utf8');
    });

    it('require a path', () => {
        expect(() => new File()).to.throw(File.FileError);
    });

    it('resolve paths when created standalone', () => {
        let a = new File({ path: 'sub/../sub/c.js', root: 'sub/deep/..', cwd: dir });
        expect(a.path).to.equal(file.path);
        expect(a.root).to.equal(file.root);
        let b = new File({ path: '/a/../b.js', root: '/a/..', resolved: true });
        expect(b.path).to.equal('/a/../b.js');
        expect(b.root).to.equal('/a/..');
    });

    it('relative paths', () => {
        expect(file.relative()).to.equal('sub' + sep + 'c.js');
        expect(file.relative(file.root)).to.equal('c.js');
        expect(file.relative('sub/deep')).to.equal('..' + sep + 'c.js');
    });

    it('lazy stat', async () => {
        let [found] = await walk('sub/*.json', { cwd: dir }).toArray();
        let stat = await found.stat();
        expect(stat.type).to.equal(FILETYPE.FILE);
        expect(stat.size).to.equal(7);
        expect(stat.mtime).to.be.instanceOf(Date);
        expect(await found.stat()).to.equal(stat);
        expect(found.statSync()).to.equal(stat);
        expect(await found.isEmpty()).to.be.false;
    });

    it('type helpers', async () => {
        let files = await walk({ cwd: dir, dirs: true }).toArray();
        let find = name => files.find(file => file.base === name);
        expect(find('a.js').isFile()).to.be.true;
        expect(find('a.js').isDirectory()).to.be.false;
        expect(find('sub').isDirectory()).to.be.true;
        expect(find('link').isSymbolicLink()).to.be.true;
        expect(find('link').isFIFO()).to.be.false;
    });

    it('contents helpers', () => {
        let check = contents => new File({ path: 'a.js', contents });
        expect(check(new Uint8Array(1)).isBytes()).to.be.true;
        expect(check(Buffer.from('a')).isBytes()).to.be.true;
        expect(check(new DataView(new ArrayBuffer(1))).isBytes()).to.be.true;
        expect(check(new ArrayBuffer(1)).isBytes()).to.be.true;
        expect(check(new SharedArrayBuffer(1)).isBytes()).to.be.true;
        expect(check('a').isBytes()).to.be.false;
        expect(check('a').isString()).to.be.true;
        expect(check(null).isNull()).to.be.true;
        expect(check(undefined).isNil()).to.be.true;
        expect(check(new Blob(['a']).stream()).isStream()).to.be.true;
        expect(check(Readable.from(['a'])).isStream()).to.be.true;
        expect(check(new Transform()).isStream()).to.be.true;
        expect(check(new TransformStream()).isStream()).to.be.true;
        expect(check(new CompressionStream('gzip')).isStream()).to.be.true;
        expect(check(new TextEncoderStream()).isStream()).to.be.true;
        expect(check(new Writable()).isStream()).to.be.false;
        expect(check(new WritableStream()).isStream()).to.be.false;
        expect(check({ pipe () {}, pipeTo () {} }).isStream()).to.be.false;
    });

    it('read contents as string', async () => {
        expect(await file.read()).to.be.a('string');
        expect(await file.readText()).to.be.a('string');
        expect(file.readSync()).to.be.a('string');
        expect(file.readTextSync()).to.be.a('string');
    });

    it('read contents as bytes', async () => {
        expect(await file.readBytes()).to.be.instanceOf(Uint8Array);
        expect(file.readBytesSync()).to.be.instanceOf(Uint8Array);
    });

    it('read contents by import', async () => {
        expect(isModule(await file.import())).to.be.true;
        let [json] = await walk('sub/d.json', { cwd: dir }).toArray();
        expect((await json.import()).default).to.eql({ a: 1 });
    });

    it('read contents as web stream', async () => {
        let stream = file.readable();
        let size = 0;
        expect(stream).to.be.instanceOf(ReadableStream);
        for await (let chunk of stream) {
            expect(chunk).to.be.instanceOf(Uint8Array);
            size += chunk.length;
        }
        expect(size).to.equal((await file.stat()).size);
    });

    it('write and append', async () => {
        let out = new File({ path: 'empty/out.txt', cwd: dir });
        await out.write('a');
        await out.append('b');
        out.appendSync('c');
        expect(await out.read()).to.equal('abc');
        out.writeSync('d');
        expect(out.readSync()).to.equal('d');
        let bytes = str => new TextEncoder().encode(str);
        let shared = new SharedArrayBuffer(1);
        new Uint8Array(shared).set(bytes('f'));
        await out.write(bytes('e').buffer);
        await out.append(shared);
        out.appendSync(bytes('g').buffer);
        expect(await out.read()).to.equal('efg');
        out.writeSync(shared);
        expect(out.readSync()).to.equal('f');
        let writer = out.writable().getWriter();
        await writer.write(new TextEncoder().encode('stream'));
        await writer.close();
        expect(await out.read()).to.equal('stream');
        expect((await out.stat()).type).to.equal(FILETYPE.FILE);
        rmSync(out.path);
    });

    it('mkdir and remove', async () => {
        let out = new File({ path: 'made/a/b/out.txt', cwd: dir });
        let made = new File({ path: 'made', cwd: dir, type: FILETYPE.DIR });
        let err;
        await out.mkdir();
        await out.mkdir();
        await out.write('a');
        expect(await out.read()).to.equal('a');
        await made.remove().catch(e => err = e);
        expect(err.code).to.equal('ENOTEMPTY');
        expect(() => made.removeSync()).to.throw();
        await out.remove();
        await out.remove();
        expect(await out.stat()).to.be.undefined;
        await new File({ path: 'made/a/b', cwd: dir }).remove();
        await made.remove({ recursive: true });
        expect(await made.stat()).to.be.undefined;
        let sync = new File({ path: 'made/sync', cwd: dir, type: FILETYPE.DIR });
        sync.mkdirSync();
        expect(sync.statSync().type).to.equal(FILETYPE.DIR);
        sync.removeSync();
        made.removeSync({ recursive: true });
        expect(made.statSync()).to.be.undefined;
    });

    it('copy a tree', async () => {
        for await (let src of walk('sub', { cwd: dir })) {
            if (src.isFile()) {
                let dest = new File({ path: src.relative(src.root), cwd: dir + '/copy' });
                await dest.mkdir();
                await src.readable().pipeTo(dest.writable());
            }
        }
        expect(rel(await walk('copy', { cwd: dir }).toArray())).to.eql(['copy/.hidden/f.js', 'copy/c.js', 'copy/d.json', 'copy/deep/e.js']);
        await new File({ path: 'copy', cwd: dir }).remove({ recursive: true });
    });

    it('get encoding from bom', async () => {
        let [bom] = await walk('bom.txt', { cwd: dir }).toArray();
        expect(await bom.bom()).to.equal('utf7');
        expect(bom.bomSync()).to.equal('utf7');
        expect(await file.bom()).to.be.undefined;
        expect(File.bom(new Uint8Array([0xEF, 0xBB, 0xBF, 0x61]))).to.equal('utf8');
        expect(File.bom(new Uint8Array([0xFE, 0xFF, 0x00, 0x61]))).to.equal('utf16be');
        expect(File.bom(new Uint8Array([0xFF, 0xFE, 0x61, 0x00]))).to.equal('utf16le');
        expect(File.bom(new Uint8Array([0xFF, 0xFE, 0x00, 0x00]))).to.equal('utf32le');
        expect(File.bom(new Uint8Array([0x00, 0x00, 0xFE, 0xFF]))).to.equal('utf32be');
        expect(File.bom(new Uint8Array([0x61, 0x62]))).to.be.undefined;
        expect(File.bom(new Uint8Array([]))).to.be.undefined;
    });

});
