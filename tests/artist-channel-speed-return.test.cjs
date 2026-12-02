'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const state=require('../uadav-artist-directory-state.js');
const profile=fs.readFileSync('artista.html','utf8');
const library=fs.readFileSync('uadav-artist-library-v136.js','utf8');
test('back route keeps explicit province and genre through restore',()=>{
 const route='/artistas.html?cat=musica&genero=Rock&provincia=Santa+Fe&modo=artista';
 assert.equal(state.route(route),route);
 const memory=new Map(),storage={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
 assert.equal(state.save(storage,route,{anchor:'/artista.html?channel=%40test',offset:20,y:130,shown:60},100),true);
 assert.equal(state.take(storage,route,200).anchor,'/artista.html?channel=%40test');
 assert.match(profile,/\['q','cat','genero','provincia','modo'\]/);
 assert.match(profile,/u\.searchParams\.get\('provincia'\)\.length>80/);
});
test('YouTube Music @handle and UC ID supported without scraping channel name',()=>{
 assert.match(profile,/music\.youtube\.com/);
 assert.match(library,/music\.youtube\.com/);
 assert.match(profile,/UADAVArtistDiscovery\.channelRef\(channelQuery\)/);
 assert.match(library,/youtube\/channel_library\?id=/);
 assert.doesNotMatch(library,/youtube\/search\?q=/);
});
test('a failed response never merges videos from a different name-match channel',()=>{
 assert.doesNotMatch(library,/related_search:true/);
 assert.match(library,/kind==='videos'&&!cursor\?86400000:0/);
 assert.match(library,/validateLibraryPage\(d,kind,cursor,ref\)/);
 assert.match(profile,/hydrateChannelArtwork\(\)/);
 assert.match(profile,/info\?\.channelId!==ref/);
 assert.match(profile,/\.googleusercontent\.com/);
});
