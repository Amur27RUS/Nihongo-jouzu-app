const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../ios/NihongoJouzu/Haptics.js'), 'utf8');
function setup() {
  const messages = [];
  const context = {
    navigator: {},
    document: { visibilityState: 'visible' },
    window: {
      webkit: { messageHandlers: { nihongoHaptics: { postMessage: (x) => messages.push(x) } } },
    },
  };
  vm.runInNewContext(source, context);
  return { context, messages, buzz: context.navigator.vibrate };
}
test('existing lesson vibrations map to native selection, success and error', () => {
  const { buzz, messages } = setup();
  [8, 12, 15, [30, 40, 30], [40, 40, 40]].forEach((x) => assert.equal(buzz(x), true));
  assert.deepEqual(messages, ['selection', 'selection', 'success', 'error', 'error']);
});
test('background pages and cancellation do not trigger haptics', () => {
  const { context, buzz, messages } = setup();
  [0, [], [0], -1, NaN, 'success', [1, -1]].forEach((x) => assert.equal(buzz(x), false));
  context.document.visibilityState = 'hidden';
  assert.equal(buzz(15), false);
  assert.deepEqual(messages, []);
});
test('missing native bridge does not interrupt a lesson', () => {
  const { context, buzz } = setup();
  delete context.window.webkit;
  assert.equal(buzz(15), false);
});
