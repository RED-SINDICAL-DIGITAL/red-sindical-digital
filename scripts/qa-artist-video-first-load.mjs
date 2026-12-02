'use strict';
import {performance} from 'node:perf_hooks';
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

export const CHANNEL='UCHdmFPerxgEUdLeDNO2F_NA';
export const ENDPOINT='https://uadav-api.uadavstream.workers.dev/api/youtube/channel_library?id='+CHANNEL+'&kind=videos';
export async function measure(fetcher,url=ENDPOINT){
 const started=performance.now();
 const result={kind:'artist-video-first-load',timestamp:new Date().toISOString(),channel:CHANNEL,source:'public GET',outcome:'unavailable'};
 try{
  const target=new URL(url);
  if(target.protocol!=='https:'||target.origin!=='https://uadav-api.uadavstream.workers.dev'||target.pathname!=='/api/youtube/channel_library'||target.searchParams.get('kind')!=='videos'||target.searchParams.get('id')!==CHANNEL)throw Error('Disallowed endpoint');
  const response=await fetcher(url,{method:'GET',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(14000),headers:{accept:'application/json'}});
  result.headers_ms=Math.round(performance.now()-started);
  result.http_status=response.status;
  result.cf_cache_status=response.headers?.get('cf-cache-status')||null;
  result.server_timing=response.headers?.get('server-timing')||null;
  const raw=await response.text();
  result.total_ms=Math.round(performance.now()-started);
  result.bytes=Buffer.byteLength(raw);
  if(!response.ok){result.outcome='http_error';return result}
  let data;try{data=JSON.parse(raw)}catch{result.outcome='invalid_json';return result}
  const items=Array.isArray(data?.items)?data.items:null;
  result.items=items?.length??null;
  result.channel_matches=!data?.channel_id||data.channel_id===CHANNEL;
  result.outcome=items===null?'invalid_catalog':result.channel_matches?'ok':'wrong_channel';
  return result;
 }catch(error){
  result.total_ms=Math.round(performance.now()-started);
  result.error=String(error?.name||'NetworkError').slice(0,60);
  return result;
 }
}
const direct=process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1];
if(direct){
 const result=await measure(globalThis.fetch);
 await mkdir('artifacts/artist-channel-performance',{recursive:true});
 await writeFile('artifacts/artist-channel-performance/probe.json',JSON.stringify(result,null,2)+'\n');
 console.log(JSON.stringify(result));
 // Network unavailability is reported, not disguised as a successful performance measurement.
 if(['wrong_channel','invalid_catalog','invalid_json'].includes(result.outcome))process.exitCode=1;
}
