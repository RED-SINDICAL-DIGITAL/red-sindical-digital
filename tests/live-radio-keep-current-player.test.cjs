'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const test=require('node:test');
const app=fs.readFileSync(path.join(__dirname,'..','app.html'),'utf8');
const live=fs.readFileSync(path.join(__dirname,'..','en-vivo.html'),'utf8');
test('invalid radio does not close currently playing media',()=>{
 const fn=app.match(/function playRadio\(r=\{\}\)\{[\s\S]*?\}function?\b/);
 // Bound the extraction to the following event binding if functions are adjacent.
 const block=app.slice(app.indexOf('function playRadio(r={})'),app.indexOf("$('favMedia')?.addEventListener",app.indexOf('function playRadio(r={})')));
 assert.ok(block.startsWith('function playRadio(r={})'));
 assert.ok(block.indexOf("if(!u){toast(")>=0);
 assert.ok(block.indexOf("if(!u){toast(")<block.indexOf('closeContent();'),'radio source must be validated before closing previous media');
 assert.ok(block.includes("ra.play().then("),'radio transport is preserved');
});
test('live radio and videos continue using shell host',()=>{
 assert.ok(live.includes('h.playRadio(radio)'));
 assert.ok(live.includes('host?.playContent'));
 assert.ok(app.includes("d.type==='uadav:radio-play'"));
 assert.ok(app.includes("d.type==='uadav:content-play'"));
});
test('compact presentation remains isolated from player behavior',()=>{
 assert.ok(live.includes('id="uadav-live-compact-20261201"'));
 assert.ok(live.includes('id="liveRadios"'));
 assert.ok(live.includes('id="verified"'));
});
