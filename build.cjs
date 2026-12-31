'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = name => fs.readFileSync(path.join(__dirname, 'src', name), 'utf8');
const file = path.join(__dirname, 'index.html');
// Keep the tower-defense engine in its own document without a network request.
const td = name => read('td/' + name);
const concat = names => names.map(td).join('\n');
const script = "'use strict';\n" + concat([
  'path.js', 'gems.js', 'forge.js', 'engine.js', 'report.js', 'icons.js',
  'app.js', 'board.js', 'panels.js', 'viewport.js', 'progress.js', 'craft.js', 'atlas.js', 'actions.js'
]);
new vm.Script(script);
const style = concat(['style.css', 'report.css', 'gems.css', 'wide.css', 'progress.css', 'craft.css', 'atlas.css']);
const widget = td('shell.html')
  .replace('/*STYLE*/', () => style)
  .replace('/*SCRIPT*/', () => script);
if (!widget.includes(script) || !widget.includes(style) ||
    widget.match(/<\/?script\b/gi)?.length !== 2) throw new Error('Invalid TD template');
const html = read('shell.html').replace(/\/\*@([\w-]+\.(?:js|css|json))\*\//g, (_, name) =>
  name === 'td.json' ? JSON.stringify(widget).replace(/</g, '\\u003c') : read(name));
if (html.includes('/*@')) throw new Error('Unexpected build marker');
for (const script of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) {
  new vm.Script(script[1]);
}
if (process.argv.includes('--check')) {
  if (fs.readFileSync(file, 'utf8') !== html) throw new Error('Run node build.cjs to update index.html');
  console.log('index.html is up to date');
} else {
  fs.writeFileSync(file, html);
  console.log('Built index.html, ' + Buffer.byteLength(html) + ' bytes');
}
