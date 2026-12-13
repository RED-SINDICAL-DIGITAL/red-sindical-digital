'use strict';
import {performance} from 'node:perf_hooks';
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const CHANNEL='UCHdmFPerxgEUdLeDNO2F_NA';
export function validateStagingUrl(value){
 const u=new URL(String(value||''));
 if(u.protocol!=='https:'||u.username||u.password||u.port)throw Error('Se requiere HTTPS a staging sin credenciales');
 if(!/(?:^|[.-])staging(?:[.-]|$)/i.test(u.hostname))throw Error('No se permite medir un host de producción');
 if(u.pathname!=='/api/youtube/channel_library')throw Error('Ruta de diagnóstico incorrecta');
 if(u.searchParams.get('id')!==CHANNEL||u.searchParams.get('kind')!=='videos'||[...u.searchParams.keys()].some(k=>!['id','kind'].includes(k)))throw Error('Canal o parámetros no autorizados');
 return u.href;
}
export async function sample(fetcher,url){
 const target=validateStagingUrl(url),t0=performance.now();
 try{
  const r=await fetcher(target,{method:'GET',cache:'no-store',redirect:'error',headers:{accept:'application/json'},signal:AbortSignal.timeout(15000)});
  const headersMs=Math.round(performance.now()-t0);
  const raw=await r.text();
  const elapsedMs=Math.round(performance.now()-t0);
  let data;try{data=JSON.parse(raw)}catch{}
  const details={status:r.status,headers_ms:headersMs,total_ms:elapsedMs,items:Array.isArray(data?.items)?data.items.length:null,
   channel_ok:!data?.channel_id||data.channel_id===CHANNEL,
   source:r.headers.get('x-uadav-diag-source'),provider_calls:r.headers.get('x-uadav-diag-calls'),
   server_timing:r.headers.get('server-timing'),timing_active:!!r.headers.get('server-timing')};
  details.outcome=!r.ok?'http_error':details.items===null?'invalid_json_or_catalog':details.channel_ok?'ok':'wrong_channel';
  if(!details.timing_active&&details.outcome==='ok')details.outcome='diagnostics_disabled';
  return details;
 }catch(e){return {outcome:'network_error',elapsed_ms:Math.round(performance.now()-t0),reason:String(e.name||'NetworkError').slice(0,80)}}
}
const running=process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1];
if(running){
 const url=validateStagingUrl(process.env.UADAV_STAGING_LIBRARY_URL);
 const samples=[];
 for(let i=0;i<3;i++){
  samples.push(await sample(globalThis.fetch,url));
  if(i<2)await new Promise(resolve=>setTimeout(resolve,1000));
 }
 const out={kind:'staging-youtube-library',date:new Date().toISOString(),sample_count:samples.length,samples};
 await mkdir('artifacts/staging-youtube-performance',{recursive:true});
 await writeFile('artifacts/staging-youtube-performance/samples.json',JSON.stringify(out,null,2)+'\n');
 console.log(JSON.stringify(out));
 if(samples.some(x=>x.outcome!=='ok'))process.exitCode=1;
}
