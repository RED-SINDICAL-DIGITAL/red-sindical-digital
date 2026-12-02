'use strict';
const {chromium}=require('playwright');
const {spawn}=require('node:child_process');
const assert=require('node:assert/strict');
const ORIGIN='http://127.0.0.1:8765';
async function run(){
 const server=spawn('python3',['-m','http.server','8765','--bind','127.0.0.1'],{stdio:'ignore'});
 let browser;
 try{
  for(let i=0;i<50;i++){try{if((await fetch(ORIGIN+'/artistas.html')).ok)break}catch{}await new Promise(r=>setTimeout(r,150))}
  browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  for(const width of [320,393,1365]){
   const page=await browser.newPage({viewport:{width,height:850},serviceWorkers:'block'});
   await page.route('**/*',route=>{
    const url=route.request().url();
    if(url.includes('/api/')){
     const path=new URL(url).pathname;
     const items=path.endsWith('/public/artistas')||path.endsWith('/artistas')?[
       {id:'qa-1',nombre:'Artista con fotografía no disponible',rubro:'Música · Rock',provincia:'Santa Fe',foto:'https://images.invalid.example.com/photo.jpg'},
       {id:'qa-2',nombre:'Los Ejemplos - Topic',rubro:'Música · Pop',provincia:'Santa Fe'},
       {id:'qa-3',nombre:'Grupo de Prueba',rubro:'Música · Cumbia',provincia:'Santa Fe'}
     ]:{};
     return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(items)});
    }
    return url.startsWith(ORIGIN)?route.continue():route.abort();
   });
   await page.goto(ORIGIN+'/artistas.html?standalone=1',{waitUntil:'domcontentloaded'});
   await page.locator('#grid .card').first().waitFor({state:'visible',timeout:15000});
   assert.equal(await page.locator('#grid .card').filter({hasText:'Los Ejemplos - Topic'}).count(),0);
   const photo=page.locator('#grid .card').filter({hasText:'Artista con fotografía no disponible'});
   assert.equal(await photo.count(),1);
   await photo.locator('img').waitFor({state:'hidden',timeout:6000});
   assert.equal(await photo.locator('.artist-directory-initials').innerText(),'AC');
   const svg=await photo.locator('.artist-directory-avatar').evaluate(el=>({width:el.getBoundingClientRect().width,height:el.getBoundingClientRect().height}));
   await page.locator('#q').fill('Los Ejemplos');
   await page.waitForFunction(()=>document.querySelector('#grid')?.textContent.includes('Los Ejemplos - Topic'));
   assert.ok(svg.width>=60&&svg.height>=60);
   console.log('PASS DIRECTORY Fallback '+width);
   await page.close();
  }
 }finally{if(browser)await browser.close();server.kill('SIGTERM')}
}
run().catch(e=>{console.error(e);process.exitCode=1});
