'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const worker=fs.readFileSync('worker.js','utf8');
const start=worker.indexOf('async function uadavYouTubeLibrary(');
const end=worker.indexOf('\nfunction uadavSecurityConfig(',start);
assert.ok(start>=0&&end>start,'Worker library function must be extractable');
const script=worker.slice(start,end)+'\nglobalThis.library=uadavYouTubeLibrary;';
const CHANNEL='UCHdmFPerxgEUdLeDNO2F_NA';
const staging='https://uadav-api-staging.example.workers.dev/api/youtube/channel_library?id='+CHANNEL+'&kind=videos';
const production='https://uadav-api.example.workers.dev/api/youtube/channel_library?id='+CHANNEL+'&kind=videos';
function runtime(fetcher){
 const sandbox={URL,URLSearchParams,Response,AbortController,AbortSignal,setTimeout,clearTimeout,btoa,atob,fetch:fetcher,console};
 vm.runInNewContext(script,sandbox);
 return sandbox.library;
}
function cacheEnv(value){
 return {UADAV_PERF_DIAGNOSTICS:'staging',UADAV_DB:{get:async()=>value}};
}
test('staging cache hit returns timings, no external request and no-store',async()=>{
 let network=0;
 const library=runtime(async()=>{network++;throw Error('external should not be called')});
 const payload={channel_id:CHANNEL,kind:'videos',items:[{id:'abcdefghijk'}],source:'youtube_api',next_cursor:null};
 const res=await library(new URL(staging),cacheEnv(JSON.stringify(payload)),['https://iv.example'],{});
 assert.equal(res.status,200);
 assert.equal(network,0);
 assert.equal(res.headers.get('X-UADAV-Diag-Source'),'kv');
 assert.equal(res.headers.get('X-UADAV-Diag-Calls'),'0');
 assert.match(res.headers.get('Server-Timing'),/uadav_kv;dur=\d+/);
 assert.equal(res.headers.get('Cache-Control'),'no-store');
 assert.deepEqual(await res.json(),payload);
});
test('production hostname exposes no telemetry even if flag is accidentally set',async()=>{
 const library=runtime(async()=>{throw Error('not expected')});
 const payload={channel_id:CHANNEL,kind:'videos',items:[],next_cursor:null};
 const res=await library(new URL(production),cacheEnv(JSON.stringify(payload)),[],{});
 assert.equal(res.headers.get('Server-Timing'),null);
 assert.equal(res.headers.get('X-UADAV-Diag-Source'),null);
 assert.equal(res.headers.get('Cache-Control'),'public, max-age=60');
});
test('staging cold cache tracks provider calls and reports Invidious source',async()=>{
 const requests=[];
 const library=runtime(async href=>{
  requests.push(href);
  return {ok:true,json:async()=>({videos:[{videoId:'abcdefghijk',title:'Video correcto',author:'Soledad',videoThumbnails:[{url:'https://i.ytimg.com/vi/abcdefghijk/default.jpg'}]}]})};
 });
 const writes=[];
 const env={UADAV_PERF_DIAGNOSTICS:'staging',UADAV_DB:{get:async()=>null,put:async(...args)=>{writes.push(args)}}};
 const res=await library(new URL(staging),env,['https://iv.example'],{});
 const body=await res.json();
 assert.equal(res.status,200);
 assert.equal(body.channel_id,CHANNEL);
 assert.equal(body.source,'invidious');
 assert.equal(body.items.length,1);
 assert.equal(res.headers.get('X-UADAV-Diag-Source'),'invidious');
 assert.equal(res.headers.get('X-UADAV-Diag-Calls'),'1');
 assert.match(res.headers.get('Server-Timing'),/uadav_resolution;dur=\d+/);
 assert.match(res.headers.get('Server-Timing'),/uadav_external_sum;dur=\d+/);
 assert.equal(requests.length,1);
 assert.equal(writes.length,1);
});
