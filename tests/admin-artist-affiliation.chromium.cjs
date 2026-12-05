'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{spawn}=require('node:child_process');
const url='http://127.0.0.1:8864',backend='https://uadav-api-staging.uadavstream.workers.dev';
const sample=[{id:'qa-luz',nombre:'Luz Demo',estado:'borrador',visible:false,self_managed:false,afiliado_verificado:false},{id:'qa-mar',nombre:'Mar Demo',estado:'publicado',visible:true,self_managed:true,afiliado_verificado:true}];
(async()=>{const server=spawn('python3',['-m','http.server','8864','--bind','127.0.0.1'],{stdio:'ignore'});let b;
try{
 for(let i=0;i<60;i++){try{if((await fetch(url+'/admin.html')).ok)break}catch{}await new Promise(r=>setTimeout(r,100))}
 b=await chromium.launch({executablePath:process.env.CHROMIUM_BIN||undefined,args:['--no-sandbox']});
 for(const width of [390,1365]){
  const p=await b.newPage({viewport:{width,height:850},serviceWorkers:'block'}),writes=[],errors=[];
  p.on('pageerror',err=>errors.push(err.message));
  await p.addInitScript(()=>{window.UADAV_ENV='staging';window.PLATFORM_ENV='staging';});
  await p.route('**/*',async route=>{
   const u=new URL(route.request().url()),m=route.request().method();
   if(u.origin===url)return m==='GET'?route.continue():route.abort();
   if(u.origin!==backend)return route.abort();
   let body={};
   const auth=route.request().headers().authorization;
   if(u.pathname==='/api/admin_check')body={success:auth==='Bearer QA-SYNTHETIC'};
   if(u.pathname==='/api/artistas'&&m==='GET'&&auth==='Bearer QA-SYNTHETIC')body=sample;
   if(u.pathname==='/api/artistas'&&m==='POST'&&auth==='Bearer QA-SYNTHETIC'){writes.push(route.request().postDataJSON());body={success:true};}
   else if(m!=='GET'&&m!=='OPTIONS')return route.abort();
   await route.fulfill({json:body,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,content-type'}});
  });
  await p.goto(url+'/admin.html');await p.locator('#loginKey').fill('QA-SYNTHETIC');await p.locator('#loginBtn').click();await p.locator('#app').waitFor({state:'visible'});
  await p.evaluate(()=>window.go('artists'));
  await p.locator('#artistAffiliationFilter').selectOption('unverified');
  const row=p.getByRole('row').filter({hasText:'Luz Demo'});assert.equal(await row.isVisible(),true);
  assert.equal(await p.getByRole('row').filter({hasText:'Mar Demo'}).isVisible(),false);
  await row.getByRole('button',{name:'Editar afiliación'}).click();await p.locator('#modal:modal').waitFor();
  assert.equal(await p.evaluate(()=>document.activeElement.id),'aVerified');assert.equal(writes.length,0);
  await p.locator('#aVerified').selectOption('true');await p.locator('#aSaveArtist').click();await p.locator('#modal:modal').waitFor({state:'hidden'});
  assert.equal(writes.length,1);assert.equal(writes[0][0].afiliado_verificado,true);assert.equal(writes[0][0].visible,false);assert.equal(writes[0][0].self_managed,false);assert.deepEqual(writes[0][1],sample[1]);assert.deepEqual(errors,[]);
  await p.close();console.log('PASS Admin afiliación '+width+'px, datos ficticios');
 }
}finally{await b?.close();server.kill('SIGTERM')}
})().catch(e=>{console.error(e);process.exitCode=1});
