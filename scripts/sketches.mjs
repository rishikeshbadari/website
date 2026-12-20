import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { imageSize } from 'image-size';
import jpeg from 'jpeg-js';

const drawings = new URL('../data/sketches/', import.meta.url);
const digest = bytes => createHash('sha256').update(bytes).digest('hex');

async function readDrawing(url) {
    try {
        return JSON.parse(await readFile(url, 'utf8'));
    } catch (error) {
        if (error.code !== 'ENOENT') throw error;
    }
}

export async function buildSketches(directory, filenames, library = drawings) {
    const output = new URL('generated/', library);
    await mkdir(output, { recursive: true });
    const generator = digest(await readFile(new URL(import.meta.url)));
    let generated = 0;
    // Process one photo at a time to keep peak memory independent of gallery size.
    for (const filename of filenames) {
        const name = encodeURIComponent(filename);
        const bytes = await readFile(new URL(name, directory));
        const source = digest(bytes);
        const json = name.replace(/\.jpg$/i, '.json');
        const published = await readDrawing(new URL(json, library));
        if (published) {
            if (published.source !== source) {
                throw new Error('Thumbnail changed for published drawing ' + filename +
                    '. Rename the new photo or move the drawing before rebuilding.');
            }
            continue;
        }
        const target = new URL(json, output);
        const saved = await readDrawing(target);
        if (saved?.source === source && saved.generator === generator && saved.strokes?.length) continue;
        const drawing = sketch(bytes);
        if (!drawing.strokes.length) throw new Error('No visible contours in ' + filename);
        const temp = new URL(target.href + '.' + process.pid + '.tmp');
        await writeFile(temp, JSON.stringify({ source, generator, ...drawing }) + '\n');
        await rename(temp, target);
        generated++;
    }
    console.log('Generated ' + generated + ' brush drawings, reused ' + (filenames.length - generated) + '.');
}

// Decode into the same orientation as the photograph in the gallery.
function grayscale(bytes) {
    const { data, width: w, height: h } = jpeg.decode(bytes, { useTArray: true });
    const orientation = imageSize(bytes).orientation || 1;
    const width = orientation >= 5 ? h : w;
    const height = orientation >= 5 ? w : h;
    const gray = new Float32Array(w * h);
    const flipX = [2, 3, 6, 7].includes(orientation);
    const flipY = [3, 4, 7, 8].includes(orientation);
    for (let i = 0; i < gray.length; i++) {
        const x = orientation >= 5 ? Math.floor(i / w) : i % w;
        const y = orientation >= 5 ? i % w : Math.floor(i / w);
        const row = flipY ? height - y - 1 : y;
        const col = flipX ? width - x - 1 : x;
        gray[row * width + col] = (.27 * data[4*i] + .62 * data[4*i+1] + .11 * data[4*i+2]) / 255;
    }
    return { gray, width, height };
}

// Two box blurs soften film grain while keeping substantial edges in place.
function smooth(gray, width, height, radius) {
    const temp = new Float32Array(gray.length);
    function sweep(input, result, lines, count, step, stride) {
        for (let line = 0; line < lines; line++) {
            const base = line * stride;
            let sum = 0;
            for (let k = -radius; k <= radius; k++) sum += input[base + Math.max(0, k) * step];
            for (let k = 0; k < count; k++) {
                result[base + k * step] = sum / (2 * radius + 1);
                sum += input[base + Math.min(count - 1, k + radius + 1) * step]
                     - input[base + Math.max(0, k - radius) * step];
            }
        }
    }
    for (let pass = 0; pass < 2; pass++) {
        sweep(gray, temp, height, width, 1, width);
        sweep(temp, gray, width, height, width, 1);
    }
}

