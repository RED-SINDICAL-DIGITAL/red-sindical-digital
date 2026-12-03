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
