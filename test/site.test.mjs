import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { access, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { runInNewContext } from 'node:vm';
import { imageSize } from 'image-size';
import { buildSketches } from '../scripts/sketches.mjs';

const root = new URL('../', import.meta.url);
const read = path => readFile(new URL(path, root), 'utf8');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

test('local links resolve, asset versions are current, and only Home loads artwork', async () => {
    const projects = (await readdir(new URL('projects/', root))).filter(name => name.endsWith('.html'));
    for (const file of ['index.html', 'projects.html', ...projects.map(name => 'projects/' + name)]) {
        const page = await read(file);
        if (file !== 'index.html') assert.doesNotMatch(page, /<canvas|home-(brush|sketch)|data\/sketches/);
        for (const [, path] of page.matchAll(/\b(?:src|href)="([^"]+)"/g)) {
            const asset = new URL(path, new URL(file, root));
            if (asset.protocol !== 'file:') continue;
            await access(asset);
            if (asset.searchParams.has('v')) {
                assert.equal(asset.searchParams.get('v'), hash(await readFile(asset)).slice(0, 12),
                    'Rebuild stale asset reference in ' + file + ' for ' + path);
            }
        }
    }
});

test('Home uses matching artwork and photo, and all published drawings match their originals', async () => {
    const home = await read('index.html');
    const id = home.match(/data\/sketches\/([\w-]+)\.json/)[1];
    assert.ok(home.includes('pictures/hero/' + id + '.jpg'));
    const files = await readdir(new URL('data/sketches/', root));
    for (const name of files.filter(file => file.endsWith('.json'))) {
        const drawing = JSON.parse(await read('data/sketches/' + name));
        const thumb = new URL('pictures/thumbs/' + name.replace(/\.json$/, '.jpg'), root);
        const bytes = await readFile(thumb);
        assert.equal(drawing.source, hash(bytes), name);
        assert.ok(drawing.width > 0 && drawing.height > 0, name);
        // Other illustrations may intentionally reframe their original photos.
        if (name === id + '.json') {
            const hero = imageSize(await readFile(new URL('pictures/hero/' + id + '.jpg', root)));
            const aspect = hero.orientation >= 5 ? hero.height / hero.width : hero.width / hero.height;
            assert.ok(Math.abs(aspect * drawing.height - drawing.width) <= 1,
                'The active photo and drawing need matching crops');
        }
        assert.ok(drawing.strokes.length > 0);
        for (const [path, width, alpha, pressure] of drawing.strokes) {
            assert.ok(path.startsWith('M') && width > 0 && alpha > 0 && alpha <= 1 && Number.isFinite(pressure), name);
        }
    }
});

test('each gallery entry has a full-sized file, thumbnail and layout dimensions', async () => {
    const data = {};
    runInNewContext(await read('data/gallery-data.js'), data);
    runInNewContext(await read('data/gallery-dimensions.js'), data);
    const seen = new Set();
    for (const { src, thumb } of data.galleryData) {
        assert.ok(!seen.has(src), src);
        seen.add(src);
        await access(new URL(src, root));
        await access(new URL(thumb, root));
        assert.ok(data.galleryDimensions[thumb]?.every(n => n > 0), thumb);
    }
    assert.ok(seen.size > 0);
});

test('sketch generation reuses matching drafts and protects published drawings', async t => {
    const dir = await mkdtemp(join(tmpdir(), 'website-sketch-'));
    t.after(() => rm(dir, { recursive: true, force: true }));
    const library = pathToFileURL(dir + '/');
    const [photo] = (await readdir(new URL('pictures/thumbs/', root))).filter(f => f.endsWith('.jpg'));
    const name = photo.replace(/\.jpg$/, '.json');
    const generate = () => buildSketches(new URL('pictures/thumbs/', root), [photo], library);
    await generate();
    const draft = new URL('generated/' + name, library);
    const saved = JSON.parse(await readFile(draft, 'utf8'));
    assert.ok(saved.strokes.length > 0);
    saved.marker = 'cached';
    await writeFile(draft, JSON.stringify(saved));
    await generate();
    assert.equal(JSON.parse(await readFile(draft, 'utf8')).marker, 'cached');
    const published = new URL(name, library);
    const custom = JSON.stringify({ ...saved, illustrated: true, source: 'changed' });
    await writeFile(published, custom);
    await assert.rejects(generate, /Thumbnail changed/);
    assert.equal(await readFile(published, 'utf8'), custom);
});
