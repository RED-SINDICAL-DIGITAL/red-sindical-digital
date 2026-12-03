const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('uadav-guardian-observer.js','utf8');
const context={globalThis:{},Date,Promise,Number,Object,Array,Error,TypeError};
vm.runInNewContext(src,context);
const Guardian=context.globalThis.UADAVGuardianObserver;
test('reads only four approved endpoints and returns aggregated data',async()=>{
 const calls=[],data={
  health:{ok:true,version:'not-shared'},
  'admin/d1/status':{configured:true,secret:'never-present-in-output'},
  'admin/stats?days=7':{artists:3,radios:2,eventos_publicados:5,contact_emails:['private@example.com']},
  'admin/exceptions':{red:1,yellow:4,items:[{email:'private@example.com'}]}
 };
 const result=await Guardian.collect(async path=>{calls.push(path);return data[path]},{clock:()=>new Date('2026-12-02T23:00:00.000Z')});
 assert.deepEqual(calls,['health','admin/d1/status','admin/stats?days=7','admin/exceptions']);
 assert.equal(result.readOnly,true);
 assert.equal(result.environment,'staging');
 assert.equal(result.counts.artists,3);
 assert.equal(result.counts.incidents,1);
 assert.equal(result.needsAttention,true);
 assert.doesNotMatch(JSON.stringify(result),/private@example.com|not-shared|never-present-in-output/);
});
test('failure remains unverified, never falsely healthy',async()=>{
 const result=await Guardian.collect(async path=>{if(path==='health'||path==='admin/d1/status')throw Error('offline');return {}});
 assert.equal(result.services.api.state,'unverified');
 assert.equal(result.services.d1.state,'unverified');
 assert.equal(result.needsAttention,true);
 assert.equal(result.unavailable.length,2);
});
test('summary never declares real banking, payments or production control',async()=>{
 const data=await Guardian.collect(async()=>({ok:true,configured:true,artists:0,red:0,yellow:0}));
 const report=Guardian.summary(data);
 assert.match(report,/solo lectura/);
 assert.match(report,/staging/);
 assert.match(report,/No se realizaron cambios, cobros ni operaciones bancarias/);
 assert.throws(()=>Guardian.summary({...data,readOnly:false}));
});
test('staging menu only and API methods are GET',()=>{
 const html=fs.readFileSync('admin.html','utf8');
 assert.match(html,/ADMIN_STAGING_HOST\?\[\['guardian'/);
 assert.match(html,/if\(!ADMIN_STAGING_HOST\)throw Error/);
 assert.match(html,/if\(!ADMIN_KEY\)throw Error/);
 assert.match(html,/return api\(path,path==='health'\?\{auth:false,method:'GET'\}:\{method:'GET'\}\)/);
 assert.doesNotMatch(src,/(fetch\(|POST|PUT|PATCH|DELETE|Authorization|localStorage|sessionStorage)/);
});
