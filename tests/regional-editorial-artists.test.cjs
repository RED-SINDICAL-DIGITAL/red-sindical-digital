'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const scope={};scope.globalThis=scope;
vm.runInNewContext(fs.readFileSync('uadav-artist-regions.js','utf8'),scope);
vm.runInNewContext(fs.readFileSync('uadav-popular-artists.js','utf8'),scope);
const seed=scope.UADAVPopularArtists,regions=scope.UADAVArtistRegions;
test('six known official channel identities, no UADAV verification or user ownership',()=>{
 const keys=['UCYLNGLIzMhRTi6ZOLjAPSmw','@sodastereo','@abelpintosVEVO','UCN1uKoxszK8mgaMvT4dBAcw','UCHdmFPerxgEUdLeDNO2F_NA','UCCcMBI7rksl75yaARqnJWfQ'];
 const all=seed.merge([]);
 assert.equal(all.length,6);
 for(const ref of keys)assert.ok(all.some(a=>a.canal===ref),'missing '+ref);
 for(const a of all){assert.equal(a.discovered,true);assert.equal(a.editorial_seed,true);assert.notEqual(a.verificado,true);assert.notEqual(a.claimed,true);assert.notEqual(a.self_managed,true);assert.equal(a.youtube_auto_content,true)}
});
test('Santa Fe music can be populated before search, without guessing other origins',()=>{
 const all=seed.merge([]);
 const santaFe=all.filter(a=>regions.matches(a,'Santa Fe'));
 assert.deepEqual(Array.from(santaFe,a=>a.nombre).sort(),['Los Palmeras','Soledad Pastorutti']);
 assert.ok(santaFe.every(a=>/Cumbia|Folklore/.test(a.genre)));
 assert.equal(regions.artistProvince(seed.find('@LaKonga')),'Córdoba');
 assert.equal(regions.artistProvince(seed.find('@sodastereo')),'Ciudad Autónoma de Buenos Aires');
 assert.equal(regions.artistProvince(seed.find('@shakira')),'');
 assert.equal(regions.artistProvince(seed.find('@abelpintosVEVO')),'');
});
test('Admin can disable editorial seeds, and managed catalog entries win against seeded duplicates',()=>{
 const owned={id:'artist-real',nombre:'Los Palmeras',canal:'UCCcMBI7rksl75yaARqnJWfQ',provincia:'Santa Fe',claimed:true};
 const merged=seed.merge([owned]);
 assert.equal(merged.filter(a=>a.nombre==='Los Palmeras').length,1);
 assert.equal(merged.find(a=>a.nombre==='Los Palmeras').id,'artist-real');
 assert.equal(seed.merge([owned],{popular_music_enabled:false}).length,1);
 const hidden={...owned,visible:false};
 const enabled=seed.merge([hidden]);
 assert.equal(enabled.filter(a=>a.nombre==='Los Palmeras').length,0,'hidden channel must not be resurrected by editorial seed');
});
test('source provenance documented for all regional origins',()=>{
 const doc=fs.readFileSync('docs/popular-music-seed.md','utf8');
 for(const text of ['Soledad Pastorutti','Los Palmeras','Córdoba','Santa Fe','Ciudad Autónoma de Buenos Aires','fundacionkonex.org','sodastereo.com'])assert.ok(doc.includes(text),text);
 const cache=fs.readFileSync('uadav-artist-discovery-v133.js','utf8');
 assert.match(cache,/provincia_origen:String\(a\.provincia_origen\|\|''\)/);
});
