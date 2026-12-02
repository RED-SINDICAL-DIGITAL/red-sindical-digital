'use strict';
const {chromium}=require('playwright');
const {spawn}=require('node:child_process');
const assert=require('node:assert/strict');
const ORIGIN='http://127.0.0.1:8765';
async function main(){
 const server=spawn('python3',['-m','http.server','8765','--bind','127.0.0.1'],{stdio:'ignore'});
 let browser;
 try{
  for(let i=0;i<45;i++){try{if((await fetch(ORIGIN+'/index-v117.html')).ok)break}catch{}await new Promise(r=>setTimeout(r,150))}
  browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  for(const width of [320,393,768,1365]){
   const page=await browser.newPage({viewport:{width,height:850},serviceWorkers:'block'});
   await page.route('**/*',route=>{
    const url=route.request().url();
    if(url.startsWith(ORIGIN))return route.continue();
    return route.abort();
   });
   await page.goto(ORIGIN+'/app.html?view=%2Findex-v117.html',{waitUntil:'domcontentloaded'});
   const frame=page.frameLocator('#view');
   await frame.locator('body[data-page="index-v117"]').waitFor({state:'attached',timeout:15000});
   await frame.locator('body').evaluate(body=>{
     const s=document.createElement('section');s.id='qaReadableTitles';s.className='shell section';
     s.innerHTML='<div class="rail"><article class="card"><button type="button" class="homeCardOpen" aria-label="Reproducir muestra"><span class="thumb"></span><span class="meta"><b>Una canción con un nombre especialmente largo que necesita dos líneas para poder reconocerse</b><span>Artista de ejemplo</span></span></button><button type="button" class="saveCard" aria-label="Guardar en Favoritos">♡</button></article></div>';
     body.appendChild(s);
   });
   const details=await frame.locator('#qaReadableTitles .card').evaluate(card=>{
     const title=card.querySelector('.meta b'),button=card.querySelector('.saveCard'),rail=card.closest('.rail');
     const titleBox=title.getBoundingClientRect(),fav=button.getBoundingClientRect(),cardBox=card.getBoundingClientRect();
     const style=getComputedStyle(title);
     return {clamp:style.webkitLineClamp,whiteSpace:style.whiteSpace,overflow:style.overflow,
       titleHeight:titleBox.height,titleLineHeight:parseFloat(style.lineHeight),
       favoriteWidth:fav.width,favoriteHeight:fav.height,cardWidth:cardBox.width,
       scrollWidth:rail.scrollWidth,clientWidth:rail.clientWidth};
   });
   assert.equal(details.clamp,'2','2-line clamp at '+width);
   assert.equal(details.whiteSpace,'normal','long title can wrap at '+width);
   assert.ok(details.titleHeight>details.titleLineHeight*1.5,'long title actually wraps at '+width);
   assert.ok(details.titleHeight<=details.titleLineHeight*2.3,'long title does not exceed 2 lines at '+width);
   assert.ok(details.favoriteWidth>=40&&details.favoriteHeight>=40,'favorite stays touch-friendly at '+width);
   await frame.locator('#qaReadableTitles .saveCard').click();
   await frame.locator('#qaReadableTitles .homeCardOpen').click();
   console.log('PASS EXPLORE '+width+'px '+JSON.stringify(details));
   await page.close();
  }
 }finally{if(browser)await browser.close();server.kill('SIGTERM')}
}
main().catch(e=>{console.error(e);process.exitCode=1});