function contours(gray, width, height) {
    const strength = new Float32Array(gray.length);
    const normalX = new Float32Array(gray.length);
    const normalY = new Float32Array(gray.length);
    const edges = new Uint8Array(gray.length);
    const seeds = [];
    for (let y = 3; y < height - 3; y++) {
        for (let x = 3; x < width - 3; x++) {
            const i = y * width + x;
            const dx = gray[i+2] - gray[i-2];
            const dy = gray[i+2*width] - gray[i-2*width];
            const power = Math.sqrt(dx * dx + dy * dy);
            if (!power) continue;
            strength[i] = power;
            normalX[i] = dx / power;
            normalY[i] = dy / power;
        }
    }
    // Keep just the crest of each edge. Rank relative to this photo's contrast.
    for (let i = 0; i < strength.length; i++) {
        if (strength[i] < .004) continue;
        const step = Math.round(normalX[i]) + Math.round(normalY[i]) * width;
        if (strength[i] >= strength[i-step] && strength[i] > strength[i+step]) seeds.push(i);
    }
    seeds.sort((a, b) => strength[b] - strength[a]);
    const reference = strength[seeds[Math.floor(seeds.length * .08)]] || .1;
    const threshold = Math.min(.14, reference * .53);
    for (const i of seeds) if (strength[i] >= threshold * .39) edges[i] = 1;

    // Follow the tangent, crossing small breaks but stopping at sharp turns.
    function trace(start, sign) {
        let i = start;
        const points = [];
        while (true) {
            let best = 0, next = -1;
            for (let dy = -3; dy <= 3; dy++) {
                for (let dx = -3; dx <= 3; dx++) {
                    const j = i + dy * width + dx;
                    if (!edges[j]) continue;
                    const forward = sign * (dy * normalX[i] - dx * normalY[i]);
                    if (forward < .5) continue;
                    const alignment = normalX[i] * normalX[j] + normalY[i] * normalY[j];
                    if (alignment < .46) continue;
                    const distance = Math.sqrt(dx * dx + dy * dy);
                    const score = forward / distance + alignment - .19 * distance + .35 * strength[j];
                    if (score > best) {
                        best = score;
                        next = j;
                    }
                }
            }
            if (next < 0) return points;
            edges[next] = 0;
            points.push(next);
            i = next;
        }
    }
    const lines = [];
    for (const seed of seeds) {
        if (strength[seed] < threshold) break;
        if (!edges[seed]) continue;
        edges[seed] = 0;
        const chain = trace(seed, -1).reverse().concat(seed, trace(seed, 1));
        if (chain.length < 8) continue;
        const points = chain.map(i => [i % width, Math.floor(i / width)]);
        const contrast = Math.min(1, strength[seed] / (1.7 * reference));
        lines.push({ points, contrast, rank: Math.sqrt(chain.length) * (.22 + contrast) });
    }
    return lines.sort((a, b) => b.rank - a.rank);
}

// Replace pixel-level wiggles with long gestures, retaining significant bends.
function simplify(points, tolerance) {
    const [x, y] = points[0];
    const [endX, endY] = points.at(-1);
    const dx = endX - x, dy = endY - y;
    const lengthSquared = dx * dx + dy * dy || 1;
    let split = 0, max = tolerance * tolerance;
    for (let i = 1; i < points.length - 1; i++) {
        const u = points[i][0] - x, v = points[i][1] - y;
        const t = Math.max(0, Math.min(1, (u * dx + v * dy) / lengthSquared));
        const error = (u - t * dx) ** 2 + (v - t * dy) ** 2;
        if (error > max) {
            split = i;
            max = error;
        }
    }
    if (!split) return [points[0], points.at(-1)];
    const left = simplify(points.slice(0, split + 1), tolerance);
    return left.slice(0, -1).concat(simplify(points.slice(split), tolerance));
}

function gesture(points) {
    const first = points[0], last = points.at(-1);
    if (first[0] + first[1] > last[0] + last[1]) points.reverse();
    let path = 'M' + points[0].join(' ');
    for (let i = 1; i < points.length - 1; i++) {
        const [x, y] = points[i];
        const [nx, ny] = points[i+1];
        path += 'Q' + x + ' ' + y + ' ' + Math.round((x+nx)/2) + ' ' + Math.round((y+ny)/2);
    }
    return path + 'L' + points.at(-1).join(' ');
}

function sketch(bytes) {
    const { gray, width, height } = grayscale(bytes);
    const scale = Math.max(width, height) / 800;
    smooth(gray, width, height, Math.max(1, Math.round(2 * scale)));
    const lines = contours(gray, width, height);
    const strokes = [];
    let budget = width * height / (48 * scale);
    for (const { points, contrast } of lines) {
        const length = points.length;
        const emphasis = Math.min(1, length / (70 * scale));
        const size = scale * (1.5 + 4.1 * contrast + 3.4 * emphasis);
        const path = gesture(simplify(points, scale * (1.6 + emphasis)));
        // Each stroke carries its direction, peak width, ink density and pressure bias.
        strokes.push([path, +size.toFixed(1), +(.45 + .55 * contrast).toFixed(2),
            +(.2 + .55 * gray[points[0][1] * width + points[0][0]]).toFixed(2)]);
        budget -= length + 12;
        if (budget <= 0 || strokes.length >= 250) break;
    }
    return { width, height, strokes };
}
