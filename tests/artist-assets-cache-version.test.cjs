'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const pages=['artistas.html','artista.html','index-v117.html'];
const files=Object.fromEntries(pages.map(x=>[x,fs.readFileSync(x,'utf8')]));
const sharedDiscoveryPages=['artista.html','artistas.html','biblioteca.html','buscar.html','descubrir.html','index-v117.html'];
test('artist pages reference the same current curated channel and discovery assets',()=>{
 for(const file of pages){
  assert.match(files[file],/\/uadav-popular-artists\.js\?v=20261202-regional-photo1/);
 }
});
test('every public discovery entry point loads the same current script once',()=>{
 const actualPages=fs.readdirSync('.').filter(path=>path.endsWith('.html')&&fs.readFileSync(path,'utf8').includes('/uadav-artist-discovery-v133.js')).sort();
 assert.deepEqual(actualPages,sharedDiscoveryPages);
 for(const file of actualPages){
  const sources=[...fs.readFileSync(file,'utf8').matchAll(/<script\b[^>]*\bsrc=["']([^"']*\/uadav-artist-discovery-v133\.js[^"']*)["']/gi)].map(match=>match[1]);
  assert.deepEqual(sources,['/uadav-artist-discovery-v133.js?v=20261205-canal-local1'],file);
 }
});
test('profile loads current video catalog, directory loads current navigation return state',()=>{
 assert.match(files['artista.html'],/\/uadav-artist-library-v136\.js\?v=20261202-official-cache1/);
 assert.match(files['artistas.html'],/\/uadav-artist-directory-state\.js\?v=20261202-return-region1/);
 assert.match(files['artistas.html'],/\/uadav-artist-prefetch-v1\.js\?v=20261202-prefetch1/);
 assert.match(files['artista.html'],/\/uadav-artist-channel-polish\.css\?v=20261202-channel1/);
});
test('no old URLs remain to reuse stale pre-regional channel assets',()=>{
 for(const content of Object.values(files)){
  assert.doesNotMatch(content,/uadav-popular-artists\.js\?v=202611/);
  assert.doesNotMatch(content,/uadav-artist-discovery-v133\.js\?v=202611/);
 }
 assert.doesNotMatch(files['artista.html'],/uadav-artist-library-v136\.js\?v=202611/);
});
