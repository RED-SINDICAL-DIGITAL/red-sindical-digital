// Narrow, synthetic-only browser QA for PR #86. No real external requests or writes.
import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';
const base='http://127.0.0.1:8765',out='artifacts/artist-channel-qa';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
try{
 for(const size of [{name:'mobile-320',width:320,height:700},{name:'mobile',width:390,height:844},{name:'desktop',width:1365,height:900}]){
  const context=await browser.newContext({viewport:{width:size.width,height:size.height},serviceWorkers:'block'});
  let writes=0,privateReads=0;
  await context.route('**/*',route=>{
   const request=route.request(),u=new URL(request.url());
   if(request.method()!=='GET'){writes++;return route.abort()}
   if(u.origin===base&&!u.pathname.startsWith('/api/'))return route.continue();
   if(!u.pathname.includes('/api/'))return route.abort();
   const p=u.pathname.split('/api/')[1];
   if(/artist\/workspace|public\/presskit/.test(p))privateReads++;
   let data=[];
   if(p==='public/artista')data={
    id:u.searchParams.get('id'),nombre:'Artista de prueba',rubro:'Música',bio:'Presentación profesional pública.',
    ciudad:'Rosario',provincia:'Santa Fe',visible:true,estado:'publicado',
    claimed:true,claim_status:'approved',origen:'solicitud_artista',
    youtube_auto_content:false,redes:{youtube:'https://www.youtube.com/@prueba',instagram:'https://www.instagram.com/prueba/',
      facebook:'https://fake.example.com/phishing',web:'javascript:alert(1)'}
   };
   if(p==='cartelera')data=[];
   return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(data),headers:{'Access-Control-Allow-Origin':'*'}});
  });
  const page=await context.newPage();
  await page.goto(base+'/presskit.html?artist_id=ART-QA123',{waitUntil:'domcontentloaded'});
  // UADAV's default shell transparently wraps artist pages; verify actual destination.
  await page.waitForURL(url=>url.pathname==='/app.html'&&url.searchParams.get('view')==='/artista.html?id=ART-QA123',{timeout:15000});
  // Standalone mode tests the channel itself without unrelated shell requests.
  await page.goto(base+'/artista.html?standalone=1&id=ART-QA123',{waitUntil:'domcontentloaded'});
  await page.locator('#shareArtist').waitFor({state:'visible',timeout:16000});
  if(await page.getByText('Press Kit',{exact:true}).count())throw Error('Retired Press Kit still exposed');
  if(await page.getByRole('button',{name:/Compartir/}).count()!==1)throw Error('Missing or duplicated share action');
  const beforeAbout=await page.evaluate(()=>({url:location.href,title:document.querySelector('h1.title')?.textContent,aboutHidden:document.querySelector('[data-tab=about]')?.hidden,bio:document.querySelector('.artist-bio-preview')?.textContent,excerpt:document.getElementById('app')?.textContent.slice(0,320)}));
  if(beforeAbout.aboutHidden)throw Error('About tab hidden unexpectedly: '+JSON.stringify(beforeAbout));
  await page.locator('[data-tab=about]').click();
  const about=page.locator('#tab-about');
  await about.waitFor({state:'visible'});
  const links=await about.locator('.artist-socials a').evaluateAll(els=>els.map(e=>({href:e.href,label:e.textContent.trim()})));
  if(links.length!==2||!links.some(x=>x.label==='YouTube')||!links.some(x=>x.label==='Instagram'))throw Error('Public social validation failed '+JSON.stringify(links));
  if((await about.innerText()).includes('PRIVATE NOTE'))throw Error('Private records exposed in public profile');
  if(await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+3))throw Error('Horizontal overflow '+size.name);
  if(privateReads!==0||writes!==0)throw Error('Unexpected private API requests or writes '+JSON.stringify({privateReads,writes}));
  await page.screenshot({path:out+'/channel-'+size.name+'.png',fullPage:true});
  // Invalid historical link must stay same-origin at public artist directory.
  await page.goto(base+'/presskit.html?artist_id=javascript%3Aalert(1)',{waitUntil:'domcontentloaded'});
  await page.waitForURL(url=>url.pathname==='/app.html'&&url.searchParams.get('view')==='/artistas.html',{timeout:12000});
  await context.close();
  console.log('PASS isolated artist profile channel',size.name);
 }
}finally{await browser.close()}
