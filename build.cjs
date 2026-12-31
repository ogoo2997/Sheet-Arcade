'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = name => fs.readFileSync(path.join(__dirname, 'src', name), 'utf8');
const file = path.join(__dirname, 'index.html');
const html = read('shell.html').replace(/\/\*@([\w-]+\.(?:js|css|json))\*\//g, (_, name) => read(name));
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
