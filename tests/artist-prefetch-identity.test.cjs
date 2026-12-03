'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('uadav-artist-prefetch-v1.js','utf8');
const html=fs.readFileSync('artistas.html','utf8');
test('prefetch is intent-only, bounded, identity-safe and shares the gallery cache key',async()=>{
 const calls=[],cache=[];
 const root={
  navigator:{onLine:true,connection:{saveData:false}},
  document:{addEventListener(){}},
  addEventListener(){},
  UADAV_API_BASE:'https://qa.api.test/api/',
  UADAVArtistDiscovery:{channelRef:value=>/^UC[A-Za-z0-9_-]{22}$/.test(value)||/^@[\w.-]+$/.test(value)?value:''},
  UADAVPublicCache:{json:async(key,loader,ttl,stale)=>{cache.push({key,ttl,stale});return loader()}},
  fetch:async url=>{calls.push(url);return {ok:true,json:async()=>({kind:'videos',items:[],channel_id:'UCHdmFPerxgEUdLeDNO2F_NA'})}}
 };
 const ctx={window:root,AbortSignal,setTimeout,clearTimeout,URL,console};
 vm.runInNewContext(source,ctx);
 assert.equal(calls.length,0,'no fetch on mount');
 await root.UADAVArtistPrefetch.warm('Soledad Pastorutti');
 assert.equal(calls.length,0,'no guessed channels');
 await root.UADAVArtistPrefetch.warm('UCHdmFPerxgEUdLeDNO2F_NA');
 await root.UADAVArtistPrefetch.warm('UCHdmFPerxgEUdLeDNO2F_NA');
 await root.UADAVArtistPrefetch.warm('@anotherartist');
 await root.UADAVArtistPrefetch.warm('@thirdartist');
 assert.equal(calls.length,3,'max two channels: one identified UC gets videos and verified info; handle gets videos only');
 assert.ok(calls.some(url=>url.includes('youtube/channel_library?kind=info&id=UCHdmFPerxgEUdLeDNO2F_NA')),'identified UC also requests metadata');
 assert.equal(cache[0].key,'https://qa.api.test/api/youtube/channel_library?id=UCHdmFPerxgEUdLeDNO2F_NA&kind=videos');
 assert.equal(cache[0].ttl,300000);
 assert.equal(cache[0].stale,86400000);
});
test('directory keeps existing route, filters and channel identity for hover',()=>{
 assert.match(html,/uadav-artist-prefetch-v1\.js/);
 assert.match(html,/data-channel="\$\{esc\(ref\)\}"/);
 assert.match(html,/UADAVArtistDiscovery\.channelRef\(a\.canal\|\|a\.channel_id/);
 assert.match(html,/id="artistProvince"/);
 assert.match(html,/id="musicGenre"/);
});
