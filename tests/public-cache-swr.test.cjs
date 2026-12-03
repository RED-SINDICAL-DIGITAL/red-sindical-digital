const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const code=fs.readFileSync('uadav-public-cache-v123.js','utf8');
const api='https://uadav-api.uadavstream.workers.dev/api/';
function harness(seed={}){
 let clock=2000000, stored=seed;
 const sessionStorage={
  getItem:k=>stored[k]||null,
  setItem:(k,v)=>{stored[k]=v}
 };
 const sandbox={window:{},sessionStorage,location:{origin:'https://uadavstream.com.ar'},URL,Map,JSON,Date:{now:()=>clock},Promise,Error,TypeError,Math,Set,Object,String};
 vm.runInNewContext(code,sandbox);
 return {cache:sandbox.window.UADAVPublicCache,setTime:v=>clock=v,storage:stored};
}
test('public cache preserves existing json method',async()=>{
 const h=harness();let calls=0;
 const key=api+'public/artistas';
 const first=await h.cache.json(key,()=>{calls++;return[{id:'A'}]},120000);
 const second=await h.cache.json(key,()=>{calls++;return[{id:'B'}]},120000);
 assert.equal(calls,1);assert.equal(second[0].id,'A');assert.equal(first[0].id,'A');
});
test('public opt-in paints cached data immediately and refreshes without blocking',async()=>{
 const key=api+'public/artistas',seed={uadav_public_cache_v123:JSON.stringify({[key]:{time:1990000,data:[{id:'OLD'}]}})};
 const h=harness(seed),events=[];let resolve;
 const loader=()=>new Promise(r=>resolve=r);
 const result=h.cache.observePublic(key,loader,(data,meta)=>events.push({data,meta}));
 assert.equal(result.cached,true);
 assert.equal(events.length,1);assert.equal(events[0].data[0].id,'OLD');
 await Promise.resolve();await Promise.resolve();
 resolve([{id:'NEW'}]);await result.fresh;
 assert.equal(events.length,2);assert.equal(events[1].data[0].id,'NEW');
 assert.equal(events[1].meta.cached,false);
});
test('network errors keep valid cached public data but never mask cold-start failure',async()=>{
 const key=api+'public/artistas',seed={uadav_public_cache_v123:JSON.stringify({[key]:{time:1990000,data:[{id:'OLD'}]}})};
 const h=harness(seed),events=[];
 const warm=h.cache.observePublic(key,()=>Promise.reject(Error('offline')),(data)=>events.push(data));
 assert.equal((await warm.fresh)[0].id,'OLD');
 assert.equal(events.length,1);
 const cold=h.cache.observePublic(api+'public/federated-feed?kind=event',()=>Promise.reject(Error('offline')),()=>{});
 await assert.rejects(cold.fresh,/offline/);
});
test('expired cache is not displayed as current or retained after failures',async()=>{
 const key=api+'public/artistas',seed={uadav_public_cache_v123:JSON.stringify({[key]:{time:-2000000,data:[{id:'OLD'}]}})};
 const h=harness(seed),events=[];
 const q=h.cache.observePublic(key,()=>Promise.reject(Error('offline')),(data)=>events.push(data));
 assert.equal(q.cached,false);assert.equal(events.length,0);
 await assert.rejects(q.fresh,/offline/);
});
test('private endpoints and credential-bearing public URLs cannot opt in',()=>{
 const h=harness();
 for(const key of [api+'admin/users',api+'login',api+'mi-perfil',api+'public/unknown-personal-route',api+'public/artistas?token=secret',api+'public/artistas?email=a%40b.com']){
  assert.throws(()=>h.cache.observePublic(key,()=>Promise.resolve([]),()=>{}),/públicos/);
 }
});
test('one in-flight refresh shared between identical public keys',async()=>{
 const h=harness();const key=api+'public/artistas';let calls=0,resolve;
 const loader=()=>{calls++;return new Promise(r=>resolve=r)};
 const a=h.cache.observePublic(key,loader,()=>{}),b=h.cache.observePublic(key,loader,()=>{});
 await Promise.resolve();await Promise.resolve();
 assert.equal(calls,1);
 resolve([{id:'A'}]);await Promise.all([a.fresh,b.fresh]);
});
