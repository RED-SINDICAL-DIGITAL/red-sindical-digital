'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {spawn}=require('node:child_process');
const ORIGIN='http://127.0.0.1:8765';
const artists=[
 {id:'QA-1',nombre:'Artista Rock Santa Fe',rubro:'Música · Rock',provincia:'Santa Fe',ciudad:'Rosario',visible:true},
 {id:'QA-2',nombre:'Artista Pop Córdoba',rubro:'Música · Pop',provincia:'Córdoba',visible:true},
 {id:'QA-3',nombre:'Artista Sin Provincia',rubro:'Música · Rock',ciudad:'Rosario',visible:true},
 {id:'QA-4',nombre:'Humorista Santa Fe',rubro:'Humor',provincia:'Santa Fe',visible:true}
];
async function main(){
 const server=spawn('python3',['-m','http.server','8765','--bind','127.0.0.1'],{stdio:'ignore'});
 let browser;
 try {
  for(let i=0;i<50;i++){try{if((await fetch(ORIGIN+'/artistas.html')).ok)break}catch{}await new Promise(r=>setTimeout(r,150))}
  browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  for(const width of [320,393,768,1365]){
   const page=await browser.newPage({viewport:{width,height:850},serviceWorkers:'block'});
   await page.route('**/*',route=>{
    const url=route.request().url(),path=new URL(url).pathname;
    if(path.startsWith('/api/')||url.includes('/api/')){
      const data=path.endsWith('/public/artistas')||path.endsWith('/artistas')?artists:{};
      return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(data)});
    }
    if(url.startsWith(ORIGIN))return route.continue();
    return route.abort();
   });
   await page.goto(ORIGIN+'/artistas.html?standalone=1',{waitUntil:'domcontentloaded'});
   await page.locator('#grid a.card').first().waitFor({state:'visible',timeout:15000});
   const province=page.locator('#artistProvince');
   assert.equal(await province.locator('option').count(),25);
   assert.ok((await page.locator('#grid a.card').count())>=4,'synthetic catalog may include real editorial seeds');
   await province.selectOption('Santa Fe');
   await page.waitForFunction(()=>{const text=document.getElementById('grid')?.innerText||'';return text.includes('Artista Rock Santa Fe')&&text.includes('Soledad Pastorutti')&&text.includes('Los Palmeras')&&!text.includes('Artista Pop Córdoba')&&!text.includes('Artista Sin Provincia')});
   assert.match((await page.locator('#grid').innerText()),/Rock Santa Fe/);
   assert.doesNotMatch((await page.locator('#grid').innerText()),/Sin Provincia|Pop Córdoba/);
   await page.locator('[data-cat="musica"]').click();
   await page.locator('#musicGenre [data-genre="Rock"]').click();
   await page.waitForFunction(()=>document.querySelectorAll('#grid a.card').length===1);
   assert.match(await page.locator('#grid').innerText(),/Rock Santa Fe/);
   await province.selectOption('');
   await page.waitForFunction(()=>document.getElementById('grid')?.textContent.includes('Artista Sin Provincia'));
   assert.match(await page.locator('#grid').innerText(),/Sin Provincia/);
   const geometry=await province.evaluate(el=>{const r=el.getBoundingClientRect();return {width:r.width,height:r.height,screen:innerWidth}});
   assert.ok(geometry.height>=44,'accessible filter height at '+width);
   assert.ok(geometry.width<=width,'filter fits viewport at '+width);
   console.log('PASS ARTIST PROVINCE '+width+'px '+JSON.stringify(geometry));
   await page.close();
  }
 }finally{if(browser)await browser.close();server.kill('SIGTERM')}
}
main().catch(e=>{console.error(e);process.exitCode=1});
