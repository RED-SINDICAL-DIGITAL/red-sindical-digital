const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const html=fs.readFileSync('artista.html','utf8');
const css=fs.readFileSync('uadav-artist-presentation.css','utf8');
test('featured layout is explicitly scoped to one artist section',()=>{
 assert.match(html,/const featured=title==='Contenido destacado'/);
 assert.match(html,/artist-featured/);
 assert.match(html,/data-feature-count/);
 assert.match(css,/#tab-inicio>\.artist-featured>\.rail/);
});
test('desktop layout uses grid without touching mobile and TV carousels',()=>{
 assert.match(css,/@media \(min-width:1025px\) and \(pointer:fine\)/);
 assert.match(css,/grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
 assert.match(css,/data-feature-count="1"/);
 assert.match(css,/data-feature-count="2"/);
 assert.match(css,/@media \(max-width:1024px\)/);
 assert.doesNotMatch(css,/body\.tv-mode #tab-inicio>/);
});
test('media playback event contract remains present',()=>{
 assert.match(html,/data-play-index/);
 assert.match(html,/function tile\(/);
 assert.match(html,/function section\(/);
});
