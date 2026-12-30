// Offline only. No private credentials or external writes.
import{chromium}from'playwright';import{mkdir}from'node:fs/promises';
const origin='http://127.0.0.1:8765',out='artifacts/staging-integration-visual';await mkdir(out,{recursive:true});const browser=await chromium.launch({executablePath:process.env.UADAV_CHROME,headless:true,args:['--no-sandbox']});
try{for(const viewport of [{name:'mobile',width:390,height:844},{name:'desktop',width:1365,height:900}])for(const verified of [false,true]){
 let writes=0;const ctx=await browser.newContext({viewport,serviceWorkers:'block'});
 await ctx.route('**/*',route=>{const r=route.request(),u=new URL(r.url());if(u.origin===origin&&!u.pathname.startsWith('/api/'))return route.continue();if(r.method()!=='GET'){writes++;return route.abort()}if(!u.pathname.startsWith('/api/'))return route.abort();let d=[];if(u.pathname==='/api/config')d={modules:{}};if(u.pathname==='/api/estado_sitio')d={modo:'normal'};if(u.pathname==='/api/footer_config')d={nombre:'UADAV QA 30',email:'soporte@example.test',legal_name:'Entidad QA',visits_verified:verified};if(u.pathname==='/api/visits')d={mostrar_visitas:true,visitas_totales:1234};return route.fulfill({contentType:'application/json',body:JSON.stringify(d),headers:{'Access-Control-Allow-Origin':'*'}})});
 const page=await ctx.newPage();await page.goto(origin+'/app.html?view=%2Fcartelera.html');const f=page.frameLocator('#view');
 const footer=f.locator('#publicSiteFooter');
 await footer.waitFor({state:'attached'});
 // Verify the configured counter on Cartelera before using the mobile profile for links.
 await page.waitForFunction(verified=>{const doc=document.querySelector('#view')?.contentDocument,n=doc?.getElementById('publicFooterVisits');return doc?.getElementById('publicSiteFooter')?.textContent.includes('UADAV QA 30')&&n&&(verified?!n.hidden&&n.textContent.includes(new Intl.NumberFormat('es-AR').format(1234)):n.hidden)},verified);
 if(viewport.width<=720){
   await f.locator('link[href*="uadav-public-footer.css"]').waitFor({state:'attached'});
   await footer.waitFor({state:'hidden'});
   await page.locator('#mobile [data-route="/usuario.html"]').click();
   await f.locator('#profileNativeHome').waitFor({state:'attached'});
 }
 await footer.waitFor({state:'visible'});
 for(const pageName of ['privacidad','terminos']){
   await footer.locator('a[href="/'+pageName+'.html"]').waitFor({state:'visible'});
 }
 await f.locator('#publicSiteFooter').scrollIntoViewIfNeeded();
 if(await f.locator('#publicSiteFooter').count()!==1)throw Error('Footer duplicated');if(await f.locator('html').evaluate(el=>el.scrollWidth>innerWidth+3))throw Error('Footer overflow');
 await page.screenshot({path:out+'/public-footer-'+viewport.name+'-'+verified+'.png'});
 await f.locator('#publicSiteFooter a[href="/contacto.html"]').click();await page.waitForFunction(()=>{const doc=document.querySelector('#view')?.contentDocument;return doc?.querySelector('#officialContact a')?.getAttribute('href')==='mailto:soporte@example.test'&&doc?.getElementById('officialResponsible')?.textContent.includes('Entidad QA')});if(await f.locator('#officialContact a').getAttribute('href')!=='mailto:soporte@example.test')throw Error('Contact does not use configured address');if(!(await f.locator('#officialResponsible').textContent()).includes('Entidad QA'))throw Error('Legal identity missing');
 if(viewport.width<=720){
   await page.locator('#mobile [data-route="/usuario.html"]').click();
   await f.locator('#profileNativeHome').waitFor({state:'attached'});
 }
 await f.locator('#publicSiteFooter a[href="/convenios.html"]').click();await f.getByRole('heading',{name:'Convenios y documentación',exact:true}).waitFor();if(!(await f.locator('main').innerText()).includes('No hay documentos'))throw Error('Unverified agreement fabricated');if(writes)throw Error('Footer caused a write');await ctx.close();console.log('PASS footer / real configured counter / contacts / convenios',viewport.name,verified);
}}finally{await browser.close()}
