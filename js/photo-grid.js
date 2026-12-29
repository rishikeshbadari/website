import { photos, setPreview } from './preview.js';
import { initLightbox } from './lightbox.js';

export function initGrid() {
    const grid = document.getElementById('photoGrid');
    const pending = new Map();
    const tiles = photos.slice().reverse().map((photo, index) => {
        const tile = document.createElement('button');
        tile.className = 'photo-tile';
        tile.type = 'button';
        tile.dataset.full = photo.src;
        tile.setAttribute('aria-label', 'Open photo ' + (index + 1));

        const img = new Image(photo.width, photo.height);
        img.alt = '';
        img.style.aspectRatio = photo.width + ' / ' + photo.height;
        img.decoding = 'async';
        pending.set(tile, photo);
        tile.append(img);
        return tile;
    });
    grid.append(...tiles);
    initLightbox(tiles);

    // All columns have equal width. Read layout once before writing the row spans.
    function layout() {
        if (!tiles.length || !grid.isConnected) return;
        const styles = getComputedStyle(grid);
        const row = parseFloat(styles.gridAutoRows);
        const gap = parseFloat(styles.rowGap);
        const width = tiles[0].getBoundingClientRect().width;
        for (const tile of tiles) {
            const img = tile.firstElementChild;
            const height = width * img.getAttribute('height') / img.getAttribute('width');
            tile.style.gridRowEnd = 'span ' + Math.ceil((height + gap) / (row + gap));
        }
    }

    layout();
    let lastWidth = grid.getBoundingClientRect().width;
    new ResizeObserver(([entry]) => {
        if (entry.contentRect.width === lastWidth) return;
        lastWidth = entry.contentRect.width;
        layout();
    }).observe(grid);

    // Jumping down the page should bypass the background queue.
    const visible = new IntersectionObserver(entries => {
        for (const entry of entries) {
            if (entry.isIntersecting) loadTile(entry.target, 'high');
        }
    });

    async function loadTile(tile, priority) {
        const photo = pending.get(tile);
        if (!photo) return;
        pending.delete(tile);
        visible.unobserve(tile);
        const image = tile.firstElementChild;
        image.fetchPriority = priority;
        setPreview(image, photo);
        try {
            await image.decode();
        } catch {
            // A failed preview or a source change on resize must not stall the queue.
        }
    }

    async function loadRemaining() {
        for (const tile of pending.keys()) {
            await loadTile(tile, 'low');
        }
    }

    // Measure after layout so the first batch matches the actual screen and scroll position.
    const firstScreen = tiles.filter(tile => {
        const rect = tile.getBoundingClientRect();
        return rect.top < innerHeight && rect.bottom > 0;
    });
    const ready = Promise.all(firstScreen.map(tile => loadTile(tile, 'high')));
    for (const tile of pending.keys()) visible.observe(tile);
    return ready.then(() => {
        if (navigator.connection?.saveData) return;
        // Two workers share the remaining tiles in gallery order.
        loadRemaining();
        loadRemaining();
    });
}
