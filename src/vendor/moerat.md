The standalone web build embeds the vanilla API of
[@moerat/liquid-glass](https://moerat.dev/liquid-glass) 0.1.0, including its
render worker. The MIT notice in moerat.LICENSE is included by tools/build.py.
To regenerate moerat.min.js from a temporary directory, run the following
and copy moerat.min.js and node_modules/@moerat/liquid-glass/LICENSE here.

```sh
npm install --ignore-scripts --legacy-peer-deps @moerat/liquid-glass@0.1.0 esbuild@0.28.2
echo 'export { createGlassScene, createLensMachine, lensShapes, lensRoom } from "@moerat/liquid-glass";' > glass.mjs
node_modules/.bin/esbuild glass.mjs --bundle --format=iife --global-name=Moerat --minify --target=es2022 --outfile=moerat.min.js
```
