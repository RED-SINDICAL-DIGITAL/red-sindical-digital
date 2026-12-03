(()=>{'use strict';const memory=new Map(),pending=new Map(),KEY='uadav_public_cache_v123',MAX=24,LIMIT=350000;let entries={};try{entries=JSON.parse(sessionStorage.getItem(KEY)||'{}')}catch{}function save(){try{const list=Object.entries(entries).sort((a,b)=>b[1].time-a[1].time).slice(0,MAX);entries=Object.fromEntries(list);let raw=JSON.stringify(entries);while(raw.length>LIMIT&&list.length){list.pop();entries=Object.fromEntries(list);raw=JSON.stringify(entries)}sessionStorage.setItem(KEY,raw)}catch{}}// Opt-in for PUBLIC metadata only. Does not change the established json() behavior.
const publicPaths=new Set(['public/artistas','public/artista','public/artistas-regional','public/federated-feed','public/artist-shorts','cartelera','radios','landing_config','cartelera_slider']);
function allowedPublicKey(key){
 try{
  const u=new URL(key,location.origin),p=u.pathname.split('/api/')[1];
  if(!/^https?:$/.test(u.protocol)||!p||u.username||u.password)return false;
  if(/[?&](?:token|key|auth|access_token|email|session|password)=/i.test(u.search))return false;
  return publicPaths.has(p);
 }catch{return false}
}
function clone(x){return JSON.parse(JSON.stringify(x))}
window.UADAVPublicCache={
 observePublic(key,loader,onData,{maxStale=3600000,valid}={}){
  if(typeof key!=='string'||!allowedPublicKey(key))throw Error('La caché reactiva admite únicamente recursos públicos');
  if(typeof loader!=='function'||typeof onData!=='function')throw TypeError('Falta una función de carga o presentación');
  const now=Date.now(),hit=memory.get(key)||entries[key];
  const known=!!(hit&&hit.data!==undefined&&now-hit.time>=0&&now-hit.time<=Math.max(0,maxStale));
  const accept=(data)=>data!==null&&data!==undefined&&!(data&&typeof data==='object'&&!Array.isArray(data)&&data.error)&&(!valid||valid(data));
  const cached=known&&accept(hit.data);
  if(cached)onData(clone(hit.data),{cached:true,refreshing:true});
  const fresh=this.json(key,async()=>{
   const data=await loader();
   if(!accept(data))throw Error('Respuesta pública inválida');
   return data;
  },0).then(data=>{
   if(!cached||JSON.stringify(data)!==JSON.stringify(hit.data))onData(clone(data),{cached:false,refreshing:false});
   return data;
  }).catch(error=>{
   if(cached)return clone(hit.data);
   throw error;
  });
  return {cached, fresh};
 },
 async json(key,loader,ttl=120000,staleTtl=0){const now=Date.now(),hit=memory.get(key)||entries[key];if(hit&&now-hit.time<ttl)return JSON.parse(JSON.stringify(hit.data));if(pending.has(key))return pending.get(key);const task=Promise.resolve().then(loader).then(data=>{const item={time:Date.now(),data};memory.set(key,item);if(memory.size>MAX)memory.delete(memory.keys().next().value);entries[key]=item;save();return JSON.parse(JSON.stringify(data))}).catch(error=>{if(staleTtl&&hit&&Date.now()-hit.time<staleTtl&&hit.data?.items?.length)return {...JSON.parse(JSON.stringify(hit.data)),cached_catalog:true};throw error}).finally(()=>pending.delete(key));pending.set(key,task);return task}}})();
