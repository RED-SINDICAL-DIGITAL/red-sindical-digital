const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const css=fs.readFileSync('uadav-artist-presentation.css','utf8');
const html=fs.readFileSync('artista.html','utf8');
test('mobile changes stay scoped to artist and leave player and desktop intact',()=>{
 const start=css.indexOf('/* Mobile-first channel 2026');
 assert(start>=0);
 const block=css.slice(start);
 assert.match(block,/@media screen and \(max-width:700px\)/);
 assert.doesNotMatch(block,/body\[data-page="artistas"\]/);
 assert.doesNotMatch(block,/body\[data-page="app"\]/);
 assert.match(block,/\.main #tab-inicio>\.artist-featured>\.rail/);
 assert.match(block,/display:flex!important/);
});
test('mobile CTAs and presentation remain visible and touch sized',()=>{
 assert.match(css,/\.artist-actions>\.btn\{[\s\S]*?min-height:42px/);
 for(const t of ['id="playArtist"','id="followArtist"','id="shareArtist"','data-tab="about"','class="artist-bio-more"'])assert(html.includes(t),t);
});
test('tile playback and responsive desktop remain as before',()=>{
 assert.match(html,/data-play-index/);
 assert.match(css,/@media \(min-width:1025px\) and \(pointer:fine\)/);
 assert.match(css,/scroll-snap-type:x mandatory/);
});
