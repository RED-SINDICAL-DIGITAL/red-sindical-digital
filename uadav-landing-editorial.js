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
 drawer.addEventListener('close',()=>toggle.setAttribute('aria-expanded','false'));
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
   let drag=null,suppressClickUntil=0;
   const read=()=>railState(rail.scrollLeft,rail.scrollWidth,rail.clientWidth);
   function sync(){
    rail.toggleAttribute('data-rail-overflow',read().overflow);
   }
   function move(step){
    const state=read();
    if(!state.overflow)return;
    const left=rail.getBoundingClientRect().left+rail.clientLeft;
    const offsets=[...rail.children].filter(el=>el.getClientRects().length).map(el=>el.getBoundingClientRect().left-left+state.x);
    rail.scrollTo({left:nextScroll(state,offsets,step,rail.clientWidth*.78),behavior:root.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
   }
   rail.addEventListener('pointerdown',event=>{
    if(event.pointerType!=='mouse'||event.button!==0||!event.isPrimary)return;
    suppressClickUntil=0;
    if(!read().overflow)return;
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
   root.addEventListener('resize',sync,{passive:true});
   if('ResizeObserver' in root)new root.ResizeObserver(sync).observe(rail);
   if('MutationObserver' in root)new root.MutationObserver(sync).observe(rail,{subtree:true,attributes:true,attributeFilter:['data-nav-off','hidden','style']});
   rail.setAttribute('data-rail-enhanced','');
   sync();
  }
 }
 if(typeof module==='object'&&module.exports)module.exports={railState,nextScroll,dragIntent};
 if(root.document)mountRails(root.document);
})(typeof window==='object'?window:globalThis);
