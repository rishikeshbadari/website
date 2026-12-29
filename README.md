# Personal website

A static website with Home and Projects pages. The homepage introduction and
the Pictures project description are written in Markdown and compiled into HTML
before deployment.

## Editing content

- **Homepage introduction:** Edit `content/intro.md`. Use `####` for the greeting
  and a blank line between paragraphs. Markdown links, bold, and italics work
  too. Run `npm run build` to update your local preview. Vercel runs this build
  automatically during deployment. Do not edit the generated introduction in
  `index.html`.
- **Homepage photo:** Home shows a random photo on each visit. The browser
  selects one preview for the display size and pixel density. The introduction
  and navigation are visible while the photo loads. After the first photo
  appears, Home requests gallery previews in display order, two at a time
  at low priority. This is skipped when the browser signals Data Saver.
  The gallery uses the same responsive URLs so it can reuse cached previews.
- **Project list:** Edit the links and summaries in `projects.html`.
- **Project details:** Each project has its own HTML file in `projects/`,
  including `projects/qbreader.html` and `projects/pictures.html`. To add a
  project, create another page there and link to it from `projects.html`. On
  project pages, use root-relative URLs for shared styles and links.
- **Pictures project description:** Edit `content/pictures.md`. Run
  `npm run build` and refresh to preview your changes. Vercel builds it
  automatically during deployment, just like the homepage introduction. Use
  blank lines for paragraphs; links, bold, and italics work too.
- **Gallery loading:** Pictures requests the previews currently on screen
  first. Once those finish, it loads the rest in display order, two at a
  time. Scrolling brings newly visible photos to the front of the queue.
  Data Saver limits requests to photos that come into view.
- **Photo list:** Put JPEGs in `pictures/full/`, append their filenames to
  `data/photo-list.mjs`, then run `npm run build`. Pictures shows the newest
  entries first. Full JPEGs load when a visitor opens the viewer. The build
  creates WebP previews at up to 360, 720, and 1280 pixels wide, and records
  image dimensions and URLs in `data/photos.js`. Replacing a JPEG changes
  its cache key. The older `pictures/thumbs` and `pictures/hero` folders
  are no longer needed for builds or deployment.
- **QBReader screenshots:** The build converts the three PNGs in
  `projects/QuizBowl/` to lossless WebP. Keep the HTML width and height in
  sync with any replacements to reserve space while they load.
- **Appearance:** Edit `css/site.css`.

Run `npm run build` after editing HTML, CSS, JavaScript, Markdown, or photos.
The build bundles the four pages and photo metadata into `data/site.js`.
Direct links serve static HTML. Ordinary internal clicks reuse the loaded
pages and update browser history. Add new pages to the list in
`scripts/build.mjs` to enable this behavior for them.

All pages share `css/site.css`. The old `/pictures.html` URL is redirected to
`projects/pictures.html` by `vercel.json`.

The retired essay drafts remain in `essays/` and `content/essays.md`.
They are no longer built or linked, and `.vercelignore` excludes them from deployments.

## Local Development

Use Node.js 20.3 or newer. Build before serving a fresh checkout. Generated
previews, screenshot copies and the photo manifest are ignored by Git.
Vercel runs the same build on deployment.

```bash
npm ci
npm run build
python3 -m http.server 8000
```

Then open `http://localhost:8000`.
