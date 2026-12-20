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
})();
