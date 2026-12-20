import { setupBrush } from './home-brush.js';

function start() {
    const canvas = document.getElementById('homeSketch');
    const pen = canvas?.getContext('2d');
    if (!pen) return;

    function prepare([path, width, opacity, pressure]) {
        const curve = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        curve.setAttribute('d', path);
        const length = curve.getTotalLength();
        return {
            curve, width, opacity, pressure, length,
            steps: Math.max(5, Math.ceil(length / 1.8)),
            duration: Math.pow(length, .77) + 3,
        };
    }

    function draw({ width, height, strokes, transform = [2, 0, 0, 2, 0, 0] }) {
        const art = canvas.parentElement;
        art.style.setProperty('--art-ratio', width / height);
        canvas.width = width * 2;
        canvas.height = height * 2;
        // Hand-drawn sketches can supply an alignment correction for the photo.
        pen.setTransform(...transform);
        pen.strokeStyle = '#26231d';
        pen.lineCap = 'round';
        const paths = strokes.map(prepare);
        const total = paths.reduce((sum, path) => sum + path.duration, 0);
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
        let start, previous;
        let cursor = 0, step = 0, elapsed = 0;

        // Load the brush at the start of each gesture and lift it at the tip.
        function advance(path) {
            const t = step / path.steps;
            const distance = t * path.length;
            const point = path.curve.getPointAtLength(distance);
            const taper = Math.sin(Math.PI * t ** (path.pressure + .45)) ** .56;
            const texture = Math.sin(distance * .09 + cursor) * .38 + Math.sin(distance * .31) * .14;
            const radius = path.width * (.12 + .88 * taper) * (.94 + .1 * Math.sin(cursor + t * 9));
            const x = point.x + texture, y = point.y - texture;
            if (step > 0) {
                pen.globalAlpha = path.opacity;
                pen.lineWidth = (previous.radius + radius) / 2;
                pen.beginPath();
                pen.moveTo(previous.x, previous.y);
                pen.lineTo(x, y);
                pen.stroke();
            }
            previous = { x, y, radius };
            step++;
        }

        function frame(now) {
            start ??= now;
            const progress = reduced.matches ? 1 : Math.min(1, (now - start) / 5300);
            while (cursor < paths.length) {
                const path = paths[cursor];
                const fraction = (total * progress - elapsed) / path.duration;
                const end = progress === 1 ? path.steps : Math.min(path.steps, fraction * path.steps);
                while (step <= end) advance(path);
                if (step <= path.steps) break;
                elapsed += path.duration;
                step = 0;
                cursor++;
            }
            if (cursor < paths.length) requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
        const reveal = document.getElementById('homeReveal');
        reveal.width = canvas.width;
        reveal.height = canvas.height;
        setupBrush(reveal, art.querySelector('img'));
    }

    fetch(document.getElementById('homeDrawing').href)
        .then(response => {
            if (!response.ok) throw new Error(response.statusText);
            return response.json();
        })
        .then(draw)
        .catch(error => console.warn('Could not load the bridge drawing', error));
}

start();
