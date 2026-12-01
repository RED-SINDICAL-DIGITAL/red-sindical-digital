const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync(new URL('../uadav-artist-links-v128.js','file://'+__filename),'utf8');
function setup(values={},fetch=async()=>({ok:false})){
 const handlers={},storage=new Map(Object.entries(values)),nodes={};
 const doc={readyState:'loading',addEventListener:(n,f)=>handlers[n]=f,getElementById:id=>nodes[id]||=({hidden:true,isConnected:true,textContent:'',removeAttribute(n){delete this[n]}})};
 const ctx={document:doc,localStorage:{getItem:k=>storage.get(k)||null},fetch,AbortController,setTimeout,clearTimeout,console};ctx.globalThis=ctx;vm.createContext(ctx);vm.runInContext(source,ctx);return {ctx,storage,nodes,handlers};
}
test('linked account never launches competing legacy access request',async()=>{let calls=0;const h=setup({uadav_account_access_v1:'synthetic-account',uadav_artist_access_token_v1:'synthetic-artist'},async()=>{calls++;return{ok:false}});await h.handlers.DOMContentLoaded();assert.equal(calls,0)});
test('private or failed public profile keeps public link hidden and clears stale URL',async()=>{for(const ok of [false]){const h=setup({},async()=>({ok})),el={href:'/old',hidden:false,isConnected:true,removeAttribute(n){delete this[n]}};await h.ctx.UADAVArtistLinks.showPublic(el,'ART-QA');assert.equal(el.hidden,true);assert.equal(el.href,undefined)}});
test('confirmed public identity enables canonical profile link',async()=>{const h=setup({},async()=>({ok:true,json:async()=>({id:'ART-QA'})})),el={hidden:true,isConnected:true,removeAttribute(){}};await h.ctx.UADAVArtistLinks.showPublic(el,'ART-QA');assert.equal(el.hidden,false);assert.equal(el.href,'/artista.html?id=ART-QA')});
test('stale session, detached element or mismatched response cannot expose link',async()=>{for(const mode of ['stale','detached','wrong-id']){const h=setup({},async()=>({ok:true,json:async()=>({id:mode==='wrong-id'?'OTHER':'ART-QA'})})),el={hidden:true,isConnected:mode!=='detached',removeAttribute(){}};await h.ctx.UADAVArtistLinks.showPublic(el,'ART-QA',()=>mode!=='stale');assert.equal(el.hidden,true)}});

test('independent verified legacy artist enables tools while its private public link stays hidden',async()=>{
 const h=setup({uadav_artist_access_token_v1:'synthetic-artist'},async url=>url.includes('artista/access?')?{ok:true,json:async()=>({artist:{id:'ART-QA',nombre:'Private QA',visible:false}})}:{ok:false});
 await h.handlers.DOMContentLoaded();assert.equal(h.nodes.artistTools.hidden,false);assert.equal(h.nodes.artistTools.textContent,'Administrar mi artista');assert.equal(h.nodes.artistPublic.hidden,true);
});
test('failed or account-stale legacy access never enables tools',async()=>{
 const denied=setup({uadav_artist_access_token_v1:'synthetic-artist'},async()=>({ok:false}));await denied.handlers.DOMContentLoaded();assert.equal(denied.ctx.document.getElementById('artistTools').hidden,true);
 let changed;changed=setup({uadav_artist_access_token_v1:'synthetic-artist'},async()=>({ok:true,json:async()=>{changed.storage.set('uadav_account_access_v1','new-account');return{artist:{id:'ART-QA'}}}}));await changed.handlers.DOMContentLoaded();assert.equal(changed.ctx.document.getElementById('artistTools').hidden,true);
});

test('temporary server failure never claims the saved artist access was revoked',async()=>{const h=setup({uadav_artist_access_token_v1:'synthetic-artist'},async()=>({ok:false,status:503}));await h.handlers.DOMContentLoaded();assert.match(h.nodes.artistAccountStatus.textContent,/en este momento/);assert.doesNotMatch(h.nodes.artistAccountStatus.textContent,/revocado|ya no está activo/);assert.equal(h.nodes.artistAccessRetry.hidden,false);assert.equal(h.storage.get('uadav_artist_access_token_v1'),'synthetic-artist')});
test('explicit retry can recover a temporary failure without losing saved access',async()=>{let count=0;const h=setup({uadav_artist_access_token_v1:'synthetic-artist'},async url=>url.includes('artista/access?')?(++count===1?{ok:false,status:503}:{ok:true,json:async()=>({artist:{id:'ART-QA',nombre:'Recuperado'}})}):{ok:false,status:404});await h.handlers.DOMContentLoaded();await h.nodes.artistAccessRetry.onclick();assert.equal(count,2);assert.equal(h.nodes.artistAccessRetry.hidden,true);assert.equal(h.nodes.artistTools.hidden,false);assert.match(h.nodes.artistAccountStatus.textContent,/Recuperado/)});
test('late legacy access failure cannot overwrite a different account status',async()=>{let reject;const h=setup({uadav_artist_access_token_v1:'synthetic-artist'},()=>new Promise((_,r)=>reject=r));const request=h.handlers.DOMContentLoaded();h.storage.set('uadav_account_access_v1','new-account');h.nodes.artistAccountStatus.textContent='Cuenta nueva';reject(new Error('Old failure'));await request;assert.equal(h.nodes.artistAccountStatus.textContent,'Cuenta nueva');assert.equal(h.nodes.artistAccessRetry.hidden,true)});
test('network errors use plain recovery wording',async()=>{const h=setup({uadav_artist_access_token_v1:'synthetic-artist'},async()=>{throw new TypeError('Failed to fetch')});await h.handlers.DOMContentLoaded();assert.match(h.nodes.artistAccountStatus.textContent,/Volver a comprobar acceso/);assert.doesNotMatch(h.nodes.artistAccountStatus.textContent,/Failed to fetch/)});
test('retired kit helper never fetches or renders a separate Press Kit',async()=>{
 let calls=0;
 const h=setup({},async()=>{calls++;throw Error('Must not be called')});
 assert.equal(await h.ctx.UADAVArtistLinks.published('ART-QA'),null);
 assert.equal(await h.ctx.UADAVArtistLinks.published('ART-QA'),null);
 const el={href:'/old',hidden:false,isConnected:true,removeAttribute(name){delete this[name]}};
 await h.ctx.UADAVArtistLinks.showKit(el,'ART-QA',true);
 assert.equal(el.hidden,true);
 assert.equal(el.href,undefined);
 assert.equal(calls,0);
});
