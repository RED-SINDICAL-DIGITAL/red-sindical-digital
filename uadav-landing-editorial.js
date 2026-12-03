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
 function railState(scrollLeft,scrollWidth,clientWidth){
  const limit=Math.max(0,scrollWidth-clientWidth);
  const x=Math.min(limit,Math.max(0,scrollLeft));
  return {limit,x,overflow:limit>3,back:x>3,next:limit-x>3};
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
   const prev=doc.querySelector('[aria-controls="'+rail.id+'"][data-rail-step="-1"]');
   const next=doc.querySelector('[aria-controls="'+rail.id+'"][data-rail-step="1"]');
   if(!prev||!next||typeof rail.scrollTo!=='function')continue;
   const controls=prev.parentElement;
   const read=()=>railState(rail.scrollLeft,rail.scrollWidth,rail.clientWidth);
   const reduced=()=>root.matchMedia('(prefers-reduced-motion: reduce)').matches;
   const sync=()=>{
    const state=read();
    prev.setAttribute('aria-disabled',String(!state.back));
    next.setAttribute('aria-disabled',String(!state.next));
    // Keep the controls readable even when a filter or resize leaves every card in view.
    controls.toggleAttribute('data-no-overflow',!state.overflow);
   };
   function move(step){
    const state=read();
    if(step>0?!state.next:!state.back)return;
    const left=rail.getBoundingClientRect().left+rail.clientLeft;
    const offsets=[...rail.children].filter(e=>e.getClientRects().length).map(e=>e.getBoundingClientRect().left-left+state.x);
    rail.scrollTo({left:nextScroll(state,offsets,step,rail.clientWidth*.78),behavior:reduced()?'instant':'smooth'});
   }
   prev.addEventListener('click',()=>move(-1)); next.addEventListener('click',()=>move(1));
   rail.addEventListener('keydown',event=>{
    if(event.target!==rail||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)||!read().overflow)return;
    event.preventDefault();
    if(event.key==='Home'||event.key==='End')rail.scrollTo({left:event.key==='Home'?0:read().limit,behavior:reduced()?'instant':'smooth'});
    else move(event.key==='ArrowRight'?1:-1);
   });
   rail.addEventListener('scroll',sync,{passive:true});
   root.addEventListener('resize',sync,{passive:true});
   if('ResizeObserver' in root)new root.ResizeObserver(sync).observe(rail);
   if('MutationObserver' in root)new root.MutationObserver(sync).observe(rail,{subtree:true,attributes:true,attributeFilter:['data-nav-off','hidden','style']});
   rail.setAttribute('data-rail-enhanced','');
   controls.hidden=false;
   sync();
  }
 }
 if(typeof module==='object'&&module.exports)module.exports={railState,nextScroll};
 if(root.document)mountRails(root.document);
})(typeof window==='object'?window:globalThis);
