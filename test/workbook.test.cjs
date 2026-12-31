'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('offline workbook contains a complete, parseable TD page inside a single script string', () => {
  const html = read('index.html');
  const embedded = html.match(/^const tdDocument=(.+);$/m);
  assert.ok(embedded);
  assert.ok(!embedded[1].includes('<'));
  const td = JSON.parse(embedded[1]);
  assert.ok(td.includes('id="mapPicker"'));
  assert.ok(td.includes('id="board"'));
  const scripts = [...td.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.equal(scripts.length, 1);
  new vm.Script(scripts[0][1]);
  assert.doesNotMatch(html + td, /<script[^>]+\bsrc=|<link[^>]+href="https?:/i);
});

// A delayed load models leaving the worksheet during the first frame navigation.
function workbook() {
  const events = [], frames = [], classes = new Set();
  const body = {
    classList: {add: s => classes.add(s), remove: s => classes.delete(s)},
    appendChild(frame) { frames.push(frame); }
  };
  const context = {
    window: {}, report: true, tdDocument: 'TD',
    document: {
      body,
      createElement(tag) {
        assert.equal(tag, 'iframe');
        return {
          contentWindow: {focus() {}},
          addEventListener(name, fn) { this[name] = fn; },
          remove() { frames.splice(frames.indexOf(this), 1); }
        };
      }
    },
    ledger: {sheet: (n, raw) => events.push(['sheet', n, raw])},
    switchReport: on => {context.report = on;},
    dialog: title => events.push(['error', title])
  };
  vm.runInNewContext(read('src/workbook.js'), context);
  function ready() {
    const frame = frames[0];
    frame.contentWindow.tdSheet = {
      sleep() { events.push(['sleep']); },
      wake(raw) { events.push(['wake', raw]); }
    };
    frame.load();
  }
  return {hub:context.window.sheetHub, frames, classes, events, ready};
}

test('switching away pauses TD before showing the destination, and reuses the frame', () => {
  const {hub, frames, events, ready, classes} = workbook();
  assert.equal(frames.length, 0);
  hub.open(true);
  ready();
  assert.equal(frames[0].srcdoc, 'TD');
  hub.leave(0);
  assert.ok(!classes.has('tdActive'));
  assert.ok(hub.resume(false));
  hub.leave(2, true);
  assert.equal(frames.length, 1);
  assert.deepEqual(events, [
    ['wake', true], ['sleep'], ['sheet', 0, false],
    ['wake', false], ['sleep'], ['sheet', 2, true]
  ]);
  assert.equal(hub.resume(true), false);
});

test('loading a hidden TD sheet does not start it or steal focus', () => {
  const {hub, events, ready} = workbook();
  hub.open();
  hub.leave(0);
  ready();
  assert.deepEqual(events, [['sheet', 0, false]]);
  hub.forget();
  assert.equal(hub.resume(false), false);
  hub.open();
  hub.open();
  assert.deepEqual(events.at(-1), ['wake', false]);
  assert.equal(events.length, 2);
});

test('failed TD initialization returns to the overview and permits a retry', () => {
  const {hub, frames, events, classes, ready} = workbook();
  hub.open();
  frames[0].load();
  assert.equal(hub.active(), false);
  assert.ok(!classes.has('tdActive'));
  assert.equal(frames.length, 0);
  assert.equal(events[0][0], 'error');
  hub.open();
  ready();
  assert.deepEqual(events.at(-1), ['wake', false]);
});
