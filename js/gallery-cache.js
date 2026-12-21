// Give gallery requests a browser-cache namespace scoped to this tab's session.
// A reload gets a new namespace so even a hard refresh fetches the images again.
(function() {
    var key = 'galleryCacheSession';
    var navigation = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
    var session = null;
    try {
        session = sessionStorage.getItem(key);
        if (!session || (navigation && navigation.type === 'reload')) {
            session = Date.now().toString(36) + Math.random().toString(36).slice(2);
            sessionStorage.setItem(key, session);
        }
    } catch (error) {
        session = Date.now().toString(36) + Math.random().toString(36).slice(2);
    }

    window.galleryImageUrl = function(path) {
        return path + (path.indexOf('?') === -1 ? '?' : '&') + 'session=' + encodeURIComponent(session);
    };

    window.preloadGalleryImages = function(prefix, photos) {
        var paths = [];
        photos.forEach(function(photo) {
            paths.push(prefix + photo.thumb);
            paths.push(prefix + photo.src);
            if (photo.hero) paths.push(prefix + photo.hero);
        });
        var cursor = 0;
        function loadNext() {
            if (cursor >= paths.length) return;
            var image = new Image();
            image.decoding = 'async';
            image.onload = image.onerror = loadNext;
            image.src = window.galleryImageUrl(paths[cursor++]);
        }
        // Keep the network busy without opening one request for every photo at once.
        for (var i = 0; i < 6; i++) loadNext();
    };
})();
