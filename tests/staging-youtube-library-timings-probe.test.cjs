'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
async function get(){return import('../scripts/qa-staging-youtube-library-timings.mjs')}
const good='https://uadav-api-staging.example.workers.dev/api/youtube/channel_library?id=UCHdmFPerxgEUdLeDNO2F_NA&kind=videos';
test('staging probe refuses production or different channels',async()=>{
 const {validateStagingUrl}=await get();
 assert.equal(validateStagingUrl(good),good);
 for(const url of [
 'https://uadav-api.example.workers.dev/api/youtube/channel_library?id=UCHdmFPerxgEUdLeDNO2F_NA&kind=videos',
 'https://uadav-api-staging.example.workers.dev/api/youtube/channel_library?id=UC-unrelated&kind=videos',
 'http://uadav-api-staging.example.workers.dev/api/youtube/channel_library?id=UCHdmFPerxgEUdLeDNO2F_NA&kind=videos',
 'https://uadav-api-staging.example.workers.dev/api/youtube/channel_library?id=UCHdmFPerxgEUdLeDNO2F_NA&kind=videos&cursor=foo'
 ])assert.throws(()=>validateStagingUrl(url));
});
test('staging probe distinguishes actual instrumented response from missing diagnostics',async()=>{
 const {sample}=await get();
 const response=async(url,options)=>{
  assert.equal(url,good);
  assert.equal(options.method,'GET');
  return {ok:true,status:200,headers:{get:k=>({'server-timing':'uadav_total;dur=80, uadav_kv;dur=1, uadav_resolution;dur=79','x-uadav-diag-source':'invidious','x-uadav-diag-calls':'1'})[k]||null},text:async()=>JSON.stringify({channel_id:'UCHdmFPerxgEUdLeDNO2F_NA',items:[{id:'abcdefghijk'}]})};
 };
 const goodResult=await sample(response,good);
 assert.equal(goodResult.outcome,'ok');
 assert.equal(goodResult.source,'invidious');
 assert.equal(goodResult.provider_calls,'1');
 assert.equal(goodResult.items,1);
 const noMetrics=await sample(async()=>({ok:true,status:200,headers:{get:()=>null},text:async()=>JSON.stringify({items:[]})}),good);
 assert.equal(noMetrics.outcome,'diagnostics_disabled');
});
