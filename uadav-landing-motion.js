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
  const demo=/^(?:[a-z0-9-]+\.)?uadav-stream-staging\.pages\.dev$/i.test(win.location.hostname)?'/assets/visual/landing-fotos/portada-danza-real.mp4':'';
  const drawer=doc.getElementById('editorialDrawer');
  const reduced=win.matchMedia('(prefers-reduced-motion: reduce)');
  let source='',visible=true,manual=null,failed=false,playingTime=0;
  video.muted=true;
  video.defaultMuted=true;
  video.playsInline=true;
  function wanted(){return (manual===null?!reduced.matches&&!win.navigator.connection?.saveData:manual)&&visible&&!doc.hidden&&!hero.hidden&&!drawer?.open;}
  function toggleLabel(){button.textContent=video.paused?'Reproducir video':'Pausar video';}
  function sync(){button.hidden=!source||failed; if(!source||failed){hero.toggleAttribute('data-motion-needs-start',false);video.hidden=true;video.pause();return;}
   if(!wanted()){playingTime++;video.pause();toggleLabel();hero.toggleAttribute('data-motion-needs-start',video.hidden&&visible&&!doc.hidden&&!hero.hidden&&!drawer?.open);return;}
   if(video.getAttribute('src')!==source)video.src=source;
   const attempt=++playingTime;
   video.play().catch(()=>{if(attempt===playingTime&&video.paused){video.hidden=true;toggleLabel();hero.toggleAttribute('data-motion-needs-start',true);}});
  }
  function refresh(){const next=safeSource(video.dataset.configuredSource||demo,win.location.origin);if(next!==source){source=next;hero.toggleAttribute('data-landing-performer-motion',!!demo&&next===safeSource(demo,win.location.origin));failed=false;playingTime++;video.hidden=true;video.pause();video.removeAttribute('src');video.load();}sync();}
  button.addEventListener('click',()=>{manual=video.paused;sync();});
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
  video.addEventListener('playing',()=>{video.hidden=false;hero.toggleAttribute('data-motion-needs-start',false);toggleLabel();});
  video.addEventListener('pause',toggleLabel);
  video.addEventListener('error',()=>{if(video.getAttribute('src')){failed=true;sync();}});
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
