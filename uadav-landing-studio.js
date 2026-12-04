(function(){
 'use strict';
 const detail=document.getElementById('studioDetails'),search=document.getElementById('studioSearch');
 if(!detail||!search||typeof detail.showModal!=='function')return;
 const openers=new WeakMap(),searchOrigin=document.querySelector('[data-studio-search]');
 function show(dialog,opener){
  openers.set(dialog,opener);
  dialog.showModal();
  const interior=dialog.querySelector('.studio-detail-scroller');
  if(interior)interior.scrollTop=0;
 }
 for(const dialog of [detail,search]){
  dialog.querySelector('[data-studio-close]')?.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',event=>{
   if(event.target!==dialog)return;
   const r=dialog.getBoundingClientRect();
   if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();
  });
  dialog.addEventListener('close',()=>openers.get(dialog)?.focus({preventScroll:true}));
 }
 const action=document.getElementById('studioDetailLink');
 const detailVisible=trigger=>trigger?.getClientRects().length&&!trigger.closest('[hidden],[data-nav-off]');
 action.addEventListener('click',event=>{
  if(!detailVisible(openers.get(detail))){event.preventDefault();detail.close();}
  else if(new URL(action.href).pathname!=='/app.html')event.stopPropagation();
 });
 for(const trigger of document.querySelectorAll('a[data-studio-detail]')){
  trigger.setAttribute('aria-haspopup','dialog');
  trigger.addEventListener('click',event=>{
   if(event.defaultPrevented||event.button||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||!detailVisible(trigger))return;
   const title=trigger.querySelector('strong')?.textContent?.trim();
   const path=new URL(trigger.href,location.href);
   if(!title||path.origin!==location.origin||!(path.pathname==='/guia.html'||(path.pathname==='/app.html'&&path.searchParams.get('view'))))return;
   document.getElementById('studioDetailTitle').textContent=title;
   document.getElementById('studioDetailText').textContent=trigger.dataset.studioDetail;
   document.getElementById('studioDetailAction').textContent=trigger.dataset.studioAction;
   action.setAttribute('href',path.pathname+path.search+path.hash);
   const art=trigger.querySelector('.studio-poster-art');
   const triggerPhoto=art?.querySelector('img');
   const detailPhoto=detail.querySelector('.studio-detail-art img');
   if(detailPhoto){
    detailPhoto.hidden=!triggerPhoto;
    if(triggerPhoto){detailPhoto.src=triggerPhoto.currentSrc||triggerPhoto.src;detailPhoto.style.objectPosition=triggerPhoto.style.objectPosition;}
    else detailPhoto.removeAttribute('src');
   }
   const preview=detail.querySelector('.studio-detail-art'),symbol=detail.querySelector('.studio-detail-symbol');
   preview.hidden=!art;
   symbol.hidden=!!art;
   symbol.replaceChildren();
   detail.toggleAttribute('data-detail-benefit',!art);
   if(art)for(const key of ['--x','--y','--detail-photo','--detail-position'])preview.style.setProperty(key,art.style.getPropertyValue(key));
   else{
    const icon=trigger.querySelector('svg');
    if(icon)symbol.append(icon.cloneNode(true));
   }
   show(detail,trigger);
   event.preventDefault();
   if(document.documentElement.hasAttribute('data-revista-tv'))action.focus();
  });
 }
 searchOrigin?.addEventListener('click',event=>{
  if(event.button||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
  event.preventDefault();
  show(search,searchOrigin);
 });
 document.getElementById('studioSearchForm')?.addEventListener('submit',event=>{
  event.preventDefault();
  const q=document.getElementById('studioQuery').value.trim();
  if(!q)return;
  const view='/buscar.html?'+new URLSearchParams({q});
  window.UADAVFirstVisit?.markEntry();
  location.assign('/app.html?view='+encodeURIComponent(view));
 });
})();