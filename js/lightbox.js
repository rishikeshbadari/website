export function initLightbox(tiles) {
    const lightbox = document.getElementById('photoLightbox');
    const image = document.getElementById('lightboxImg');
    if (!tiles.length || !lightbox || !image) return;

    const close = lightbox.querySelector('.lightbox-close');
    const previous = lightbox.querySelector('.lightbox-prev');
    const next = lightbox.querySelector('.lightbox-next');
    let activeIndex = 0;
    let returnFocus = null;

    tiles.forEach(function(tile, index) {
        tile.addEventListener('click', function() { open(index); });
    });
    close.addEventListener('click', closeLightbox);
    previous.addEventListener('click', function() {
        if (activeIndex > 0) open(activeIndex - 1);
    });
    next.addEventListener('click', function() {
        if (activeIndex < tiles.length - 1) open(activeIndex + 1);
    });
    lightbox.addEventListener('click', function(event) {
        if (event.target === lightbox) closeLightbox();
    });
    lightbox.addEventListener('keydown', function(event) {
        if (!lightbox.classList.contains('is-open')) return;
        if (event.key === 'Escape') closeLightbox();
        if (event.key === 'ArrowLeft' && activeIndex > 0) open(activeIndex - 1);
        if (event.key === 'ArrowRight' && activeIndex < tiles.length - 1) open(activeIndex + 1);
        if (event.key === 'Tab') {
            const controls = [close, previous, next].filter(function(button) { return !button.disabled; });
            const current = controls.indexOf(document.activeElement);
            const target = (current + (event.shiftKey ? -1 : 1) + controls.length) % controls.length;
            event.preventDefault();
            controls[target].focus();
        }
    });

    function open(index) {
        if (!lightbox.classList.contains('is-open')) returnFocus = document.activeElement;
        activeIndex = index;
        const thumbnail = tiles[index].querySelector('img');
        image.src = tiles[index].dataset.full || thumbnail.src;
        image.alt = thumbnail.alt || 'Photograph ' + (index + 1) + ' of ' + tiles.length;
        previous.disabled = index === 0;
        next.disabled = index === tiles.length - 1;
        previous.classList.toggle('is-disabled', previous.disabled);
        next.classList.toggle('is-disabled', next.disabled);
        lightbox.classList.add('is-open');
        lightbox.setAttribute('aria-hidden', 'false');
        document.body.classList.add('lightbox-open');
        close.focus();
    }

    function closeLightbox() {
        lightbox.classList.remove('is-open');
        lightbox.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('lightbox-open');
        image.removeAttribute('src');
        if (returnFocus) returnFocus.focus();
    }
}
