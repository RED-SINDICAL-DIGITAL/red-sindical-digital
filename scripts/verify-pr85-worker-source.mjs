#!/usr/bin/env node
// Read-only comparison. No Cloudflare API calls or deployment actions.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import process from 'node:process';
const [livePath,candidatePath='worker.js',legacyPath='releases/worker-staging-catalogo-20261119.js']=process.argv.slice(2);
if(!livePath){console.error('Uso: node scripts/verify-pr85-worker-source.mjs <export-staging-active.js> [worker.js] [legacy.js]');process.exit(2)}
const files=[livePath,candidatePath,legacyPath];
let contents;
try{contents=await Promise.all(files.map(path=>readFile(resolve(path),'utf8')))}catch(e){console.error('BLOQUEADO: no se pudo leer una de las fuentes: '+e.message);process.exit(2)}
const sha256=x=>createHash('sha256').update(x).digest('hex');
const gitBlob=x=>createHash('sha1').update('blob '+Buffer.byteLength(x)+'\0').update(x).digest('hex');
const normalize=x=>x.replace(/\r\n/g,'\n');
const [live,candidate,legacy]=contents.map(normalize);
const signatures=[
 ['Email access','/api/access/email/'],['Artist ownership','artist_owners'],
 ['Press Kit','/api/public/presskit'],['Audience chat','/api/artist/audience-chat'],
 ['D1','artist_audience_messages'],['Turnstile','TURNSTILE_SECRET_KEY']
];
const report={date:new Date().toISOString(),sources:files.map((path,i)=>({path,bytes:Buffer.byteLength(contents[i]),sha256:sha256(contents[i]),gitBlob:gitBlob(contents[i])})),identical:{liveCandidate:live===candidate,liveHistorical:live===legacy,candidateHistorical:candidate===legacy},signatures:Object.fromEntries(signatures.map(([label,needle])=>[label,{active:live.includes(needle),candidate:candidate.includes(needle),historical:legacy.includes(needle)}]))};
console.log(JSON.stringify(report,null,2));
if(live!==candidate){console.error('BLOQUEADO: código activo de staging distinto del candidato. Requiere comparación de diferencias y conservación de configuración efectiva.');process.exit(1)}
console.error('Coincidencia íntegra del texto de código confirmada. Esto NO acredita bindings, cron, permisos ni rollback.');
