# Personal website

A static website with Home and Projects pages. The homepage introduction and
the Pictures project description are written in Markdown and compiled into HTML
before deployment.

## Editing content

- **Homepage introduction:** Edit `content/intro.md`. Use `#` for the greeting
  and a blank line between paragraphs. Markdown links, bold, and italics work
  too. Run `npm run build` to update your local preview. Vercel runs this build
  automatically during deployment. Do not edit the generated introduction in
  `index.html`.
- **Homepage photo:** `js/home-photo.js` randomly chooses one photo from
  `data/gallery-data.js` on each page load. It first displays a small preview,
  then replaces it with the full-quality original in the background, without
  cropping or a slideshow. The homepage reveals its content once the preview
  has loaded and decoded, rather than waiting for the large original.
  A failed request or a 15-second timeout reveals the page anyway. This does
  not affect asynchronous image loading on Pictures.
- **Project list:** Edit the links and summaries in `projects.html`.
- **Project details:** Each project has its own HTML file in `projects/`,
  including `projects/qbreader.html` and `projects/pictures.html`. To add a
  project, create another page there and link to it from `projects.html`. On
  project pages, shared styles and navigation use `../` to reach the site root.
- **Pictures project description:** Edit `content/pictures.md`. Run
  `npm run build` and refresh to preview your changes. Vercel builds it
  automatically during deployment, just like the homepage introduction. Use
  blank lines for paragraphs; links, bold, and italics work too.
- **Photo list:** Edit `data/gallery-data.js`. Images are in `pictures/thumbs`
  and `pictures/full`. After adding thumbnails, run `npm run build` to update
  `data/gallery-dimensions.js`. These dimensions keep the gallery layout stable
  while photos load asynchronously. Before committing new full-size photos,
  run `python3 scripts/optimize-full-photos.py` (needs Pillow). It resizes
  them to at most 2560 px on the long edge and re-encodes them at JPEG quality
  90, which is visually the same but several times smaller. Photos it has
  already optimized are left alone.
- **Appearance:** Edit `css/site.css`.

All pages share `css/site.css`. The old `/pictures.html` URL is redirected to
`projects/pictures.html` by `vercel.json`.

The retired essay drafts remain in `essays/` and `content/essays.md`.
They are no longer built or linked, and `.vercelignore` excludes them from deployments.

## Local Development

Use Node.js 20 or newer. Install the build dependency once, then build and serve:

```bash
npm install
npm run build
python3 -m http.server 8000
```

Then open `http://localhost:8000`.
