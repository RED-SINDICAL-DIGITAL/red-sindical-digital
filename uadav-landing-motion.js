(function(root){
 'use strict';
 function safeSource(raw,origin){
  const value=String(raw||'').trim();
  if(!value||/[\\\u0000-\u001f]/.test(value)||!(/^\/(?!\/)/.test(value)||/^https:\/\//i.test(value)))return '';
  try{const u=new URL(value,origin);return (u.protocol==='https:'||u.origin===origin)&&!u.username&&!u.password&&/\.(?:mp4|webm)$/i.test(u.pathname)?u.href:'';}catch{return '';}
 }
 function mount(win,doc){
  const video=doc.getElementById('landingHeroVideo'),button=doc.getElementById('landingMotionControl');
  if(!video||!button)return;
  const hero=video.closest('.landing-hero');
  const isStage=/^(?:[a-z0-9-]+\.)?uadav-stream-staging\.pages\.dev$/i.test(win.location.hostname);
  const approvedHost=isStage||/^(?:www\.)?uadavstream\.com\.ar$/i.test(win.location.hostname);
  const webm=approvedHost?safeSource('/assets/visual/landing-fotos/portada-danza-real.webm',win.location.origin):'';
  const mp4=approvedHost?safeSource('/assets/visual/landing-fotos/portada-danza-real.mp4',win.location.origin):'';
  const drawer=doc.getElementById('editorialDrawer');
  const reduced=win.matchMedia('(prefers-reduced-motion: reduce)');
  let source='',selected=null,visible=true,manuallyPaused=false,failed=false,rejected=false,
      attempting=false,playingTime=0,usingDefault=false,retriedAbort=false,retryTimer=null;
  video.muted=true;
  video.defaultMuted=true;
  video.playsInline=true;
  button.hidden=true;
  button.textContent='Pausar video';
  function wanted(){return !manuallyPaused&&!reduced.matches&&!win.navigator.connection?.saveData&&visible&&!doc.hidden&&!hero.hidden&&!drawer?.open;}
  function stop(){if(retryTimer!==null){clearTimeout(retryTimer);retryTimer=null;}playingTime++;attempting=false;button.hidden=true;video.pause();}
  function setSource(next){
   stop();source=next;failed=false;rejected=false;retriedAbort=false;video.hidden=true;
   if(video.getAttribute('src')){video.removeAttribute('src');video.load();}
  }
  function formatError(){
   if(usingDefault&&source===webm&&mp4){setSource(mp4);sync();return;}
   failed=true;stop();video.hidden=true;
  }
  function sync(){
   if(!source||failed||rejected||!wanted()){stop();return;}
   if(attempting||retryTimer!==null||!video.paused)return;
   if(video.getAttribute('src')!==source)video.src=source;
   attempting=true;
   const attempt=++playingTime;
   video.play().then(()=>{if(attempt===playingTime)attempting=false;},e=>{
    if(attempt!==playingTime)return;
    attempting=false;
    if(e?.name==='NotSupportedError'){formatError();return;}
    // An interrupted media load is not an autoplay-policy decision.
    if(e?.name==='AbortError'&&!retriedAbort&&wanted()){
     retriedAbort=true;
     retryTimer=setTimeout(()=>{retryTimer=null;sync();},200);
     return;
    }
    rejected=true;stop();video.hidden=true;
   });
  }
  function refresh(){
   const raw=String(video.dataset.configuredSource||'').trim();
   if(raw!==selected){
    selected=raw;
    usingDefault=!!mp4&&!raw;
    const supported=video.canPlayType?.('video/webm; codecs="vp9"');
    const next=usingDefault?(supported?webm:mp4):safeSource(raw,win.location.origin);
    hero.toggleAttribute('data-landing-performer-motion',usingDefault);
    setSource(next);
   }
   sync();
  }
  button.addEventListener('click',()=>{
   manuallyPaused=true;stop();video.hidden=true;
   hero.querySelector?.('[data-landing-link="hero_4_url"]')?.focus({preventScroll:true});
  });
  hero.addEventListener('click',event=>{
   if(button.hidden||event.target.closest('a,button,input,select,textarea,label,summary,[role="button"],[contenteditable]'))return;
   hero.toggleAttribute('data-motion-control-open');
  });
  doc.addEventListener('click',event=>{
   if(!hero.contains(event.target))hero.removeAttribute('data-motion-control-open');
  });
  hero.addEventListener('keydown',event=>{
   if(event.key==='Escape')hero.removeAttribute('data-motion-control-open');
  });
  video.addEventListener('playing',()=>{
   if(!wanted()){stop();return;}
   video.hidden=false;button.hidden=false;
  });
  video.addEventListener('pause',()=>{button.hidden=true;});
  video.addEventListener('error',()=>{if(video.getAttribute('src')===source)formatError();});
  video.addEventListener('uadav:hero-video-config',refresh);
  doc.addEventListener('visibilitychange',sync);
  if(drawer&&typeof win.MutationObserver==='function')new win.MutationObserver(sync).observe(drawer,{attributes:true,attributeFilter:['open']});
  reduced.addEventListener?.('change',sync);
  if('IntersectionObserver' in win)new win.IntersectionObserver(entries=>{visible=entries[0]?.isIntersecting===true;sync();},{threshold:.05}).observe(hero);
  refresh();
 }
 if(typeof module==='object'&&module.exports)module.exports={safeSource,mount};
 if(root.document)mount(root,root.document);
})(typeof window==='object'?window:globalThis);
