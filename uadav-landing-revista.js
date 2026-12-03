(function(){
 'use strict';
 if(new URLSearchParams(location.search).get('tv')!=='1')return;
 document.documentElement.setAttribute('data-revista-tv','');
 function preserveTv(link){
  if(!link?.matches('a[href]'))return;
  const url=new URL(link.href,location.href);
  if(url.origin!==location.origin||url.pathname!=='/app.html'||url.searchParams.get('tv')==='1')return;
  url.searchParams.set('tv','1');link.setAttribute('href',url.pathname+url.search+url.hash);
 }
 const scan=el=>{if(el.nodeType!==1)return;preserveTv(el);for(const link of el.querySelectorAll('a[href]'))preserveTv(link);};
 scan(document.body);
 if(typeof MutationObserver==='function')new MutationObserver(records=>{
  for(const r of records){if(r.type==='attributes')preserveTv(r.target);else for(const node of r.addedNodes)scan(node);}
 }).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['href']});
 const visible=el=>!!el.getClientRects().length&&!el.closest('[hidden],[data-nav-off]');
 const focusables=rail=>[...rail.querySelectorAll('a[href],button:not([disabled])')].filter(visible);
 document.addEventListener('keydown',event=>{
  if(event.defaultPrevented||event.altKey||event.ctrlKey||event.metaKey||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key))return;
  const tile=event.target.closest?.('a[href],button:not([disabled])'),rail=tile?.closest('[data-rail-scroll]');
  if(!rail)return;
  const dir=['ArrowLeft','ArrowUp'].includes(event.key)?-1:1;
  const items=focusables(rail),pos=items.indexOf(tile);
  let next;
  if(event.key==='ArrowLeft'||event.key==='ArrowRight')next=items[pos+dir];
  else{
   const rails=[...document.querySelectorAll('[data-rail-scroll]')].filter(visible),other=rails[rails.indexOf(rail)+dir];
   if(other){const candidates=focusables(other);next=candidates[Math.min(pos,candidates.length-1)];}
  }
  if(next){event.preventDefault();next.focus({preventScroll:true});next.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});}
 });
})();