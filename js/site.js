import { prepareHome, showHome, warmGallery } from './home.js';
import { initGrid } from './photo-grid.js';
import { initLightbox } from './lightbox.js';
import pages from '../data/pages.js';

// Keep each visited page's live elements, including loaded images and the grid.
const views = new Map();
function route(path) {
    if (path === '/index.html') return '/';
    if (path === '/projects') return '/projects.html';
    return path;
}

let current = route(location.pathname);
function show(path, fromHistory = false) {
    const page = pages[path];
    if (!page) return;
    const firstVisit = !views.has(path);
    if (path !== current) {
        document.querySelector('.is-open .lightbox-close')?.click();
        document.body.classList.remove('lightbox-open');
        if (firstVisit) {
            const template = document.createElement('template');
            template.innerHTML = page.body;
            views.set(path, [...template.content.children]);
        }
        document.body.replaceChildren(...views.get(path));
        document.title = page.title;
        document.querySelector('meta[name="description"]').content = page.description;
        document.querySelector('meta[property="og:title"]').content = page.title;
        document.querySelector('meta[property="og:description"]').content = page.description;
        current = path;
        if (!fromHistory) {
            window.scrollTo(0, 0);
            const main = document.querySelector('main');
            main.tabIndex = -1;
            main.focus({ preventScroll: true });
        }
    } else if (firstVisit) {
        views.set(path, [...document.body.children]);
    }

    if (path === '/') {
        if (firstVisit || !fromHistory) showHome();
    } else {
        if (firstVisit && path === '/projects/pictures.html') {
            initGrid().then(() => {
                if (current !== '/') prepareHome();
            });
            return;
        }
        if (firstVisit && path === '/projects/qbreader.html') {
            initLightbox(document.querySelectorAll('.screenshot-tile'));
        }
        if (path === '/projects.html' && !views.has('/projects/pictures.html')) warmGallery();
        prepareHome();
    }
}

show(current);
document.addEventListener('click', event => {
    const link = event.target.closest('a[href]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey ||
        event.ctrlKey || event.shiftKey || event.altKey || link.target || link.hasAttribute('download')) return;
    const url = new URL(link.href);
    const path = route(url.pathname);
    if (url.origin !== location.origin || url.search || url.hash || !pages[path]) return;
    event.preventDefault();
    if (path !== current) history.pushState(null, '', url);
    else window.scrollTo(0, 0);
    show(path);
});

window.addEventListener('popstate', () => {
    const path = route(location.pathname);
    if (path !== current) show(path, true);
});
