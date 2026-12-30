'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const html=fs.readFileSync('index-v117.html','utf8');
const css=fs.readFileSync('uadav-explore-worlds-two-row.css','utf8');
test('all original discovery routes remain available',()=>{
 const section=html.split('id="worldsSection"')[1].split('</section>')[0];
 const rails=section.match(/<div class="worlds worlds-(?:primary|secondary) rail"[^>]*>[\s\S]*?<\/div>/g);
 assert.equal(rails.length,2);
 const block=rails.join('');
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
test('two-row mobile design does not change desktop or TV behavior',()=>{
 assert.match(html,/uadav-explore-worlds-two-row\.css\?v=20261202-1/);
 assert.match(css,/@media \(max-width:700px\)/);
 assert.match(css,/grid-template-rows:repeat\(2,minmax\(110px,auto\)\)/);
 assert.match(css,/grid-auto-flow:column/);
 assert.match(css,/overflow-x:auto/);
 assert.doesNotMatch(css,/display\s*:\s*none/);
 assert.doesNotMatch(css,/pointer-events\s*:\s*none/);
});
