const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildSync } = require('esbuild');

test('Browser modules have no circular dependencies and core never imports a screen', () => {
  const { inputs } = buildSync({
    entryPoints: ['src/app.js'],
    bundle: true,
    metafile: true,
    write: false,
  }).metafile;
  const visited = new Set();
  function visit(file, stack) {
    assert.ok(!stack.includes(file), [...stack, file].join(' -> '));
    if (visited.has(file)) return;
    visited.add(file);
    for (const dependency of inputs[file].imports) {
      if (file.startsWith('src/core/'))
        assert.ok(dependency.path.startsWith('src/core/'), file + ' -> ' + dependency.path);
      // Third-party packages can lazy-load their own modules in a cycle.
      if (!dependency.path.startsWith('node_modules/')) visit(dependency.path, [...stack, file]);
    }
  }
  visit('src/app.js', []);
});

test('Every app stylesheet is reachable from the CSS entry point', () => {
  const { inputs } = buildSync({
    entryPoints: ['src/styles/main.css'],
    bundle: true,
    metafile: true,
    write: false,
  }).metafile;
  const styles = require('node:fs')
    .readdirSync('src/styles')
    .filter((file) => file.endsWith('.css'));
  for (const file of styles) assert.ok(inputs['src/styles/' + file], file + ' is missing from main.css');
});
