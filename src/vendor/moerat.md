# Liquid Glass integration

The web app imports the official [Moerat React components](https://github.com/unzoid/liquid-glass/tree/main/packages/liquid-glass) from `@moerat/liquid-glass/react`. The package and React versions are pinned in `package.json` and `package-lock.json`. Run `npm ci` and `npm run build` to regenerate the self-contained page, including the renderer, worker and license notices.

- `src/glass.js` limits `GlassScene` capture to `#studyViews`. The lesson tabs use `GlassSegmented` through a React portal. Search and lesson icon buttons use the scene's `addSurface` API.
- `src/profile/controls.js` uses `GlassSegmented` for language and theme, `GlassSelect` for the source lesson and `GlassMenu` for backup and reset actions. Both lesson and profile preferences use the same `GlassSwitch` rows. The preference roots live outside the scene. The library provides the controls and accessible state, while CSS draws the selection and thumb. Keep the whole panel and its menus free of WebGL surfaces.
- A native modal dialog provides focus containment, Escape and background isolation. Keep popups inside the dialog so they remain interactive in the browser's top layer. The bottom navigation shares its drag handler with language and theme selection.
- `src/styles/preferences.css` sets sizing, theme variables and the solid fallback. Pause guest animation when settings open. Run `node tools/glass.browser.cjs` and `node tools/guest.browser.cjs` to check interaction with and without WebGL.
