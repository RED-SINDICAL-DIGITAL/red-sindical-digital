'use strict';
import test from 'node:test';
import assert from 'node:assert/strict';
import {measure,CHANNEL,ENDPOINT} from '../scripts/qa-artist-video-first-load.mjs';
const header=(obj={})=>({get:key=>obj[key.toLowerCase()]||null});
test('probe measures response headers, full response and exact channel, without writes',async()=>{
 let calls=0;
 const result=await measure(async(url,options)=>{
  calls++;
  assert.equal(url,ENDPOINT);
  assert.equal(options.method,'GET');
  assert.equal(options.cache,'no-store');
  assert.equal(options.redirect,'error');
  return {ok:true,status:200,headers:header({'cf-cache-status':'HIT','server-timing':'cfCacheStatus;desc="HIT"'}),text:async()=>JSON.stringify({channel_id:CHANNEL,kind:'videos',items:[{videoId:'qa'}]})};
 });
 assert.equal(calls,1);
 assert.equal(result.outcome,'ok');
 assert.equal(result.items,1);
 assert.equal(result.channel_matches,true);
 assert.equal(result.cf_cache_status,'HIT');
 assert.ok(result.total_ms>=result.headers_ms);
});
test('probe detects wrong channel and malformed catalogs',async()=>{
 const wrong=await measure(async()=>({ok:true,status:200,headers:header(),text:async()=>JSON.stringify({channel_id:'UC-UNRELATED',items:[]})}));
 assert.equal(wrong.outcome,'wrong_channel');
 const malformed=await measure(async()=>({ok:true,status:200,headers:header(),text:async()=>JSON.stringify({channel_id:CHANNEL,items:null})}));
 assert.equal(malformed.outcome,'invalid_catalog');
});
test('unreachable provider remains reported as unavailable rather than successful',async()=>{
 const unavailable=await measure(async()=>{throw Object.assign(new Error('Failed to connect'),{name:'TimeoutError'})});
 assert.equal(unavailable.outcome,'unavailable');
 assert.equal(unavailable.error,'TimeoutError');
 assert.ok(unavailable.total_ms>=0);
});
