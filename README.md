# FrameForge — 2D Animation Studio

A lightweight, no-build 2D animation editor designed to run on GitHub Pages. It uses plain HTML, CSS and JavaScript; there are no npm dependencies or server requirements.

## Run locally

Open `index.html` in a modern browser, or use VS Code Live Server. The app is static and can be hosted from the repository root with GitHub Pages.

## First-build features

- Import PNG, JPG, WebP and SVG sprites.
- Add rectangle and text layers.
- Add procedural VFX presets: explosion, fire, smoke, sparks, energy and impact.
- Drag objects around the world canvas; adjust position, dimensions, rotation, scale and opacity.
- Independent camera frame with pan and zoom.
- Object and camera keyframes with smooth interpolation (linear, ease-in, ease-out and ease-in-out foundation).
- Timeline with frame ruler, playback, frame stepping and keyframe controls.
- Camera-output preview.
- Local browser autosave and project JSON import/export.

## GitHub Pages setup

1. Create a new public repository named `frameforge-2d` under your GitHub account.
2. Upload the contents of this folder to the repository root (make sure `index.html` is at the root).
3. In **Settings → Pages**, choose **Deploy from a branch**, select `main` and `/ (root)`, then save.
4. Open the Pages URL GitHub shows for the repository.

## Current limitations

This is the first functional foundation. MP4/GIF rendering, multi-select editing, advanced easing curves, true sprite-sheet playback, audio tracks and a full undo/redo history are planned for later iterations. The preview window currently previews the camera output; exporting the project saves editable project data, not a rendered video.
