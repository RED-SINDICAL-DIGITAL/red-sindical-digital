(function(){'use strict';document.addEventListener('click',event=>{const link=event.target.closest('a[data-enter]');if(link&&!event.defaultPrevented)window.UADAVFirstVisit?.markEntry()});window.addEventListener('beforeinstallprompt',event=>event.preventDefault());
const base=window.PLATFORM_API_BASE||window.UADAV_API_BASE;const reveal=()=>{document.documentElement.removeAttribute('data-landing-pending');document.documentElement.classList.remove('hero-loading');};if(!base){reveal();return;}const destinations={descubrir:'discover','index-v117':'discover',artistas:'artists',artista:'artists','para-artistas':'artists','en-vivo':'live',radio:'radios',cartelera:'cartelera','bolsa-trabajo':'jobs',usuario:'profile',buscar:'search','peliculas-series':'media',podcasts:'podcasts'};
const blocks={videos:'discover',discover:'discover',creators:'artists',work:'jobs'};
const optionalKeys=new Set(['live','radios','media','cartelera','podcasts']);
let visibility={},visibilityKnown=false,editorialSceneIds='',liveConfig=null;
let bootVisibilityPending=true,retryTimer=null,visibilityRefresh=null;
const syncLiveSpot=()=>window.UADAVLandingLiveSpot?.sync(document,liveConfig,visibilityKnown?visibility:null);
const cleanPath=path=>path.replace(/\.html$/i,'').replace(/\/$/,'');
function applyVisibility(){
  for(const block of document.querySelectorAll('[data-landing-block]')){
    block.toggleAttribute('data-nav-off',visibility[blocks[block.dataset.landingBlock]]===false);
  }
  for(const node of document.querySelectorAll('[data-landing-module]'))node.toggleAttribute('data-nav-off',!visibilityKnown||visibility[node.dataset.landingModule]===false);
  for(const link of document.querySelectorAll('a[href]')){

    let url,target;
    try{
      url=new URL(link.href,location.href);
      if(url.origin!==location.origin)continue;
      target=cleanPath(url.pathname)==='/app'?new URL(url.searchParams.get('view')||'/index-v117.html',location.origin):url;
    }catch{continue;}
    const key=destinations[cleanPath(target.pathname).split('/').pop()];
    const nestedRadio=key==='live'&&target.hash==='#radios';
    let localAnchorOff=false;
    if(url.hash&&cleanPath(url.pathname)===cleanPath(location.pathname)){
      let anchor;
      try{anchor=document.getElementById(decodeURIComponent(url.hash.slice(1)));}catch{}
      localAnchorOff=!anchor||anchor.hidden||!!anchor.closest('[hidden],[data-nav-off]');
    }
    const entry=link.matches('[data-landing-link="header_4_url"],[data-landing-link="hero_4_url"],[data-landing-link="devices_5_url"],[data-landing-link="footer_5_url"]')&&key==='discover';
    link.toggleAttribute('data-nav-off',(!visibilityKnown&&optionalKeys.has(key))||(!entry&&visibility[key]===false)||(nestedRadio&&visibility.radios===false)||localAnchorOff);
  }
  if(visibilityKnown)document.documentElement.setAttribute?.('data-landing-visibility-known','');
  syncLiveSpot();
  window.UADAVLandingScene?.sync(base,editorialSceneIds,visibilityKnown&&visibility.artists!==false&&visibility.discover!==false);
}
function acceptVisibility(value){
  if(!value||typeof value!=='object'||Array.isArray(value))return false;
  visibility=value;visibilityKnown=true;return true;
}
const visibilitySignal=()=>typeof AbortSignal==='function'&&typeof AbortSignal.timeout==='function'?AbortSignal.timeout(12000):null;
async function refreshVisibility(){
  const dataReady=window.UADAVLandingLiveSpot?read('landing_config',visibilitySignal()).catch(()=>null):Promise.resolve(null);
  liveConfig=null;syncLiveSpot();
  try{
    const next=await read('web_visibility',visibilitySignal());
    if(!acceptVisibility(next))return;
    applyVisibility();
    const nextLive=await dataReady;
    liveConfig=nextLive;syncLiveSpot();
  }catch{}
}

// One active-tab retry after startup failure. A tab return can use the same
// attempt, but must not race startup or fork a refresh already in progress.
function requestVisibilityRefresh(){
  if(bootVisibilityPending||visibilityRefresh)return;
  if(retryTimer!==null){clearTimeout(retryTimer);retryTimer=null;}
  visibilityRefresh=refreshVisibility().finally(()=>{visibilityRefresh=null;});
}
function completeBootVisibility(value){
  bootVisibilityPending=false;
  if(acceptVisibility(value)){if(settled)applyVisibility();return;}
  retryTimer=setTimeout(()=>{
    retryTimer=null;
    if(!document.hidden)requestVisibilityRefresh();
  },1000);
}

// Config and public visibility are resolved together before the first landing view.
// A slow request may not redraw what the visitor has already started reading.
const pending=document.documentElement.hasAttribute('data-landing-pending');
const until=Number(window.UADAVLandingStartDeadline)||performance.now()+1250;
const ctl=new AbortController();
let config,sitePages,settled=false;
function finish(){
 if(settled)return;
 settled=true;
 clearTimeout(deadline);
 ctl.abort();
 if(pending&&!document.documentElement.hasAttribute('data-landing-pending'))return;
 try{
  if(config&&window.UADAVLandingContent){
   const applied=window.UADAVLandingContent.apply(config,document);
   editorialSceneIds=applied?.scene_editorial_ids||'';
  }
  liveConfig=config;applyVisibility();
  if(sitePages)for(const link of document.querySelectorAll('[data-site-page]')){
   const url=new URL(link.href,location.href);
   if(url.origin!==location.origin)continue;
   const slug=cleanPath(url.pathname).replace(/^\//,'');
   const page=sitePages[slug];
   if(page?.enabled===false)link.hidden=true;
  }
 }finally{reveal();}
}
const deadline=setTimeout(finish,Math.max(0,until-performance.now()));
async function read(key,signal=ctl.signal){
 const response=await fetch(base+key,{cache:'no-store',signal});
 if(!response.ok)return null;
 const raw=await response.json();
 return raw?.data||raw||null;
}
Promise.allSettled([
 read('landing_config').then(value=>{if(!settled)config=value;}),
 // Availability can settle independently after the shorter layout deadline.
 read('web_visibility',visibilitySignal()).then(completeBootVisibility,()=>completeBootVisibility(null)),
 read('site_pages').then(value=>{if(!settled)sitePages=value;})
]).then(finish);
document.addEventListener('visibilitychange',()=>{if(settled&&!document.hidden)requestVisibilityRefresh()});
})();
