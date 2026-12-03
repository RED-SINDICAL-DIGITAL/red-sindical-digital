'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{spawn}=require('node:child_process');
const origin='http://127.0.0.1:8768';
(async()=>{
 const server=spawn('python3',['-m','http.server','8768','--bind','127.0.0.1'],{stdio:'ignore'});let br;
 try{
  for(let i=0;i<40;i++){try{if((await fetch(origin+'/app.html')).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
  br=await chromium.launch({args:['--no-sandbox']});
  const cx=await br.newContext({viewport:{width:393,height:820},hasTouch:true,isMobile:true,serviceWorkers:'block'});
  const page=await cx.newPage();
  await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
  await page.goto(origin+'/app.html?view=%2Findex-v117.html');
  await page.waitForFunction(()=>!!window.UADAVShellHost);
  const dock=page.locator('#mediaDock'),tools=dock.locator('.tools'),cdp=await cx.newCDPSession(page);
  async function swipe(x,y,dx,dy){
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
   for(let i=1;i<=5;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+dx*i/5,y:y+dy*i/5}]});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }
  for(const dx of [100,-100]){
   assert.equal(await page.evaluate(()=>window.UADAVShellHost.playContent({videoId:'8WYuNIjyXUA',title:'QA offline'})),true);
   await tools.waitFor({state:'visible'});
   const b=await tools.boundingBox();const x=b.x+b.width/2,y=b.y+b.height/2;
   assert.ok(await page.evaluate(({x,y})=>{const e=document.elementFromPoint(x,y);return !!e?.closest('#mediaDock .tools')&&!e.closest('button');},{x,y}));
   await swipe(x,y,dx,2);
   assert.equal(await page.evaluate(()=>window.UADAVShellHost.playbackState().media),null);
  }
  console.log('Dos gestos táctiles de cierre confirmados en la cabecera, sin red externa.');
 }finally{if(br)await br.close();server.kill('SIGTERM')}
})().catch(e=>{console.error(e);process.exitCode=1});
