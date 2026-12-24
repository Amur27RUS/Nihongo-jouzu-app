# Liquid Glass integration

The web app imports the official [Moerat React components](https://github.com/unzoid/liquid-glass/tree/main/packages/liquid-glass) from `@moerat/liquid-glass/react`. The package and React versions are pinned in `package.json` and `package-lock.json`. Run `npm ci` and `npm run build` to regenerate the self-contained page, including the renderer, worker and license notices.

- `src/glass.js` mounts one `GlassScene` for the whole app. React portals put the controls in the existing DOM. `GlassSegmented` handles lesson tabs. Existing search, icon buttons and the settings surface use the scene's `addSurface` API.
- `src/profile/controls.js` uses `GlassSegmented` for language and theme, `GlassSelect` for the source lesson and `GlassMenu` for backup and reset actions. Both lesson and profile preferences use the same `GlassSwitch` rows.
- A native modal dialog provides focus containment, Escape and background isolation. Keep popups inside the dialog so they remain interactive in the browser's top layer. The bottom navigation stays flat and uses its own drag handler.
- `src/styles/preferences.css` sets sizing, theme variables and the solid fallback. Exclude the rotating guest scene from backdrop capture. Run `node tools/glass.browser.cjs` and `node tools/guest.browser.cjs` to check interaction with and without WebGL.
