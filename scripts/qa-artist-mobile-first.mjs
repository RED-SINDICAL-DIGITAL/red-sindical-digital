// Static browser QA against synthetic public artist data, no production writes.
import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';
const root='http://127.0.0.1:8765',out='artifacts/artist-mobile-first';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
try{
 for(const viewport of [{name:'phone-320',width:320,height:700},{name:'phone-393',width:393,height:852},{name:'desktop',width:1280,height:800}]){
  const context=await browser.newContext({viewport:{width:viewport.width,height:viewport.height},serviceWorkers:'block'});
  let writes=0,privateReads=0;
  await context.route('**/*',route=>{
   const r=route.request(),u=new URL(r.url());
   if(r.method()!=='GET'){writes++;return route.abort()}
   if(u.origin===root&&!u.pathname.startsWith('/api/'))return route.continue();
   if(!u.pathname.includes('/api/'))return route.abort();
   const p=u.pathname.split('/api/')[1];
   if(p.includes('artist/workspace')||p.includes('public/presskit'))privateReads++;
   let data=[];
   if(p==='public/artista'){
    data={id:'ART-QA123',nombre:'Buenas Canciones de Todos los Tiempos',rubro:'Música',ciudad:'Rosario',
     bio:'Canciones de todos los tiempos, grandes discos, clásicos e historias musicales.',
     foto:'/icon_192.png',portada:'/assets/uadav-share-card.png',visible:true,claimed:true,claim_status:'approved',
     youtube_auto_content:false,
     auto_content:[
      {id:'dQw4w9WgXcQ',title:'Episodio 03',provider:'youtube',thumbnail:'/assets/uadav-share-card.png',kind:'videos'},
      {id:'y6120QOlsfU',title:'Episodio 02',provider:'youtube',thumbnail:'/assets/uadav-share-card.png',kind:'videos'},
      {id:'9bZkp7q19f0',title:'Episodio 01',provider:'youtube',thumbnail:'/assets/uadav-share-card.png',kind:'videos'}]
    };
    data.youtube_auto_content=true;
   }
   return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(data),headers:{'Access-Control-Allow-Origin':'*'}});
  });
  const page=await context.newPage();
  await page.goto(root+'/artista.html?standalone=1&id=ART-QA123',{waitUntil:'domcontentloaded'});
  await page.locator('#shareArtist').waitFor({state:'visible',timeout:12000});
  await page.locator('.artist-featured .tile').first().waitFor({state:'visible',timeout:12000});
  const info=await page.evaluate(()=>{
   const hero=document.querySelector('.hero'),main=document.querySelector('.main'),rail=document.querySelector('.artist-featured>.rail'),
    actions=document.querySelector('.artist-actions'),title=document.querySelector('.title');
   return {
    heroHeight:Math.round(hero.getBoundingClientRect().height),
    contentTop:Math.round(main.getBoundingClientRect().top),
    railDisplay:getComputedStyle(rail).display,
    railScroll:rail.scrollWidth>rail.clientWidth+4,
    actionsVisible:['playArtist','followArtist','shareArtist'].every(id=>{
     const el=document.getElementById(id);return !!el&&el.getBoundingClientRect().width>0
    }),
    titleVisible:title.getBoundingClientRect().width>0,
    slices:Object.fromEntries(['.top','.hero-inner','.artist-head','.title','.meta','.artist-bio-preview','.artist-bio-more','.artist-actions','.tabs-wrap'].map(sel=>{const e=document.querySelector(sel);return [sel,e?Math.round(e.getBoundingClientRect().height):null]})),
    overflow:document.documentElement.scrollWidth>window.innerWidth+3
   };
  });
  await page.screenshot({path:out+'/'+viewport.name+'.png',fullPage:true});
  console.log('LAYOUT',viewport.name,JSON.stringify(info));
  if(info.overflow||!info.actionsVisible||!info.titleVisible)throw Error('Mobile channel visibility/overflow '+viewport.name+' '+JSON.stringify(info));
  if(viewport.width<=700){
   if(info.heroHeight>420||info.contentTop>515)throw Error('Hero pushes media below fold '+viewport.name+' '+JSON.stringify(info));
   if(info.railDisplay!=='flex'||!info.railScroll)throw Error('Featured rail must scroll '+viewport.name+' '+JSON.stringify(info));
  }else if(info.railDisplay==='flex')throw Error('Desktop grid replaced unexpectedly');
  if(writes||privateReads)throw Error('Unexpected writes/private access');
  await page.screenshot({path:out+'/'+viewport.name+'.png',fullPage:true});
  console.log('PASS compact artist channel',viewport.name,JSON.stringify(info));
  await context.close();
 }
}finally{await browser.close()}
