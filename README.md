# A Christmas in Light 🎄

An interactive Christmas greeting by Mahmoud Najmeh, built with HTML, CSS and JavaScript.

## Experience

- Procedural 3D particle tree rendered on HTML Canvas
- Animated snowfall, luminous ornaments and three color palettes
- Drag-to-orbit camera, zoom, reset and animation controls
- Fullscreen mode where supported
- Downloadable 1920 × 1080 PNG Christmas card
- Responsive layout and reduced-motion preference support

## Run locally

Open `index.html` in a browser, or serve this directory:

```bash
python -m http.server 8000
```

Open `http://localhost:8000`.

## Deploy with GitHub Pages

1. Create a public GitHub repository named `christmas-2026`.
2. Extract the archive and push all files, including the hidden `.github` directory and `.nojekyll`, to the root of its `main` branch.
3. In the repository, open **Settings → Pages**.
4. Under **Build and deployment**, select **GitHub Actions** as the source.
5. In **Actions**, run **Deploy Christmas 2026 to GitHub Pages** if it has not started automatically.

After the workflow succeeds, GitHub Pages displays the published URL.

For a repository owned by `mahmoudnajmeh` and named `christmas-2026`, the expected address is:

https://mahmoudnajmeh.github.io/christmas-2026/

The project has no package installation, backend, external services, API keys, or third-party fonts. All visual rendering runs directly in the visitor's browser.
