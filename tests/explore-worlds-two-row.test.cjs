'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const html=fs.readFileSync('index-v117.html','utf8');
const css=fs.readFileSync('uadav-explore-worlds-two-row.css','utf8');
test('all original discovery routes remain available',()=>{
 const block=html.match(/<div id="homeWorldsGrid" class="worlds rail"[\s\S]*?<\/div>/)?.[0];
 assert.ok(block,'worlds rail exists');
 const worlds=[...block.matchAll(/data-world="([^"]+)"/g)].map(x=>x[1]);
 assert.equal(worlds.length,15);
 assert.equal(new Set(worlds).size,worlds.length);
 for(const name of ['music','artists','live','radio','events','jobs','theater','festivals'])
  assert.ok(worlds.includes(name),'missing '+name);
 assert.match(block,/data-home-nav="\/en-vivo\.html"/);
 assert.match(block,/data-home-nav="\/radio\.html"/);
 assert.match(block,/data-home-search="teatro obras espectáculos"/);
});
test('mobile layout shows whole cards and uses an accessible disclosure',()=>{
 assert.match(html,/uadav-explore-worlds-two-row\.css\?v=20261203-lite-1/);
 assert.match(css,/@media\s*\(max-width:700px\)/);
 assert.match(css,/grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
 assert.match(css,/grid-auto-flow:row/);
 assert.match(css,/overflow:visible/);
 assert.match(html,/id="homeWorldsMore"[^>]*aria-controls="homeWorldsGrid"[^>]*aria-expanded="false"/);
 assert.doesNotMatch(css,/pointer-events\s*:\s*none/);
});
