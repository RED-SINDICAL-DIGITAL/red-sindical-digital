const {chromium}=require('playwright'),assert=require('node:assert/strict'),{createServer}=require('node:http'),{readFile}=require('node:fs/promises'),{join}=require('node:path');
const base=process.argv[2],d=__dirname;
const server=createServer(async(req,res)=>{const u=new URL(req.url,'http://localhost'),name=u.pathname.slice(1);if(name==='frame.html'){const path=({manage:'/gestionar-artista.html?token=synthetic-artist-editor-token&tab=perfil',own:'/artista.html?id=QA-OWN',imported:'/artista.html?id=QA-IMPORTED'})[u.searchParams.get('view')]||'/artista.html?id=QA-OWN';res.setHeader('content-type','text/html');return res.end('<!doctype html><title>QA</title><iframe title="Perfil" style="width:100%;height:850px;border:0" src="'+path+'"></iframe>')}try{if(!/^[a-zA-Z0-9_.-]+\.(js|css|html)$/.test(name))throw Error();let body;for(const root of [join(d,'site'),d,base])try{body=await readFile(join(root,name));break}catch{}if(!body)throw Error();res.setHeader('content-type',name.endsWith('.js')?'application/javascript':name.endsWith('.css')?'text/css':'text/html');res.end(body)}catch{res.statusCode=404;res.end()}});
(async()=>{let browser;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const host='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({headless:true,args:['--no-sandbox'],executablePath:process.env.CHROMIUM_BIN});
 for(const width of [390,1365]){
 const page=await browser.newPage({viewport:{width,height:900},serviceWorkers:'block'});page.on('pageerror',e=>console.log('pageerror',e.message));let owner=true,privateReads=0,writes=0,publicReads=0,store={url:'',enabled:false,revision:0};
 const art={id:'QA-OWN',nombre:'Artista ficticio',nombre_artistico:'Artista ficticio',rubro:'Música',claimed:true,claim_status:'approved',estado:'publicado',visible:true};
 await page.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url()),headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,PUT,OPTIONS','access-control-allow-headers':'authorization,content-type'};
  if(u.origin===host){if(u.pathname==='/uadav-artist-account-v142.js')return route.fulfill({contentType:'application/javascript',body:"window.UADAVArtistAccount={restore:async()=> 'synthetic-artist-editor-token'};"});return route.continue()}
  if(!/^uadav-api(?:-staging)?\.uadavstream\.workers\.dev$/.test(u.hostname))return route.abort();
  if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
  if(u.pathname==='/api/artist/store'){assert.match(req.headers().authorization||'',/Bearer synthetic/);if(req.method()==='PUT'){writes++;const body=req.postDataJSON();assert.equal(body.revision,store.revision);store={url:body.url,enabled:body.enabled,revision:store.revision+1};return route.fulfill({headers,json:{...store,success:true}})}privateReads++;return route.fulfill({headers,json:owner?store:{error:'No autorizado'},status:owner?200:403})}
  if(u.pathname==='/api/public/artist-store'){publicReads++;return route.fulfill({headers,json:u.searchParams.get('artist_id')==='QA-OWN'&&store.enabled?{enabled:true,url:store.url}:{enabled:false}})}
  if(req.method()!=='GET')throw Error('unexpected write '+u.pathname);
  const imported={...art,id:'QA-IMPORTED',nombre:'Ficha automática',nombre_artistico:'Ficha automática',claimed:false,claim_status:'none'};
  const result={'/api/artista/access':{artist:owner?art:imported,access:{}},'/api/artist/plan':{plan:'free'},'/api/public/artista':u.searchParams.get('id')==='QA-IMPORTED'?imported:art,'/api/config':{branding:{name:'QA'}},'/api/health':{ok:true,build:'11754'}};
  return route.fulfill({headers,json:result[u.pathname]??[]})
 });
 const app=page.frameLocator('iframe[title=Perfil]');
 await page.goto(host+'/frame.html?view=manage');
 await app.getByRole('heading',{name:'Mi tienda',exact:true}).waitFor({timeout:6500}).catch(async e=>{console.log({url:page.url(),body:(await app.locator('body').innerText()).slice(0,900),privateReads});throw e});
 const field=app.getByLabel('Enlace de la tienda (HTTPS)',{exact:true}),save=app.getByRole('button',{name:'Guardar tienda'}),show=app.getByRole('checkbox',{name:'Mostrar Tienda en mi perfil público'});
 await field.fill('https://example.com/tienda');await save.click();await app.getByText('Tienda oculta en el perfil.',{exact:true}).waitFor();assert.equal(writes,1);assert.equal(store.enabled,false);
 await show.check();await save.click();await app.getByText('Tienda visible en el perfil.',{exact:true}).waitFor();assert.equal(writes,2);
 await page.goto(host+'/frame.html?view=own');const pub=app.getByRole('link',{name:'Tienda del artista (sitio externo)'});await pub.waitFor({timeout:12000});assert.equal(await pub.getAttribute('href'),'https://example.com/tienda');
 let count=publicReads;await page.goto(host+'/frame.html?view=imported');await app.getByRole('heading',{name:'Ficha automática',exact:true,level:1}).waitFor({timeout:12000});assert.ok(publicReads>=count);assert.equal(await pub.count(),0);
 owner=false;count=privateReads;await page.goto(host+'/frame.html?view=manage');await app.locator('#view').waitFor();assert.equal(await app.getByRole('heading',{name:'Mi tienda',exact:true}).count(),0);assert.equal(privateReads,count);
 console.log('PASS '+width+'px: Tienda visible solo después de activarla, perfil automático sin enlace ni editor; no se tocaron cobros ni borrador de perfil.');
 await page.close();
 }
 }finally{server.close();await browser?.close()}})().catch(e=>{console.error(e);process.exitCode=1});
