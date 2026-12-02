'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),seeds=require('../uadav-popular-artists.js');
test('editorial artist with no actual photo uses placeholder initials until channel metadata arrives',()=>{
 const palmeras=seeds.find('UCCcMBI7rksl75yaARqnJWfQ');
 const soledad=seeds.find('UCHdmFPerxgEUdLeDNO2F_NA');
 for(const row of [palmeras,soledad]){
  assert.equal(row.foto,'');
  assert.equal(row.portada,'');
  assert.equal(row.discovered,true);
  assert.match(row.canal,/^UC/);
 }
 const profile=fs.readFileSync('artista.html','utf8');
 assert.match(profile,/hydrateChannelArtwork\(\)/);
 assert.match(profile,/artist\.foto=candidate/);
 assert.match(profile,/artist-avatar-placeholder/);
});
test('original seeded artwork stays unchanged when already provided',()=>{
 for(const key of ['@shakira','@sodastereo','@abelpintosVEVO','@LaKonga']){
  const item=seeds.find(key)||seeds.merge([]).find(x=>String(x.canal).toLowerCase()===key.toLowerCase());
  assert.ok(item&&item.foto&&item.foto!=='/media-fallback.svg',key);
 }
});
