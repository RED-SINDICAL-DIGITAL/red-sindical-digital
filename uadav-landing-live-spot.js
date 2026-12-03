((root,factory)=>{
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./uadav-landing-live.js'));
 else if(root.UADAVLandingLive)root.UADAVLandingLiveSpot=factory(root.UADAVLandingLive);
})(typeof globalThis==='object'?globalThis:this,live=>{
 'use strict';
 const markerId='landingManualLive', titleId='landingManualLiveTitle';
 const rendererByDoc=new WeakMap();
 function create(doc,clock=Date.now,schedule=setTimeout,cancel=clearTimeout){
  let savedConfig=null,savedVisibility=null,timer=null,cardKey='';
  const html=(tag,className,text)=>{
   const el=doc.createElement(tag);el.className=className;if(text)el.textContent=text;return el;
  };
  function refresh(){
   if(timer!==null){cancel(timer);timer=null;}
   const host=doc.getElementById(markerId);
   if(!host)return;
   const now=clock(),slot=live.select(savedConfig,now,savedVisibility);
   const key=slot?JSON.stringify([slot.kind,slot.title,slot.href]):'';
   if(!slot){
    host.hidden=true;
    if(cardKey){host.removeAttribute('aria-labelledby');host.replaceChildren();}
   }else{
    if(key!==cardKey||!host.firstChild){
     const kicker=html('span','landing-live-kicker','En vivo');
     const title=html('h2','landing-live-title',slot.title);title.id=titleId;
     const link=html('a','landing-live-action',slot.source==='radio'?'Escuchar radio':'Ver en UADAV Stream');
     link.setAttribute('href',slot.href);
     host.setAttribute('aria-labelledby',titleId);
     host.replaceChildren(kicker,title,link);
    }
    host.hidden=false;
   }
   cardKey=key;
   if(savedVisibility?.live!==true)return;
   const times=live.slots(savedConfig).map(live.normalize).filter(row=>row&&(row.source!=='radio'||savedVisibility.radios===true)).flatMap(row=>[row.startsAt,row.endsAt]).filter(time=>time>now);
   if(times.length)timer=schedule(refresh,Math.max(1,Math.min(...times,now+2147483647)-now));
  }
  doc.addEventListener?.('visibilitychange',()=>{if(!doc.hidden)refresh()});
  doc.defaultView?.addEventListener?.('pageshow',refresh);
  return {
   sync(config,visibility){savedConfig=config;savedVisibility=visibility;refresh();}
  };
 }
 function sync(doc,config,visibility){
  if(!doc||!doc.getElementById(markerId))return;
  let widget=rendererByDoc.get(doc);
  if(!widget){widget=create(doc);rendererByDoc.set(doc,widget);}
  widget.sync(config,visibility);
 }
 return Object.freeze({create,sync});
});
