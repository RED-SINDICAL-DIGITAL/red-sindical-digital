(function(){
 'use strict';
 const section=document.getElementById('preguntas-frecuentes'),api=window.PLATFORM_API_BASE||window.UADAV_API_BASE,model=window.UADAVLandingContent;
 if(!section||!api||!model)return;
 const ctl=new AbortController(),deadline=setTimeout(()=>ctl.abort(),2500);
 fetch(api+'landing_config',{signal:ctl.signal,cache:'no-store',credentials:'omit'}).then(r=>r.ok?r.json():null).then(data=>{
  const config=data?.data||data;
  if(!config||typeof config!=='object')return;
  const values=model.values(config);
  for(const el of section.querySelectorAll('[data-landing-text]')){
   const text=values[el.dataset.landingText];
   if(typeof text==='string'&&text.trim())el.textContent=text;
  }
 }).catch(()=>{}).finally(()=>clearTimeout(deadline));
})();