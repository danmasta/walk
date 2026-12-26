describe('Iterate', () => {

    it('map', async () => {
        let res = await walk('sub', { cwd: dir }).map(async file => file.base);
        expect(res.sort()).to.eql(['c.js', 'd.json', 'e.js', 'f.js', 'loop']);
        expect(walkSync('sub', { cwd: dir }).map(file => file.base).sort()).to.eql(res);
    });

    it('tap', async () => {
        let count = 0;
        let res = await walk('sub', { cwd: dir }).tap(() => count++);
        expect(count).to.equal(5);
        expect(res.length).to.equal(5);
        expect(res.at(0)).to.be.instanceOf(File);
        expect(walkSync('sub', { cwd: dir }).tap(() => count++).length).to.equal(5);
        expect(count).to.equal(10);
    });

    it('each', async () => {
        let count = 0;
        let res = await walk('sub', { cwd: dir }).each(async () => count++);
        expect(count).to.equal(5);
        expect(res).to.be.instanceOf(Walk);
        expect(walkSync('sub', { cwd: dir }).each(() => count++)).to.be.instanceOf(WalkSync);
        expect(count).to.equal(10);
    });

    it('async iterable', async () => {
        let count = 0;
        for await (let file of walk('sub', { cwd: dir })) {
            expect(file).to.be.instanceOf(File);
            count++;
        }
        expect(count).to.equal(5);
    });

    it('iterable', () => {
        let count = 0;
        for (let file of walkSync('sub', { cwd: dir })) {
            expect(file).to.be.instanceOf(File);
            count++;
        }
        expect(count).to.equal(5);
    });

    it('stop early', async () => {
        let count = 0;
        for await (let file of walk({ cwd: dir })) {
            expect(file).to.be.instanceOf(File);
            if (++count === 2) {
                break;
            }
        }
        expect(count).to.equal(2);
    });

    it('iterate more than once', async () => {
        let res = walk('sub', { cwd: dir });
        expect((await res.toArray()).length).to.equal(5);
        expect((await res.toArray()).length).to.equal(5);
    });

    it('keys, values, entries', async () => {
        let keys = [...walkSync('sub/*.js*', { cwd: dir }).keys()].sort();
        expect(keys).to.eql([dir + '/sub/c.js', dir + '/sub/d.json']);
        let map = new Map(walkSync('sub/*.js*', { cwd: dir }).entries());
        expect([...map.keys()].sort()).to.eql(keys);
        expect(map.get(keys[0])).to.be.instanceOf(File);
        expect([...walkSync('sub/*.js*', { cwd: dir }).values()].length).to.equal(2);
        expect([...walkSync('sub/*.js*', { cwd: dir }).toMap().keys()].sort()).to.eql(keys);
        let res = [];
        for await (let [path, file] of walk('sub/*.js*', { cwd: dir }).entries()) {
            expect(file.path).to.equal(path);
            res.push(path);
        }
        expect(res.sort()).to.eql(keys);
        expect([...(await walk('sub/*.js*', { cwd: dir }).toMap()).keys()].sort()).to.eql(keys);
        for await (let path of walk('sub/*.js*', { cwd: dir }).keys()) {
            expect(path).to.be.a('string');
        }
    });

});
