import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setupBrush } from '../js/home-brush.js';

// Drive the real pointer handlers and mask with a virtual clock. No browser,
// network, or nine-second wait is required for the timing checks.
test('brush interpolates touch input, fades locally, and sleeps when dry', t => {
    let now = 0, frame, timer, alpha;
    const events = {};
    const media = { matches: false, addEventListener(type, fn) { events[type] = fn; } };
    const mask = {
        createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
        putImageData(image) { alpha = image.data; },
        clearRect() { alpha = null; },
    };
    const canvas = {
        width: 1600, height: 1060,
        getContext: () => ({ clearRect() {}, drawImage() {} }),
        getBoundingClientRect: () => ({ left: -120, top: 190, width: 840, height: 556.5 }),
    };
    const browser = {
        window: { matchMedia: () => media, addEventListener() {} },
        document: {
            createElement: () => ({ getContext: () => mask }),
            addEventListener(type, fn) { events[type] = fn; },
            documentElement: { addEventListener() {} },
        },
        performance: { now: () => now },
        requestAnimationFrame(fn) { frame = fn; return 1; },
        setTimeout(fn, delay) { timer = { fn, due: now + delay }; return 1; },
        clearTimeout() { timer = null; },
    };
    for (const [key, value] of Object.entries(browser)) {
        const descriptor = Object.getOwnPropertyDescriptor(globalThis, key);
        Object.defineProperty(globalThis, key, { configurable: true, value });
        t.after(() => {
            if (descriptor) Object.defineProperty(globalThis, key, descriptor);
            else delete globalThis[key];
        });
    }
    function tick(time) {
        now = time;
        if (timer && timer.due <= now) timer.fn();
        const draw = frame;
        frame = null;
        draw?.(now);
    }
    function pointer(type, x, link = false) {
        events[type]({ isPrimary: true, buttons: 1, clientX: x, clientY: 460, target: { closest: () => link } });
    }
    const sample = x => alpha?.[4 * (180 * 560 + Math.round((x + 120) / 1.5)) + 3] ?? 0;
    setupBrush(canvas, { complete: true, naturalWidth: 1600 });
    pointer('pointerdown', 30);
    tick(0);
    assert.equal(sample(30), 255);
    assert.equal(sample(335), 0);
    tick(80);
    pointer('pointermove', 335);
    pointer('pointerup', 335);
    tick(80);
    assert.equal(sample(179), 255);
    tick(2080);
    assert.equal(sample(179), 255);
    tick(5580);
    assert.equal(sample(179), 128);
    pointer('pointerdown', 335);
    pointer('pointercancel', 335);
    tick(5590);
    tick(9080);
    assert.equal(sample(30), 0);
    assert.ok(sample(335) > 150);
    tick(14581);
    assert.equal(sample(335), 0);
    assert.ok(!frame && !timer);

    pointer('pointerdown', 40, true);
    assert.ok(!frame, 'links do not paint');
    media.matches = true;
    events.change();
    pointer('pointerdown', 100);
    pointer('pointerup', 100);
    tick(14583);
    assert.equal(sample(100), 255);
    tick(15040);
    assert.ok(!alpha && !frame && !timer, 'reduced motion uses a brief static reveal');
});
