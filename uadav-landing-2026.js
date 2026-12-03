(function(){'use strict';document.addEventListener('click',event=>{const link=event.target.closest('a[data-enter]');if(link)window.UADAVFirstVisit?.markEntry()});window.addEventListener('beforeinstallprompt',event=>event.preventDefault());
const base=window.PLATFORM_API_BASE||window.UADAV_API_BASE;const reveal=()=>{document.documentElement.removeAttribute('data-landing-pending');document.documentElement.classList.remove('hero-loading');};if(!base){reveal();return;}const destinations={descubrir:'discover','index-v117':'discover',artistas:'artists','para-artistas':'artists','en-vivo':'live',radio:'radios',cartelera:'cartelera','bolsa-trabajo':'jobs',usuario:'profile',buscar:'search','peliculas-series':'media',podcasts:'podcasts'};
const blocks={videos:'discover',discover:'discover',creators:'artists',work:'jobs'};
let visibility={};
function applyVisibility(){
  for(const block of document.querySelectorAll('[data-landing-block]')){
    block.toggleAttribute('data-nav-off',visibility[blocks[block.dataset.landingBlock]]===false);
  }
  for(const link of document.querySelectorAll('a[href]')){
    const url=new URL(link.href,location.href);
    if(url.origin!==location.origin)continue;
    const target=url.pathname==='/app.html'?new URL(url.searchParams.get('view')||'/index-v117.html',location.origin):url;
    const key=destinations[target.pathname.split('/').pop().replace(/\.html$/,'')];
    const anchor=url.hash&&document.getElementById(url.hash.slice(1));
    const entry=link.matches('[data-landing-link="header_4_url"],[data-landing-link="hero_4_url"],[data-landing-link="devices_5_url"],[data-landing-link="footer_5_url"]')&&key==='discover';
    link.toggleAttribute('data-nav-off',(!entry&&visibility[key]===false)||!!(anchor&&(anchor.hidden||anchor.hasAttribute('data-nav-off'))));
  }
}
async function refreshVisibility(){
  try{
    const response=await fetch(base+'web_visibility',{cache:'no-store'});
    if(response.ok){const data=await response.json();visibility=data.data||data;applyVisibility()}
  }catch{}
}

// Config and public visibility are resolved together before the first landing view.
// A slow request may not redraw what the visitor has already started reading.
const pending=document.documentElement.hasAttribute('data-landing-pending');
const until=Number(window.UADAVLandingStartDeadline)||performance.now()+1250;
const ctl=new AbortController();
let config, firstVisibility, sitePages, settled=false;
function finish(){
 if(settled)return;
 settled=true;
 clearTimeout(deadline);
 ctl.abort();
 if(pending&&!document.documentElement.hasAttribute('data-landing-pending'))return;
 try{
  if(config&&window.UADAVLandingContent)window.UADAVLandingContent.apply(config,document);
  if(firstVisibility)visibility=firstVisibility;
  applyVisibility();
  if(sitePages)for(const link of document.querySelectorAll('footer [data-site-page]')){
   const url=new URL(link.href,location.href);
   if(url.origin!==location.origin)continue;
   const slug=url.pathname.slice(1).replace(/\.html$/,'');
   const page=sitePages[slug];
   if(page?.enabled===false)link.hidden=true;
  }
 }finally{reveal();}
}
const deadline=setTimeout(finish,Math.max(0,until-performance.now()));
async function read(key){
 const response=await fetch(base+key,{cache:'no-store',signal:ctl.signal});
 if(!response.ok)return null;
 const raw=await response.json();
 return raw?.data||raw||null;
}
Promise.allSettled([
 read('landing_config').then(value=>{if(!settled)config=value;}),
 read('web_visibility').then(value=>{if(!settled)firstVisibility=value;}),
 read('site_pages').then(value=>{if(!settled)sitePages=value;})
]).then(finish);
document.addEventListener('visibilitychange',()=>{if(settled&&!document.hidden)refreshVisibility()});
})();
