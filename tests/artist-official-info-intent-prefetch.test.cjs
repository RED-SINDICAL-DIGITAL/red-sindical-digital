'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('uadav-artist-prefetch-v1.js','utf8');
const UC='UCYSJBcJ37dq0TJWTjJJu23Q';
function setup({ref=UC,saveData=false,offline=false,infoId=UC}={}){
 const calls=[],stored=new Map();
 const root={
  UADAV_API_BASE:'https://uadav-api.uadavstream.workers.dev/api/',
  navigator:{connection:{saveData},onLine:!offline},
  UADAVArtistDiscovery:{channelRef:value=>String(value)},
  UADAVPublicCache:{json:async(key,loader)=>{
   if(stored.has(key))return stored.get(key);
   const data=await loader();stored.set(key,data);return data;
  }},
  fetch:async(url)=>{
   calls.push(url);
   const info=url.includes('kind=info');
   return {ok:true,json:async()=>info?{channelId:infoId,nombre:'Canal oficial'}:{channel_id:ref,items:[{id:'video-1'}]}};
  },
  document:{addEventListener(){}},addEventListener(){}
 };
 const ctx={window:root,AbortSignal:{timeout:()=>({})},URL,encodeURIComponent,Promise,setTimeout,clearTimeout,Error,Map,Set,Date};
 vm.runInNewContext(source,ctx);
 return {root,calls,stored};
}
test('official ID warms verified videos and channel info using exact profile cache key',async()=>{
 const {root,calls,stored}=setup();
 assert.equal(await root.UADAVArtistPrefetch.warm(UC),true);
 assert.equal(calls.length,2);
 assert.ok(calls.some(s=>s.endsWith('youtube/channel_library?kind=info&id='+UC)));
 assert.ok(stored.has('https://uadav-api.uadavstream.workers.dev/api/youtube/channel_library?kind=info&id='+UC));
 assert.equal(await root.UADAVArtistPrefetch.warm(UC),false,'one intent cannot repeat warmup');
 assert.equal(calls.length,2);
});
test('wrong channel identity must never be cached',async()=>{
 const {root,stored,calls}=setup({infoId:'UC0000000000000000000000'});
 assert.equal(await root.UADAVArtistPrefetch.warm(UC),true,'video warmup may still succeed');
 assert.equal(calls.length,2);
 assert.equal([...stored.keys()].filter(k=>k.includes('kind=info')).length,0);
});
test('handle cannot prefetch guessed channel identity',async()=>{
 const {root,calls}=setup({ref:'@Masterboy90s'});
 assert.equal(await root.UADAVArtistPrefetch.warm('@Masterboy90s'),true);
 assert.equal(calls.length,1);
 assert.ok(calls[0].includes('kind=videos'));
});
test('save-data and offline entirely disable speculative fetch',async()=>{
 for(const config of [{saveData:true},{offline:true}]){
  const {root,calls}=setup(config);
  assert.equal(await root.UADAVArtistPrefetch.warm(UC),false);
  assert.equal(calls.length,0);
 }
});
test('prefetch stays limited to two intentional channels per visit',async()=>{
 const {root,calls}=setup();
 await root.UADAVArtistPrefetch.warm('UCaaaaaaaaaaaaaaaaaaaaaa');
 await root.UADAVArtistPrefetch.warm('UCbbbbbbbbbbbbbbbbbbbbbb');
 assert.equal(await root.UADAVArtistPrefetch.warm('UCcccccccccccccccccccccc'),false);
 assert.equal(calls.length,4,'third channel must not make requests');
});
