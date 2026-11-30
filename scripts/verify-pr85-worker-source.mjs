#!/usr/bin/env node
// Read-only comparison. No Cloudflare API calls or deployment actions.
import {readFile} from 'node:fs/promises';
import {TextDecoder} from 'node:util';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import process from 'node:process';
const [livePath,candidatePath='worker.js',legacyPath='releases/worker-staging-catalogo-20261119.js']=process.argv.slice(2);
if(!livePath){console.error('Uso: node scripts/verify-pr85-worker-source.mjs <export-staging-active.js> [worker.js] [legacy.js]');process.exit(2)}
const files=[livePath,candidatePath,legacyPath];
const sha256=x=>createHash('sha256').update(x).digest('hex');
const ORIGINAL_STAGING_SHA='eb754fc36527834fb9bf489b8aacf950791045047c588263793cd3630393bd33';
const utf8=new TextDecoder('utf-8',{fatal:true});
const cp1252=new TextDecoder('windows-1252',{fatal:true});
let bytes,contents,encodings;
try{
 bytes=await Promise.all(files.map(path=>readFile(resolve(path))));
 encodings=bytes.map((b,i)=>i===0&&sha256(b)===ORIGINAL_STAGING_SHA?'windows-1252':'utf-8');
 contents=bytes.map((b,i)=>encodings[i]==='windows-1252'?cp1252.decode(b):utf8.decode(b));
 // The original export's byte identity is the only basis for automatic CP1252 decoding.
 // Unknown non-UTF-8 exports must fail closed instead of silently replacing characters.
 if(encodings[0]==='windows-1252'){
   const forbidden=new Set([0x81,0x8d,0x8f,0x90,0x9d]);
   if(bytes[0].some(b=>forbidden.has(b)))throw Error('Bytes Windows-1252 indefinidos');
 }
}catch(e){console.error('BLOQUEADO: archivo ausente o codificación sin acreditar: '+e.message);process.exit(2)}
const gitBlob=x=>createHash('sha1').update('blob '+Buffer.byteLength(x)+'\0').update(x).digest('hex');
const normalize=x=>x.replace(/\r\n/g,'\n');
const [live,candidate,legacy]=contents.map(normalize);
const signatures=[
 ['Email access','/api/access/email/'],['Artist ownership','artist_owners'],
 ['Press Kit','/api/public/presskit'],['Audience chat','/api/artist/audience-chat'],
 ['D1','artist_audience_messages'],['Turnstile','TURNSTILE_SECRET_KEY']
];
const report={date:new Date().toISOString(),sources:files.map((path,i)=>({path,encoding:encodings[i],raw_bytes:bytes[i].length,raw_sha256:sha256(bytes[i]),normalized_utf8_sha256:sha256(normalize(contents[i])),normalized_git_blob:gitBlob(normalize(contents[i]))})),identical:{liveCandidate:live===candidate,liveHistorical:live===legacy,candidateHistorical:candidate===legacy},signatures:Object.fromEntries(signatures.map(([label,needle])=>[label,{active:live.includes(needle),candidate:candidate.includes(needle),historical:legacy.includes(needle)}]))};
console.log(JSON.stringify(report,null,2));
if(live!==candidate){console.error('BLOQUEADO: código activo de staging distinto del candidato. Requiere comparación de diferencias y conservación de configuración efectiva.');process.exit(1)}
console.error('Coincidencia íntegra del texto de código confirmada. Esto NO acredita bindings, cron, permisos ni rollback.');
