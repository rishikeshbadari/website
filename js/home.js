import { photos, setPreview } from './preview.js';

let nextImage;
let galleryStarted = false;

export function prepareHome() {
    if (nextImage || !photos.length || navigator.connection?.saveData) return;
    nextImage = createPhoto('low');
}

function createPhoto(priority) {
    const image = new Image();
    image.id = 'homePhotoImage';
    image.alt = 'A photograph from my Pictures gallery';
    image.fetchPriority = priority;
    image.decoding = 'async';
    const photo = photos[Math.floor(Math.random() * photos.length)];
    const width = Math.min(944, Math.ceil(400 * photo.width / photo.height));
    image.addEventListener('error', () => image.removeAttribute('srcset'), { once: true });
    setPreview(image, photo, 'min(' + width + 'px, calc(100vw - 44px))');
    return image;
}

export function showHome() {
    const slot = document.getElementById('homePhotoImage');
    if (!photos.length) {
        slot.parentElement.hidden = true;
        return;
    }
    const image = nextImage || createPhoto('high');
    nextImage = null;
    image.fetchPriority = 'high';
    slot.replaceWith(image);
    image.decode().then(() => {
        requestAnimationFrame(() => requestAnimationFrame(warmGallery));
    }).catch(() => {
        // Resizing can interrupt decoding even though the image still loads.
        if (image.complete) warmGallery();
        else image.addEventListener('load', warmGallery, { once: true });
    });
}

export function warmGallery() {
    if (galleryStarted || navigator.connection?.saveData) return;
    galleryStarted = true;
    let remaining = photos.length;
    function next() {
        if (!remaining || document.getElementById('photoGrid')) return;
        const preview = new Image();
        preview.fetchPriority = 'low';
        preview.decoding = 'async';
        preview.onload = preview.onerror = next;
        setPreview(preview, photos[--remaining]);
    }
    next();
    next();
}
