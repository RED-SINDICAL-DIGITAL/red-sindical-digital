import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
const dir=await mkdtemp(join(tmpdir(),'uadav-pr85-source-'));
try{
 const [live,candidate,historical]=['live.js','candidate.js','historical.js'].map(x=>join(dir,x));
 await writeFile(live,'export default {fetch(){return new Response("baseline")}};\n');
 await writeFile(candidate,'export default {fetch(){return new Response("baseline")}};\n');
 await writeFile(historical,'export default {fetch(){return new Response("legacy")}};\n');
 const run=()=>spawnSync(process.execPath,[resolve('scripts/verify-pr85-worker-source.mjs'),live,candidate,historical],{encoding:'utf8'});
 let result=run();assert.equal(result.status,0,result.stderr);let data=JSON.parse(result.stdout);assert.equal(data.identical.liveCandidate,true);assert.equal(data.identical.liveHistorical,false);
 await writeFile(live,'export default {fetch(){return new Response("remote different")}};\n');
 result=run();assert.equal(result.status,1,result.stderr);data=JSON.parse(result.stdout);assert.equal(data.identical.liveCandidate,false);assert.match(result.stderr,/BLOQUEADO/);
 result=spawnSync(process.execPath,[resolve('scripts/verify-pr85-worker-source.mjs'),join(dir,'missing.js'),candidate,historical],{encoding:'utf8'});assert.equal(result.status,2);
 console.log('PASS: read-only source comparison distinguishes identical, different, and missing remote export');
}finally{await rm(dir,{recursive:true,force:true})}
