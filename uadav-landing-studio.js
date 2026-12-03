(function(){
 'use strict';
 const detail=document.getElementById('studioDetails'),search=document.getElementById('studioSearch');
 if(!detail||!search||typeof detail.showModal!=='function')return;
 const openers=new WeakMap(),searchOrigin=document.querySelector('[data-studio-search]');
 function show(dialog,opener){
  openers.set(dialog,opener);
  dialog.showModal();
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
 for(const trigger of document.querySelectorAll('[data-studio-detail]')){
  const tile=trigger.parentElement.querySelector('.studio-tile-link');
  const art=tile?.querySelector('.studio-poster-art');
  const title=tile?.querySelector('strong')?.textContent;
  if(!tile||!title||!art)continue;
  trigger.hidden=false;
  trigger.addEventListener('click',()=>{
   if(tile.hasAttribute('data-nav-off')||!tile.getClientRects().length)return;
   const path=new URL(tile.href,location.href);
   if(path.origin!==location.origin||path.pathname!=='/app.html'||!path.searchParams.get('view'))return;
   document.getElementById('studioDetailTitle').textContent=title;
   document.getElementById('studioDetailText').textContent=trigger.dataset.studioDetail;
   document.getElementById('studioDetailLink').setAttribute('href',path.pathname+path.search);
   const preview=detail.querySelector('.studio-detail-art');
   for(const key of ['--x','--y'])preview.style.setProperty(key,art.style.getPropertyValue(key));
   show(detail,trigger);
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