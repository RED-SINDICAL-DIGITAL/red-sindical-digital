'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {spawn}=require('node:child_process');
const origin='http://127.0.0.1:8766';
const rows=[
 {id:'1',nombre:'Artista Uno',rubro:'Música',genero:'Rock'},
 {id:'2',nombre:'Artista Dos',rubro:'Acrobacia'},
 {id:'3',nombre:'Artista Tres',rubro:'Magia'},
 {id:'4',nombre:'Artista Cuatro',rubro:'Humor'},
 {id:'5',nombre:'Artista Cinco',rubros:['Títeres','Teatro']},
 {id:'6',nombre:'Artista Seis',rubro:'Creadores de contenido'},
 {id:'7',nombre:'Artista Siete',rubro:'Creador'},
 {id:'8',nombre:'Artista Privado',rubro:'Danza',visible:false},
 {id:'discover:fake',nombre:'Canal Externo',rubro:'Locución',discovered:true}
];
(async()=>{
 const server=spawn('python3',['-m','http.server','8766','--bind','127.0.0.1'],{stdio:'ignore'});
 let browser;
 try{
  for(let i=0;i<40;i++){try{if((await fetch(origin+'/artistas.html')).ok)break}catch{}await new Promise(r=>setTimeout(r,100))}
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN||undefined,args:['--no-sandbox']});
  for(const width of [320,393,1365]){
   const page=await browser.newPage({viewport:{width,height:820},serviceWorkers:'block'});
   const failures=[];page.on('pageerror',err=>failures.push(err.message));
   await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.pathname.includes('/api/')){
     return route.fulfill({json:/\/artistas$/.test(url.pathname)?rows:{popular_music_enabled:false}});
    }
    return url.origin===origin?route.continue():route.abort();
   });
   const go=(query='')=>page.goto(origin+'/artistas.html?standalone=1'+query);
   await go();
   await page.waitForSelector('[data-cat="musica"]');
   assert.equal(await page.locator('#artistCategoryRow > button[data-cat]').count(),5);
   for(const absent of ['danza','locucion'])assert.equal(await page.locator('[data-cat="'+absent+'"]').count(),0);
   assert.equal(await page.locator('[data-cat="teatro"]').isVisible(),false);
   await page.locator('#artistMoreCategories').focus();
   await page.keyboard.press('Enter');
   await page.locator('[data-cat="titeres"]').click();
   assert.equal(await page.locator('[data-cat="titeres"]').getAttribute('aria-pressed'),'true');
   assert.match(await page.locator('#grid').innerText(),/Artista Cinco/);
   assert.equal(await page.locator('#grid .card').count(),1);
   await page.locator('[data-cat="creador"]').click();
   assert.match(await page.locator('#grid').innerText(),/Artista Seis/);
   assert.doesNotMatch(await page.locator('#grid').innerText(),/Artista Siete/);
   await go('&cat=circo&especialidad=acrobacia');
   await page.waitForSelector('[data-specialty="acrobacia"][aria-pressed="true"]');
   assert.equal(await page.locator('[data-specialty="trapecio"]').count(),0);
   assert.match(await page.locator('#grid').innerText(),/Artista Dos/);
   assert.equal(await page.locator('#grid .card').count(),1);
   await go('&cat=teatro');
   await page.waitForSelector('[data-cat="teatro"][aria-pressed="true"]');
   assert.equal(await page.locator('#grid .card').count(),1);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   assert.deepEqual(failures,[]);
   await page.close();
   console.log('PASS rubros '+width+'px');
  }
 }finally{await browser?.close();server.kill('SIGTERM')}
})().catch(e=>{console.error(e);process.exitCode=1});
