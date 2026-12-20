// Loaded with defer, before the shared lightbox collects its tiles.
(() => {
    const grid = document.getElementById('photoGrid');
    const photos = galleryData.slice().reverse();
    const prefix = grid.dataset.assetPrefix || '';
    const asset = path => window.galleryImageUrl?.(prefix + path) ?? prefix + path;

    const tiles = photos.map((photo, index) => {
        const tile = document.createElement('button');
        tile.className = 'photo-tile';
        tile.type = 'button';
        tile.setAttribute('aria-label', 'Open photo ' + (index + 1));
        tile.dataset.full = asset(photo.src);

        const img = document.createElement('img');
        img.alt = '';
        img.loading = index < 10 ? 'eager' : 'lazy';
        img.decoding = 'async';
        [img.width, img.height] = window.galleryDimensions?.[photo.thumb] || [1, 1];
        img.addEventListener('load', () => {
            // Only relayout if a thumbnail was replaced without rebuilding.
            if (img.naturalWidth === Number(img.getAttribute('width')) &&
                img.naturalHeight === Number(img.getAttribute('height'))) return;
            img.width = img.naturalWidth;
            img.height = img.naturalHeight;
            scheduleLayout();
        }, { once: true });
        img.src = asset(photo.thumb);
        tile.appendChild(img);
        return tile;
    });

    // All columns are the same width. Read geometry once before writing spans.
    function layout() {
        if (!tiles.length) return;
        const styles = getComputedStyle(grid);
        const rowHeight = parseFloat(styles.gridAutoRows);
        const gap = parseFloat(styles.rowGap);
        const width = tiles[0].getBoundingClientRect().width;
        if (!(width > 0 && rowHeight > 0)) return;
        for (const tile of tiles) {
            const img = tile.firstElementChild;
            const height = width * img.getAttribute('height') / img.getAttribute('width');
            const span = Math.ceil((height + gap) / (rowHeight + gap));
            tile.style.gridRowEnd = 'span ' + Math.max(1, span);
        }
    }

    let pending = false;
    function scheduleLayout() {
        if (pending) return;
        pending = true;
        requestAnimationFrame(() => {
            pending = false;
            layout();
        });
    }
    grid.append(...tiles);
    layout();
    if ('ResizeObserver' in window) {
        let previousWidth = grid.getBoundingClientRect().width;
        new ResizeObserver(([entry]) => {
            if (entry.contentRect.width === previousWidth) return;
            previousWidth = entry.contentRect.width;
            scheduleLayout();
        }).observe(grid);
    }
    window.addEventListener('resize', scheduleLayout);
    window.addEventListener('pageshow', scheduleLayout);
})();
