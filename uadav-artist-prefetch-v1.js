(function(root){
'use strict';
// Warm a channel only after genuine desktop hover or keyboard focus.
// Uses the identical public-cache key as the profile; never preload every artist.
let activeTimer=0,requests=0;
const visited=new Set(),MAX=2;
function refOf(value){return root.UADAVArtistDiscovery?.channelRef(value)||''}
async function warm(value){
 const ref=refOf(value);
 if(!ref||visited.has(ref)||requests>=MAX||root.navigator?.connection?.saveData||root.navigator?.onLine===false)return false;
 const api=root.UADAV_API_BASE||'https://uadav-api.uadavstream.workers.dev/api/';
 const path='youtube/channel_library?id='+encodeURIComponent(ref)+'&kind=videos';
 if(!root.UADAVPublicCache?.json)return false;
 visited.add(ref);requests++;
 const tasks=[root.UADAVPublicCache.json(api+path,async()=>{
  const response=await root.fetch(api+path,{signal:AbortSignal.timeout(9000),cache:'no-store'});
  if(!response.ok)throw Error('Channel unavailable');
  const data=await response.json();
  if(!data||!Array.isArray(data.items)||data.items.some(x=>!x||typeof x!=='object'))throw Error('Incomplete channel data');
  if(/^UC[A-Za-z0-9_-]{22}$/.test(ref)&&data.channel_id&&data.channel_id!==ref)throw Error('Channel mismatch');
  return data;
 },300000,86400000)];
 // Only an explicit channel ID can prewarm the exact profile-info URL.
 // The profile reads that same public cache key, avoiding its first metadata round-trip.
 if(/^UC[A-Za-z0-9_-]{22}$/.test(ref)){
  const infoPath='youtube/channel_library?kind=info&id='+encodeURIComponent(ref);
  tasks.push(root.UADAVPublicCache.json(api+infoPath,async()=>{
   const response=await root.fetch(api+infoPath,{signal:AbortSignal.timeout(7000),cache:'no-store'});
   if(!response.ok)throw Error('Channel info unavailable');
   const data=await response.json();
   if(!data||String(data.channelId||'')!==ref||!String(data.nombre||data.title||data.name||'').trim())throw Error('Unverified channel identity');
   return data;
  },120000));
 }
 const outcome=await Promise.allSettled(tasks);
 return outcome.some(result=>result.status==='fulfilled');
}
function linkFor(node){return node?.closest?.('#grid a.card[data-channel]')||null}
function schedule(link){
 clearTimeout(activeTimer);
 if(!link||!link.dataset.channel)return;
 activeTimer=setTimeout(()=>{if(link.isConnected)void warm(link.dataset.channel)},180);
}
root.document?.addEventListener('pointerover',event=>{
 if(event.pointerType==='touch')return;
 const link=linkFor(event.target);
 if(link&&link.contains(event.relatedTarget))return;
 schedule(link);
},{passive:true});
root.document?.addEventListener('pointerout',event=>{
 const link=linkFor(event.target);
 if(link&&link.contains(event.relatedTarget))return;
 clearTimeout(activeTimer);
},{passive:true});
root.document?.addEventListener('focusin',event=>schedule(linkFor(event.target)));
root.addEventListener?.('pagehide',()=>clearTimeout(activeTimer));
root.UADAVArtistPrefetch={warm};
})(window);
