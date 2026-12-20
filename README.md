# Personal website

A static website with Home and Projects pages. The homepage introduction and
the Pictures project description are written in Markdown and compiled into HTML
before deployment.

## Editing content

- **Homepage introduction:** Leave `content/intro.md` empty for the drawing-only
  homepage. To add text, use `#` for the greeting
  and a blank line between paragraphs. Markdown links, bold, and italics work
  too. Run `npm run build` to update your local preview. Vercel runs this build
  automatically during deployment. Do not edit the generated introduction in
  `index.html`.
- **Homepage sketch:** Home draws the Golden Gate Bridge (`000075710027`) over 5.3 seconds.
  Move the pointer, tap, or swipe in any direction to brush the photo into view.
  Home reserves one-finger gestures for drawing while it fits on screen.
  Pinch zoom and taller content restore normal panning.
  Each stroke holds for two seconds and fades over seven. Reduced motion
  skips the opening animation and uses a brief, static reveal.
  Only Home loads the drawing and interactive photo reveal.
- **Adding drawings:** Run `npm run sketches` to generate brush strokes for
  the JPEGs in `pictures/thumbs/`. It caches drafts in `data/sketches/generated/`
  and never overwrites drawings in `data/sketches/`. Use a new filename
  when replacing a published photo. To use a draft, copy its JSON up one
  directory, add a matching JPEG in `pictures/hero/`, and update the
  `homeDrawing` link, image source, and accessible description in `index.html`.
  Check that the photo and drawing have the same crop. The two older
  800 × 590 illustrations were composed from square originals and would
  need matching crops before use with the brush.
  A drawing can include a six-number canvas `transform` for fine alignment
  at twice the thumbnail resolution. Commit the selected JSON with the photo.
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

Use Node.js 20 or newer. Install dependencies, build, test and serve locally.

```bash
npm ci
npm run build
npm test
python3 -m http.server 8000
```

Then open `http://localhost:8000`. Rebuild after editing scripts, styles,
or artwork so the versioned asset URLs in the HTML stay current. Commit
the rebuilt pages and gallery dimensions with your changes.
