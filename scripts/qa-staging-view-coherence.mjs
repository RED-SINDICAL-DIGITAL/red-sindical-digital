// Isolated responsive view QA. Intercepts every API call, never submits forms.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const origin='http://127.0.0.1:8765';
const future=new Date(Date.now()+7*864e5).toISOString().slice(0,10);
const event={id:'QA-VIEW-EVENT',titulo:'Función local QA',fecha_inicio:future,lugar:'Sala QA',ciudad:'Rosario',provincia:'Santa Fe',categoria:'Teatro',estado:'published'};
const job={id:'QA-VIEW-JOB',titulo:'Técnico local QA',descripcion:'Fixture aislado',contacto:'qa@example.invalid',ciudad:'Rosario',rubro:'Música',activo:true,estado:'published',fecha_limite:future};
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
try{
 for(const width of [393,1365]){
  const ctx=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block'});
  let paid=false,writes=0;
  await ctx.route('**/*',route=>{
   const req=route.request(),url=new URL(req.url()),path=url.pathname.replace(/^\/api\//,'');
   if(req.method()!=='GET'){if(url.pathname!=='/api/visits')writes++;return route.abort();}
   if(url.origin===origin&&!url.pathname.startsWith('/api/'))return route.continue();
   if(!url.pathname.startsWith('/api/'))return route.abort();
   let data=[];
   if(path==='config'||path==='cartelera_slider'||path==='web_visibility')data={};
   if(path==='estado_sitio')data={modo:'normal'};
   if(path==='cartelera'||path==='eventos'||path==='public/federated-feed'&&url.searchParams.get('kind')==='event')data=[{...event,destacado_pagado:paid}];
   if(path==='bolsa_trabajo'||path==='public/federated-feed'&&url.searchParams.get('kind')==='job')data=[job];
   return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(data),headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*'}});
  });
  const page=await ctx.newPage();
  const view=async path=>{await page.goto(origin+'/app.html?view='+encodeURIComponent(path),{waitUntil:'domcontentloaded'});return page.frameLocator('#view')};
  const fit=async frame=>assert.equal(await frame.locator('html').evaluate(el=>el.scrollWidth>innerWidth+2),false,'frame overflow');
  let frame=await view('/cartelera.html');
  await frame.locator('#grid').getByText('Función local QA',{exact:true}).first().waitFor();
  await frame.locator('#premiumRail').waitFor({state:'hidden'});
  assert.equal(await frame.locator('#searchForm').evaluate(el=>el.nextElementSibling?.id),'heroSlider');
  await frame.getByRole('link',{name:'Publicar evento',exact:true}).waitFor();
  await fit(frame);
  paid=true;
  frame=await view('/cartelera.html');
  await frame.locator('#premiumRail').getByText('Función local QA',{exact:true}).first().waitFor();
  assert.equal(await frame.locator('#premiumRail').isVisible(),true);
  await fit(frame);
  frame=await view('/bolsa-trabajo.html');
  await frame.locator('#list').getByText('Técnico local QA',{exact:true}).first().waitFor();
  await frame.getByRole('search',{name:'Buscar en Bolsa de trabajo'}).waitFor();
  if(width<640){
   const city=await frame.locator('#city').boundingBox(),rubro=await frame.locator('#rubro').boundingBox();
   assert.ok(Math.abs(city.y-rubro.y)<1,'job filters should share a mobile row');
  }
  await fit(frame);
  await frame.getByRole('link',{name:'Ofrecer trabajo',exact:true}).click();
  assert.equal(await frame.locator('#publicar-oportunidad').evaluate(x=>x.open),true);
  await frame.locator('#pubJobTitulo').waitFor();
  for(const [path,title] of [['/artistas.html','Artistas de variedades'],['/en-vivo.html','En vivo']]){
   frame=await view(path);
   await frame.locator('.uadav-section-heading').getByRole('heading',{name:title,exact:true}).waitFor();
   await fit(frame);
  }
  assert.equal(writes,0,'Unexpected write');
  console.log('PASS aligned view headers, search order, verified paid content, job filters and actions at '+width);
  await ctx.close();
 }
}finally{await browser.close();}
