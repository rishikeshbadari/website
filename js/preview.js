import manifest from '../data/photos.js';

// Expand shared paths once instead of sending each URL for every image size.
export const photos = manifest.map(({ filename, version, width, height, variants }) => ({
    width,
    height,
    src: '/pictures/full/' + encodeURIComponent(filename) + '?v=' + version,
    srcset: variants.map(size => '/assets/photos/' + version + '-' + size + '.webp ' + size + 'w').join(', '),
}));

// Match the gallery columns so Home warms the exact URLs Pictures will use.
const gallerySizes = '(max-width: 600px) calc((100vw - 54px) / 2), (max-width: 1000px) calc((100vw - 80px) / 3), 307px';

export function setPreview(image, photo, sizes = gallerySizes) {
    image.sizes = sizes;
    image.srcset = photo.srcset;
    image.src = photo.src;
}
