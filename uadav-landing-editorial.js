if(typeof document==='object')
(function(){
 'use strict';
 const toggle=document.getElementById('editorialMenu');
 const drawer=document.getElementById('editorialDrawer');
 const close=document.getElementById('editorialClose');
 if(!toggle||!drawer||!close)return;
 function shut(returnFocus=true){
  if(drawer.open)drawer.close();
  if(returnFocus)toggle.focus({preventScroll:true});
 }
 if(typeof drawer.showModal!=='function') return;
 toggle.hidden=false;
 toggle.addEventListener('click',()=>{
  if(drawer.open)return;
  drawer.showModal();
  toggle.setAttribute('aria-expanded','true');
  close.focus();
 });
 close.addEventListener('click',()=>shut());
 drawer.addEventListener('cancel',event=>{event.preventDefault();shut();});
 const groups=[...drawer.querySelectorAll('details.revista-drawer-group')];
 for(const group of groups)group.addEventListener('toggle',()=>{if(group.open)for(const other of groups)if(other!==group)other.open=false;});
 drawer.addEventListener('close',()=>{
  toggle.setAttribute('aria-expanded','false');
  for(const group of groups)group.open=false;
  const scroller=drawer.querySelector('.revista-drawer-nav');
  if(scroller)scroller.scrollTop=0;
 });
 drawer.addEventListener('click',event=>{
  const link=event.target.closest('a[href]');
  if(link){shut(!link.hash||link.pathname!==location.pathname);return;}
  if(event.target!==drawer)return;
  const r=drawer.getBoundingClientRect();
  if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)shut();
 });
})();
(function(root){
 'use strict';
 const DRAG_THRESHOLD=7;
 function dragIntent(dx,dy,threshold=DRAG_THRESHOLD){
  const x=Math.abs(dx),y=Math.abs(dy);
  if(x<threshold&&y<threshold)return 'pending';
  return x>y?'horizontal':'vertical';
 }
 function railState(scrollLeft,scrollWidth,clientWidth){
  const limit=Math.max(0,scrollWidth-clientWidth),x=Math.min(limit,Math.max(0,scrollLeft));
  return {limit,x,overflow:limit>3};
 }
 function nextScroll(state,offsets,step,page){
  const goal=state.x+step*Math.max(1,page);
  if(goal>=state.limit)return state.limit;
  if(goal<=0)return 0;
  const ahead=offsets.filter(x=>step>0?x>state.x+3:x<state.x-3);
  return Math.max(0,Math.min(state.limit,ahead.sort((a,b)=>Math.abs(a-goal)-Math.abs(b-goal))[0]??goal));
 }
 function mountRails(doc){
  for(const rail of doc.querySelectorAll('[data-rail-scroll]')){
   if(typeof rail.scrollTo!=='function'||!('PointerEvent' in root))continue;
   const mobileOnly=rail.hasAttribute('data-mobile-rail');
   const mobile=mobileOnly?root.matchMedia('(max-width:640px)'):null;
   const controls=[...doc.querySelectorAll('[data-catalogue-step]')].filter(button=>button.getAttribute('aria-controls')===rail.id);
   let drag=null,suppressClickUntil=0;
   const read=()=>railState(rail.scrollLeft,rail.scrollWidth,rail.clientWidth);
   function sync(){
    const state=read(),overflow=(!mobile||mobile.matches)&&state.overflow;
    for(const button of controls)button.disabled=!overflow||(+button.dataset.catalogueStep<0?state.x<=2:state.x>=state.limit-2);
    rail.toggleAttribute('data-rail-overflow',overflow);
    if(mobile){if(overflow)rail.tabIndex=0;else rail.removeAttribute('tabindex');}

   }
   function move(step){
    const state=read();
    if(!state.overflow)return;
    const left=rail.getBoundingClientRect().left+rail.clientLeft;
    const offsets=[...rail.children].filter(el=>el.getClientRects().length).map(el=>el.getBoundingClientRect().left-left+state.x);
    rail.scrollTo({left:nextScroll(state,offsets,step,rail.clientWidth*.78),behavior:root.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
   }
   for(const button of controls)button.addEventListener('click',()=>move(Number(button.dataset.catalogueStep)));
   if(controls.length)rail.addEventListener('scroll',sync,{passive:true});
   rail.addEventListener('pointerdown',event=>{
    if(event.pointerType!=='mouse'||event.button!==0||!event.isPrimary)return;
    suppressClickUntil=0;
    if(mobile&&!mobile.matches||!read().overflow)return;
    drag={id:event.pointerId,x:event.clientX,y:event.clientY,left:rail.scrollLeft,active:false};
   });
   root.addEventListener('pointermove',event=>{
    if(!drag||event.pointerId!==drag.id)return;
    if(!(event.buttons&1)){finish(event);return;}
    const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
    if(!drag.active){
     const intent=dragIntent(dx,dy);
     if(intent==='pending')return;
     if(intent==='vertical'){drag=null;return;}
     drag.active=true;
     rail.setAttribute('data-rail-dragging','');
     try{rail.setPointerCapture(drag.id);}catch{}
    }
    event.preventDefault();
    rail.scrollLeft=drag.left-dx;
   },{passive:false});
   function finish(event){
    if(!drag||(event?.pointerId!==undefined&&event.pointerId!==drag.id))return;
    const active=drag.active,id=drag.id;
    drag=null;
    if(active){
     suppressClickUntil=Date.now()+700;
     rail.removeAttribute('data-rail-dragging');
     try{if(rail.hasPointerCapture(id))rail.releasePointerCapture(id);}catch{}
    }
   }
   root.addEventListener('pointerup',finish);
   root.addEventListener('pointercancel',finish);
   root.addEventListener('blur',()=>finish());
   rail.addEventListener('lostpointercapture',finish);
   rail.addEventListener('dragstart',event=>{if(drag)event.preventDefault();});
   rail.addEventListener('click',event=>{
    if(!event.detail||Date.now()>suppressClickUntil)return;
    suppressClickUntil=0;
    event.preventDefault();
    event.stopImmediatePropagation();
   },true);
   rail.addEventListener('keydown',event=>{
    if(event.target!==rail||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)||!read().overflow)return;
    event.preventDefault();
    if(event.key==='Home'||event.key==='End')rail.scrollTo({left:event.key==='Home'?0:read().limit,behavior:root.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
    else move(event.key==='ArrowRight'?1:-1);
   });
   mobile?.addEventListener('change',sync);
   root.addEventListener('resize',sync,{passive:true});
   if('ResizeObserver' in root)new root.ResizeObserver(sync).observe(rail);
   if('MutationObserver' in root)new root.MutationObserver(sync).observe(rail,{subtree:true,childList:true,attributes:true,attributeFilter:['data-nav-off','hidden','style']});
   rail.setAttribute('data-rail-enhanced','');
   sync();
  }
 }
 if(typeof module==='object'&&module.exports)module.exports={railState,nextScroll,dragIntent};
 if(root.document)mountRails(root.document);
})(typeof window==='object'?window:globalThis);

(function(root){
 'use strict';
 function advanceHeader(last,y,floor,shown,travel,locked=false){
  if(locked||y<=10)return {last:y,shown:true,travel:0};
  const delta=y-last;
  if(Math.abs(delta)<2)return {last,shown,travel};
  const sum=Math.sign(delta)===Math.sign(travel)?travel+delta:delta;
  if(sum<=-9)return {last:y,shown:true,travel:0};
  if(sum>=17&&y>floor)return {last:y,shown:false,travel:0};
  return {last:y,shown,travel:sum};
 }
 function mountHeader(doc){
  const header=doc.querySelector('.editorial-header'),drawer=doc.getElementById('editorialDrawer');
  if(!header||!drawer||!root.matchMedia||!root.requestAnimationFrame)return;
  if(header.hasAttribute('data-cinematic-header')){
   let frame=0;
   const update=()=>{frame=0;header.toggleAttribute('data-cinematic-scrolled',(root.scrollY||0)>10);};
   root.addEventListener('scroll',()=>{if(!frame)frame=root.requestAnimationFrame(update);},{passive:true});
   update();return;
  }
  const mobile=root.matchMedia('(max-width: 640px)');
  let state,frame=0,active=false;
  const y=()=>Math.max(0,Math.min(doc.documentElement.scrollHeight-root.innerHeight,root.scrollY||0));
  function draw(){
   frame=0;
   if(!active)return;
   const locked=drawer.open||!!header.querySelector(':focus-visible');
   const current=y();
   state=advanceHeader(state.last,current,Math.max(header.offsetHeight+12,72),state.shown,state.travel,locked);
   header.toggleAttribute('data-landing-headroom-scrolled',current>10);
   header.toggleAttribute('data-landing-headroom-away',!state.shown);
  }
  function request(){if(active&&!frame)frame=root.requestAnimationFrame(draw);}
  function syncMobile(){
   active=mobile.matches;
   state={last:y(),shown:true,travel:0};
   header.toggleAttribute('data-landing-headroom',active);
   header.removeAttribute('data-landing-headroom-away');
   header.toggleAttribute('data-landing-headroom-scrolled',active&&y()>10);
  }
  syncMobile();
  if(mobile.addEventListener)mobile.addEventListener('change',syncMobile);
  else mobile.addListener?.(syncMobile);
  root.addEventListener('scroll',request,{passive:true});
  header.addEventListener('focusin',request);
  if('MutationObserver' in root)new root.MutationObserver(request).observe(drawer,{attributes:true,attributeFilter:['open']});
 }
 if(typeof module==='object'&&module.exports)module.exports.advanceHeader=advanceHeader;
 if(root.document)mountHeader(root.document);
})(typeof window==='object'?window:globalThis);
