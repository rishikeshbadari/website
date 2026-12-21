document.addEventListener('DOMContentLoaded', function() {
    var tiles = Array.from(document.querySelectorAll('.screenshot-tile'));
    var lightbox = document.getElementById('photoLightbox');
    var image = document.getElementById('lightboxImg');
    if (!tiles.length || !lightbox || !image) return;

    tiles.forEach(function(tile) {
        var thumbnail = tile.querySelector('img');
        if (thumbnail && thumbnail.dataset.imagePath && window.galleryImageUrl) {
            thumbnail.src = window.galleryImageUrl(thumbnail.dataset.imagePath);
        }
    });

    var close = lightbox.querySelector('.lightbox-close');
    var previous = lightbox.querySelector('.lightbox-prev');
    var next = lightbox.querySelector('.lightbox-next');
    var activeIndex = 0;
    var returnFocus = null;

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
    document.addEventListener('keydown', function(event) {
        if (!lightbox.classList.contains('is-open')) return;
        if (event.key === 'Escape') closeLightbox();
        if (event.key === 'ArrowLeft' && activeIndex > 0) open(activeIndex - 1);
        if (event.key === 'ArrowRight' && activeIndex < tiles.length - 1) open(activeIndex + 1);
        if (event.key === 'Tab') {
            var controls = [close, previous, next].filter(function(button) { return !button.disabled; });
            var current = controls.indexOf(document.activeElement);
            var target = (current + (event.shiftKey ? -1 : 1) + controls.length) % controls.length;
            event.preventDefault();
            controls[target].focus();
        }
    });

    function open(index) {
        if (!lightbox.classList.contains('is-open')) returnFocus = document.activeElement;
        activeIndex = index;
        var thumbnail = tiles[index].querySelector('img');
        image.src = thumbnail.currentSrc || thumbnail.src;
        image.alt = thumbnail.alt;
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
});
