const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync('uadav-radio-studio-entry.js','utf8');
function setup(handler,initial='UAC-fixture'){let token=initial;const box={hidden:true,isConnected:true},events={},calls=[];const ctx={AbortController,setTimeout,clearTimeout,window:{UADAVAccount:{code:()=>token},addEventListener:(n,f)=>events[n]=f},document:{getElementById:()=>box},fetch:async(...args)=>{calls.push(args);return handler(...args)}};vm.runInNewContext(source,ctx);return{box,events,calls,token:t=>token=t,settle:()=>new Promise(r=>setImmediate(r))}}
test('no account does not call private Studio API',async()=>{const h=setup(()=>{throw Error('unexpected')},'');await h.settle();assert.equal(h.calls.length,0);assert.equal(h.box.hidden,true)});
test('clearing storage in another tab hides Studio without another API request',async()=>{const h=setup(async()=>({ok:true,json:async()=>({items:[{id:'RAD-A'}]})}));await h.settle();assert.equal(h.box.hidden,false);const before=h.calls.length;h.token('');h.events.storage({key:null});await h.settle();assert.equal(h.box.hidden,true);assert.equal(h.calls.length,before)});
test('profile shows Studio only with a confirmed authorized station',async()=>{for(const items of [[],[{id:'RAD-A'}]]){const h=setup(async()=>({ok:true,json:async()=>({items})}));await h.settle();assert.equal(h.box.hidden,!items.length)}});
test('missing or failed backend hides the optional entry without breaking profile',async()=>{const h=setup(async()=>({ok:false,json:async()=>({error:'not deployed'})}));await h.settle();assert.equal(h.box.hidden,true)});
test('same account permission update reveals a newly authorized Radio Studio',async()=>{
 let authorized=false;
 const h=setup(async()=>({ok:true,json:async()=>({items:authorized?[{id:'RAD-OWNED'}]:[]})}));
 await h.settle();
 assert.equal(h.box.hidden,true);
 const before=h.calls.length;
 authorized=true;
 h.events['uadav:account']();
 await h.settle();
 assert.equal(h.calls.length,before+1,'same credential must still refresh Radio Studio permissions');
 assert.equal(h.box.hidden,false);
});
test('same account permission revocation hides a previously visible Radio Studio',async()=>{
 let authorized=true;
 const h=setup(async()=>({ok:true,json:async()=>({items:authorized?[{id:'RAD-OWNED'}]:[]})}));
 await h.settle();
 assert.equal(h.box.hidden,false);
 authorized=false;
 h.events['uadav:account']();
 assert.equal(h.box.hidden,true,'hide immediately until server confirms permission');
 await h.settle();
 assert.equal(h.box.hidden,true);
});
test('account change hides the previous Studio entry immediately',async()=>{const h=setup(async()=>({ok:true,json:async()=>({items:[{id:'RAD-A'}]})}));await h.settle();assert.equal(h.box.hidden,false);h.token('');h.events['uadav:account']();assert.equal(h.box.hidden,true)});
test('late permission response cannot show Studio for another account',async()=>{let release;const h=setup(()=>new Promise(r=>release=r));h.token('');h.events['uadav:account']();release({ok:true,json:async()=>({items:[{id:'RAD-A'}]})});await h.settle();assert.equal(h.box.hidden,true)});

