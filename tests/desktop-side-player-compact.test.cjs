'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const app=fs.readFileSync('app.html','utf8');
const css=fs.readFileSync('uadav-desktop-player-compact.css','utf8');
test('desktop override is loaded last and remains isolated',()=>{
 assert.ok(app.includes('/uadav-desktop-player-compact.css?v=20261201-desktop-side1'));
 assert.ok(app.indexOf('/uadav-desktop-player-compact.css')<app.indexOf('</head><body'));
 assert.match(css,/@media\s*\(min-width:1100px\)\s*and\s*\(max-width:1799px\)/);
 assert.match(css,/:not\(\.uadav-tv-mode\):not\(\.player-theater\)/);
});
test('browser and dock reserve matching space without hiding controls',()=>{
 assert.match(css,/margin-right:322px!important/);
 assert.match(css,/width:292px!important/);
 assert.ok(css.includes('#mediaDock.active:is(.expanded,.mini)'));
 assert.ok(css.includes('#radioNowSide'));
 assert.ok(!/\bdisplay\s*:\s*none\b/.test(css),'controls must remain available');
 assert.ok(!/pointer-events\s*:\s*none/.test(css),'real playback interaction must remain available');
});
