'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const test=require('node:test');
const page=fs.readFileSync('index-v117.html','utf8');
const css=fs.readFileSync('uadav-explore-readable-titles.css','utf8');
test('Explorar title styles are loaded last and scoped to Home',()=>{
 assert.match(page, /<link rel="stylesheet" href="\/uadav-explore-readable-titles\.css\?v=20261202-1">/);
 assert.ok(page.indexOf('uadav-explore-readable-titles.css')<page.indexOf('</head><body'));
 assert.match(css, /body\[data-page="index-v117"\] \.card \.meta b/);
 assert.match(css, /-webkit-line-clamp:2/);
 assert.match(css, /white-space:normal/);
});
test('play, favorites and section navigation markup are preserved',()=>{
 assert.ok(page.includes('class="homeCardOpen"'));
 assert.ok(page.includes('class="saveCard"'));
 assert.ok(page.includes('data-home-nav="/en-vivo.html"'));
 assert.ok(page.includes('data-home-nav="/radio.html"'));
 assert.ok(!/pointer-events\s*:\s*none/.test(css));
 assert.ok(!/display\s*:\s*none/.test(css));
});
