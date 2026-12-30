# FrameForge 2D

FrameForge is a lightweight 2D animation studio that runs directly in the browser. It has no build step, backend, package manager, or external runtime dependencies.

## Use it

Open the published GitHub Pages site, or open `index.html` locally in a modern browser.

- **Draw:** choose Brush, select a colour and size, then draw directly on the large stage.
- **Erase:** choose Eraser and click a brush-stroke layer to remove it.
- **Shapes:** add a rectangle or text from Scene Tools, or use the Rectangle / Ellipse / Line tools in the canvas toolbar.
- **Sprites:** import PNG, JPG, WebP or SVG images. Drag an image onto the stage or import it through Assets.
- **VFX:** open VFX Library and add procedural explosion, fire, smoke, sparks, energy and impact effects.
- **Move:** use Select to drag layers, Camera to move the shot, and Space + drag (or Pan) to move around the world.
- **Camera:** the world is 2600 × 1500; the camera output is 1280 × 720 and can be zoomed independently.
- **Animate:** select a layer, move the playhead, adjust its properties, and add keyframes. The timeline interpolates position, size, rotation, opacity and scale.
- **Preview:** use Preview to see the camera output. Export Project downloads the current camera frame as PNG.
- **Save:** Save downloads a `.frameforge.json` project and keeps an autosave in browser storage. Open imports a saved project.

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| V | Select tool |
| B | Brush |
| E | Eraser |
| C | Camera tool |
| K | Add keyframe |
| Space | Play / pause |
| Delete | Delete selected layer |
| Ctrl/Cmd + S | Save project |

## GitHub Pages

A GitHub Actions workflow is included at `.github/workflows/pages.yml`.

1. Open **Settings → Pages** in this repository.
2. Under **Build and deployment**, choose **GitHub Actions** as the source.
3. The workflow deploys automatically whenever a commit is pushed to `main`.

## Technical notes

The app is plain HTML, CSS and JavaScript. Projects and imported sprites are stored locally in the browser or in the downloaded project file. Nothing is uploaded to a server.
