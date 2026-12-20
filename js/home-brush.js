export function setupBrush(canvas, photo) {
    const paint = canvas?.getContext('2d');
    if (!paint || !photo) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const hold = 2000;
    const fade = 7000;
    const briefReveal = 450;
    const smooth = t => t * t * (3 - 2 * t);
    const clamp = t => Math.max(0, Math.min(1, t));
    const mix = (a, b, t) => a + (b - a) * t;

    // Track the wash at a lower resolution than the photo. Each part of a
    // stroke dries independently, even when the brush crosses an older trail.
    const scale = 560 / Math.max(canvas.width, canvas.height);
    const width = Math.round(canvas.width * scale);
    const height = Math.round(canvas.height * scale);
    const mask = document.createElement('canvas');
    mask.width = width;
    mask.height = height;
    const context = mask.getContext('2d');
    if (!context) return;
    let pixels, coverage, touched;
    let grain, previous, held, frame, wake;
    let left = width, right = 0, top = height, bottom = 0;

    // Give panning back to the browser after pinch zoom or if content grows
    // beyond the viewport (for example, with larger accessibility text).
    const root = document.documentElement;
    function updateViewport() {
        end();
        const fits = document.body.offsetHeight <= root.clientHeight;
        root.classList.toggle('home-fits', fits && !(window.visualViewport?.scale > 1));
    }

    // Layer broad irregularities and fine paper grain. Keep them stationary
    // so the edge follows the same fibers on every pass.
    function paperTexture() {
        const texture = new Float32Array(width * height);
        for (const [size, amount] of [[33, .33], [13, .18], [5, .13], [2, .09], [1, .08]]) {
            const cols = Math.ceil(width / size) + 1;
            const rows = Math.ceil(height / size) + 1;
            const grid = Float32Array.from({ length: cols * rows }, () => Math.random() - .5);
            for (let y = 0; y < height; y++) {
                const row = Math.floor(y / size) * cols;
                const fy = smooth((y % size) / size);
                for (let x = 0; x < width; x++) {
                    const i = row + Math.floor(x / size);
                    const fx = smooth((x % size) / size);
                    const upper = mix(grid[i], grid[i + 1], fx);
                    const lower = mix(grid[i + cols], grid[i + cols + 1], fx);
                    texture[y * width + x] += amount * mix(upper, lower, fy);
                }
            }
        }
        return texture;
    }

    function opacity(i, now, brief) {
        const age = now - touched[i];
        if (brief) return age < briefReveal ? coverage[i] : 0;
        return coverage[i] * (1 - smooth(clamp((age - hold) / fade)));
    }

    function stamp(x, y, radius, now) {
        const brief = reduced.matches;
        const x0 = Math.max(0, Math.floor(x - radius * 1.8));
        const x1 = Math.min(width, Math.ceil(x + radius * 1.8));
        const y0 = Math.max(0, Math.floor(y - radius * 1.4));
        const y1 = Math.min(height, Math.ceil(y + radius * 1.4));
        left = Math.min(left, x0);
        right = Math.max(right, x1);
        top = Math.min(top, y0);
        bottom = Math.max(bottom, y1);
        for (let py = y0; py < y1; py++) {
            const dy = (py - y) / radius;
            for (let px = x0; px < x1; px++) {
                const i = py * width + px;
                const dx = (px - x) / radius - .25 * dy;
                const distance = Math.sqrt(dx * dx * .72 + dy * dy * 1.36);
                const strength = smooth(clamp((1.06 - distance + grain[i] * 1.36) / .54));
                if (!strength) continue;
                const current = opacity(i, now, brief);
                if (strength < current * .3) continue;
                coverage[i] = Math.max(current, strength);
                touched[i] = now;
            }
        }
    }

    function schedule() {
        clearTimeout(wake);
        if (!frame) frame = requestAnimationFrame(render);
    }

    function render(now) {
        frame = 0;
        if (held && now - held.time > 300) {
            stamp(held.x, held.y, held.radius, now);
            held.time = now;
        }
        const brief = reduced.matches;
        let oldest = Infinity;
        for (let y = top; y < bottom; y++) {
            for (let i = y * width + left; i < y * width + right; i++) {
                if (!coverage[i]) continue;
                const alpha = opacity(i, now, brief);
                pixels.data[4 * i + 3] = 255 * alpha;
                if (alpha > .001) oldest = Math.min(oldest, touched[i]);
                else coverage[i] = 0;
            }
        }
        paint.clearRect(0, 0, canvas.width, canvas.height);
        if (oldest === Infinity) {
            context.clearRect(0, 0, width, height);
            left = width;
            top = height;
            right = bottom = 0;
            return;
        }
        context.putImageData(pixels, 0, 0, left, top, right - left, bottom - top);
        paint.drawImage(mask, 0, 0, canvas.width, canvas.height);
        paint.globalCompositeOperation = 'source-in';
        paint.drawImage(photo, 0, 0, canvas.width, canvas.height);
        paint.globalCompositeOperation = 'source-over';
        // While the photo is still, sleep until the first patch begins fading.
        const delay = oldest + (brief ? briefReveal : hold) - now;
        // A slow fade needs fewer frames. New pointer events bypass this timer.
        const nextUpdate = held ? Math.min(310, delay) : delay;
        wake = setTimeout(schedule, Math.max(24, nextUpdate));
    }

    function brush(event) {
        if (event.pointerType === 'touch' && !root.classList.contains('home-fits')) return;
        if (!event.isPrimary || !photo.complete || !photo.naturalWidth) return;
        const box = canvas.getBoundingClientRect();
        const x = (event.clientX - box.left) * width / box.width;
        const y = (event.clientY - box.top) * height / box.height;
        if (x < 0 || x >= width || y < 0 || y >= height || event.target.closest?.('a, footer')) {
            end();
            return;
        }
        if (!grain) {
            grain = paperTexture();
            pixels = context.createImageData(width, height);
            coverage = new Float32Array(width * height);
            touched = new Float64Array(width * height);
        }
        const now = performance.now();
        const radius = Math.min(63, 150 * width / box.width);
        const point = { x, y, radius, time: now };
        const from = previous && now - previous.time < 140 ? previous : point;
        const steps = Math.max(1, Math.ceil(Math.hypot(x - from.x, y - from.y) / (radius * .24)));
        for (let i = 1; i <= steps; i++) {
            stamp(mix(from.x, x, i / steps), mix(from.y, y, i / steps), radius, now);
        }
        previous = point;
        held = event.buttons ? point : null;
        schedule();
    }

    function end() {
        previous = held = null;
    }

    document.addEventListener('pointerdown', brush);
    document.addEventListener('pointermove', brush);
    document.addEventListener('pointerup', end);
    document.addEventListener('pointercancel', end);
    document.documentElement.addEventListener('pointerleave', end);
    reduced.addEventListener('change', () => { if (grain) schedule(); });
    window.addEventListener('blur', end);
    window.addEventListener('resize', updateViewport);
    window.visualViewport?.addEventListener('resize', updateViewport);
    if (window.ResizeObserver) new ResizeObserver(updateViewport).observe(document.body);
    updateViewport();
}
