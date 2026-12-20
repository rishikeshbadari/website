// Both project pages use the same controls. Gallery tiles supply a full-size
// URL, while screenshots reuse the image already loaded by the browser.
(() => {
    const tiles = document.querySelectorAll('.photo-tile, .screenshot-tile');
    const lightbox = document.getElementById('photoLightbox');
    if (!tiles.length || !lightbox) return;

    const image = lightbox.querySelector('img');
    const close = lightbox.querySelector('.lightbox-close');
    const previous = lightbox.querySelector('.lightbox-prev');
    const next = lightbox.querySelector('.lightbox-next');
    let activeIndex = 0;
    let opener = null;

    function show(index) {
        const tile = tiles[index];
        if (!tile) return;
        activeIndex = index;
        const thumbnail = tile.querySelector('img');
        image.src = tile.dataset.full || thumbnail.currentSrc || thumbnail.src;
        image.alt = thumbnail.alt || 'Photograph ' + (index + 1) + ' of ' + tiles.length;
        if (!opener) {
            opener = tile;
            lightbox.classList.add('is-open');
            lightbox.setAttribute('aria-hidden', 'false');
            document.body.classList.add('lightbox-open');
            close.focus();
        } else if ((index === 0 && document.activeElement === previous) ||
                   (index === tiles.length - 1 && document.activeElement === next)) {
            // Move focus before disabling the control that currently owns it.
            close.focus();
        }
        previous.disabled = index === 0;
        next.disabled = index === tiles.length - 1;
    }

    function dismiss() {
        lightbox.classList.remove('is-open');
        document.body.classList.remove('lightbox-open');
        image.removeAttribute('src');
        opener.focus({ preventScroll: true });
        opener = null;
        lightbox.setAttribute('aria-hidden', 'true');
    }

    tiles.forEach((tile, index) => tile.addEventListener('click', () => show(index)));
    close.addEventListener('click', dismiss);
    previous.addEventListener('click', () => show(activeIndex - 1));
    next.addEventListener('click', () => show(activeIndex + 1));
    lightbox.addEventListener('click', event => {
        if (event.target === lightbox) dismiss();
    });
    document.addEventListener('keydown', event => {
        if (!opener) return;
        if (event.key === 'Escape') dismiss();
        if (event.key === 'ArrowLeft') show(activeIndex - 1);
        if (event.key === 'ArrowRight') show(activeIndex + 1);
        if (event.key === 'Tab') {
            const controls = [close, previous, next].filter(button => !button.disabled);
            const current = controls.indexOf(document.activeElement);
            const target = (current + (event.shiftKey ? -1 : 1) + controls.length) % controls.length;
            event.preventDefault();
            controls[target].focus();
        }
    });
})();
