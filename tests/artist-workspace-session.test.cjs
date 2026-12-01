const {test}=require('node:test');const assert=require('node:assert/strict');const vm=require('node:vm');const fs=require('node:fs');const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../mi-espacio-artista.html'),'utf8');const source=html.slice(html.indexOf('function checkWorkspaceWorker('),html.indexOf('function render()',html.indexOf('async function call(')));
function setup(fetch,session){const values=new Map([['uadav_account_access_v1','account-A']]);const context={fetch,session,AbortController,setTimeout,clearTimeout,URLSearchParams,location:{search:'?artist_id=artist-A'},localStorage:{getItem:k=>values.get(k)||null},workspaceAccount:'account-A',state:{artist_id:'artist-A'},token:'expired',API:'https://isolated.example/api/',workerReady:null,window:{UADAVArtistAccount:{session,restore:async()=> 'wrong-artist-session'}}};vm.runInNewContext(source+';globalThis.request=call',context);return {request:context.request,values};}
test('workspace renewal pins the artist open in the editor',async()=>{let attempts=0,renewed;const auth=[];const {request}=setup(async(u,o)=>{auth.push(o.headers.Authorization);return {status:++attempts===1?401:200,ok:attempts>1,json:async()=>({revision:2})}},async id=>{renewed=id;return 'renewed-A'});await request('artist/workspace');assert.equal(renewed,'artist-A');assert.deepEqual(auth,['Bearer expired','Bearer renewed-A'])});
test('workspace rejects an account change during the retried response',async()=>{let attempts=0,values;const client=setup(async()=>{attempts++;if(attempts===2)values.set('uadav_account_access_v1','account-B');return {status:attempts===1?401:200,ok:attempts>1,json:async()=>({revision:2})}},async()=> 'renewed-A');values=client.values;await assert.rejects(client.request('artist/workspace'),/La cuenta cambió/)});
test('workspace does not renew forbidden artist access',async()=>{let renewed=0;const {request}=setup(async()=>({status:403,ok:false,json:async()=>({error:'Revocado'})}),async()=>{renewed++;return 'bad'});await assert.rejects(request('artist/workspace'),e=>e.status===403);assert.equal(renewed,0)});
test('workspace rejects an unexpected artist in the returned data',async()=>{const {request}=setup(async()=>({status:200,ok:true,json:async()=>({artist_id:'artist-B'})}),async()=> 'unused');await assert.rejects(request('artist/workspace'),/otro artista/)});
test('workspace prevents PUT if the account changes during the health check',async()=>{let writes=0,values;const client=setup(async(url,options)=>{if(url.endsWith('health')){values.set('uadav_account_access_v1','account-B');return {ok:true,json:async()=>({build:'11753'})}}writes++;return {ok:true,status:200,json:async()=>({revision:1})}},async()=> 'unused');values=client.values;await assert.rejects(client.request('artist/workspace',{method:'PUT',body:'{}'}),/La cuenta cambió/);assert.equal(writes,0)});

test('private profile preload renews the query token with the same artist',async()=>{const urls=[];let tries=0;const {request}=setup(async(url)=>{urls.push(url);return{status:++tries===1?401:200,ok:tries>1,json:async()=>({artist:{id:'artist-A',bio:'Private draft'}})}},async()=> 'fresh-A');const d=await request('artista/access');assert.equal(d.artist.bio,'Private draft');assert.deepEqual(urls,['https://isolated.example/api/artista/access?token=expired','https://isolated.example/api/artista/access?token=fresh-A'])});
test('private profile preload rejects another artist response',async()=>{const {request}=setup(async()=>({status:200,ok:true,json:async()=>({artist:{id:'artist-B'}})}),async()=> 'unused');await assert.rejects(request('artista/access'),/otro artista/)});

test('legacy workspace never advertises a public Press Kit share operation',()=>{
 assert.doesNotMatch(html,/function kitPublicActionsAvailable\(/);
 assert.doesNotMatch(html,/UADAVShare\.open\('kit'/);
 assert.doesNotMatch(html,/public\/presskit/);
 assert.doesNotMatch(html,/UADAVPressKit\.render/);
});
test('private editing requires approved artist ownership matching workspace identity',()=>{
 const start=html.indexOf('function canEditWorkspace('),end=html.indexOf('function toolDate(',start);
 assert.ok(start>=0&&end>start);
 const cases=[
  [{claimed:true,claim_status:'approved',id:'artist-A'},'artist-A',true],
  [{claimed:true,claim_status:'approved',id:'artist-B'},'artist-A',false],
  [{claimed:true,claim_status:'pending',id:'artist-A'},'artist-A',false],
  [{claimed:false,claim_status:'approved',id:'artist-A'},'artist-A',false],
  [null,'artist-A',false]
 ];
 for(const [profile,id,expected] of cases){
  const ctx={profileForKit:profile,state:{artist_id:id}};
  vm.runInNewContext(html.slice(start,end)+';globalThis.canEdit=canEditWorkspace',ctx);
  assert.equal(ctx.canEdit(),expected);
 }
});
