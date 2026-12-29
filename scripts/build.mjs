import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { marked } from 'marked';
import sharp from 'sharp';
import { createHash } from 'node:crypto';
import filenames from '../data/photo-list.mjs';

// Resolve against this script so the build also works from another directory.
async function buildMarkdown(pageFile, sourceFile, label, indent) {
    const pageUrl = new URL('../' + pageFile, import.meta.url);
    const introUrl = new URL('../' + sourceFile, import.meta.url);
    const start = '<!-- ' + label + ': generated from ' + sourceFile + '; run npm run build. -->';
    const end = '<!-- END ' + label + ' -->';
    const [page, markdown] = await Promise.all([
        readFile(pageUrl, 'utf8'),
        readFile(introUrl, 'utf8'),
    ]);
    const startIndex = page.indexOf(start);
    const endIndex = page.indexOf(end);
    if (startIndex < 0 || endIndex < startIndex ||
        page.indexOf(start, startIndex + start.length) !== -1 ||
        page.indexOf(end, endIndex + end.length) !== -1) {
        throw new Error('Expected exactly one ' + label + ' block in ' + pageFile + '.');
    }
    // This is author-controlled Markdown, compiled once, never fetched by visitors.
    const intro = marked.parse(markdown).trim().split('\n').map(line => indent + line).join('\n');
    const result = page.slice(0, startIndex + start.length) + '\n' +
        intro + '\n' + indent + page.slice(endIndex);
    if (result !== page) await writeFile(pageUrl, result);
    console.log('Built ' + pageFile + ' from ' + sourceFile + '.');
}

await buildMarkdown('index.html', 'content/intro.md', 'INTRODUCTION', '        ');
await buildMarkdown('projects/pictures.html', 'content/pictures.md', 'PICTURES DESCRIPTION', '            ');

const output = new URL('../assets/photos/', import.meta.url);
await mkdir(output, { recursive: true });
const widths = [360, 720, 1280];
const quality = 85;

async function buildPhoto(filename) {
    const source = await readFile(new URL('../pictures/full/' + filename, import.meta.url));
    // Version the URLs so a replacement never reuses a year-long cached image.
    const version = createHash('sha256').update(source)
        .update('webp-' + quality).digest('hex').slice(0, 16);
    const image = sharp(source);
    const { width, height } = (await image.metadata()).autoOrient;
    const variants = widths.filter(size => size <= width);
    if (!variants.length) variants.push(width);
    for (const size of variants) {
        const target = new URL(version + '-' + size + '.webp', output);
        try {
            await access(target);
        } catch {
            const preview = await image.clone().autoOrient().resize(size).webp({ quality }).toBuffer();
            await writeFile(target, preview);
        }
    }
    return { filename, version, width, height, variants };
}

// Bound memory use on deploys even as the collection grows.
const photos = [];
for (let i = 0; i < filenames.length; i += 4) {
    photos.push(...await Promise.all(filenames.slice(i, i + 4).map(buildPhoto)));
}
await writeFile(new URL('../data/photos.js', import.meta.url),
    'export default ' + JSON.stringify(photos) + ';\n');
console.log('Built responsive images for ' + photos.length + ' photos.');

// Preserve the screenshot text pixel for pixel in both the grid and viewer.
for (const name of ['2', '3', '4']) {
    const base = new URL('../projects/QuizBowl/', import.meta.url);
    const png = await readFile(new URL(name + '.PNG', base));
    const webp = await sharp(png).webp({ lossless: true }).toBuffer();
    await writeFile(new URL(name + '.webp', base), webp);
}

// Use the same static HTML for direct visits and in-page navigation.
const pages = {};
const pageFiles = ['index.html', 'projects.html', 'projects/pictures.html', 'projects/qbreader.html'];
for (const file of pageFiles) {
    const html = await readFile(new URL('../' + file, import.meta.url), 'utf8');
    pages[file === 'index.html' ? '/' : '/' + file] = {
        title: html.match(/<title>(.*?)<\/title>/)[1],
        description: html.match(/<meta name="description" content="([^"]*)"/)[1],
        body: html.match(/<body>([\s\S]*?)<\/body>/)[1].trim(),
    };
}
await writeFile(new URL('../data/pages.js', import.meta.url), 'export default ' + JSON.stringify(pages));
await build({
    absWorkingDir: fileURLToPath(new URL('../', import.meta.url)),
    entryPoints: ['js/site.js'],
    bundle: true,
    minify: true,
    outfile: 'data/site.js',
});

// Keep cached styles and navigation code in sync with the HTML on repeat visits.
async function assetVersion(path) {
    const bytes = await readFile(new URL('../' + path, import.meta.url));
    return createHash('sha256').update(bytes).digest('hex').slice(0, 12);
}
const cssVersion = await assetVersion('css/site.css');
const jsVersion = await assetVersion('data/site.js');
for (const file of pageFiles) {
    const url = new URL('../' + file, import.meta.url);
    const html = await readFile(url, 'utf8');
    const updated = html
        .replace(/href="\/css\/site\.css(?:\?v=\w+)?"/, `href="/css/site.css?v=${cssVersion}"`)
        .replace(/src="\/data\/site\.js(?:\?v=\w+)?"/, `src="/data/site.js?v=${jsVersion}"`);
    if (html !== updated) await writeFile(url, updated);
}
