'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const html=fs.readFileSync('artista.html','utf8');
test('channel video callback repaints only for newly discovered content',()=>{
 assert.match(html,/onVideos:items=>\{const y=window\.scrollY;/);
 assert.match(html,/const previousCount=content\.length;addUnique\(content,items\);if\(content\.length===previousCount\)return;render\(\)/);
 assert.match(html,/requestAnimationFrame\(\(\)=>\{/);
 assert.match(html,/window\.scrollTo\(\{top:y,behavior:'instant'\}\)/);
});
test('first featured thumbnails and existing library integration survive',()=>{
 assert.match(html,/loading="\$\{priority\?'eager':'lazy'\}"/);
 assert.match(html,/window\.UADAVArtistLibrary\?\.mount/);
 assert.match(html,/channelReference\(artist\)/);
});
