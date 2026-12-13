// White-label runtime · CORE compatible with legacy UADAV globals.
(() => {
  'use strict';
  const logoStyle=document.createElement('style');logoStyle.textContent='[data-brand-icon]{color:#36c6f4!important}.uadav-wordmark{display:inline-flex;align-items:center;gap:.25em;font-weight:800;white-space:nowrap}.uadav-wordmark [data-brand-name]{color:inherit}';document.head.appendChild(logoStyle);
  const API = window.PLATFORM_API_BASE || window.UADAV_API_BASE || '/api/';
  const routes = {"index.html":["home"],"index-v117.html":["home"],"descubrir.html":["discover"],"buscar.html":["discover"],"usuario.html":["profile"],"biblioteca.html":["library"],"playlists.html":["playlists"],"peliculas-series.html":["media"],"media.html":["media"],"pelicula.html":["media"],"serie.html":["media"],"shorts.html":["shorts"],"artistas.html":["artists"],"artista.html":["artists"],"gestionar-artista.html":["artists"],"mi-espacio-artista.html":["artists"],"reclamar-artista.html":["artists"],"sumate-artista.html":["artists"],"soy-artista.html":["artists"],"para-artistas.html":["artists"],"radio.html":["radio"],"radio-studio.html":["radio_studio"],"podcasts.html":["podcasts"],"en-vivo.html":["iptv"],"tv.html":["iptv"],"cartelera.html":["events"],"evento.html":["events"],"publicar-evento.html":["events"],"trabajo.html":["jobs"],"bolsa-trabajo.html":["jobs"],"marketplace.html":["marketplace"],"contratar-artista.html":["marketplace"],"planes-artistas.html":["pro"],"cct.html":["union"]};
  const defaults = {"home":true,"discover":true,"profile":true,"library":true,"playlists":true,"media":true,"shorts":true,"artists":true,"radio":true,"radio_requests":true,"radio_chat":true,"radio_studio":true,"podcasts":true,"iptv":true,"events":true,"jobs":true,"marketplace":true,"ticketing":false,"pro":true,"ads":true,"union":false};
  const unwrap = value => value && typeof value === 'object' ? (value.data || value.config || value) : {};
  const pageKey = path => {const name=path.toLowerCase().split('/').pop()||'index';return /\.html$/.test(name)?name:name+'.html'};
  const disabled = key => key==='en-vivo.html'?window.PlatformModules.radio===false&&window.PlatformModules.iptv===false:window.UADAVModulePolicy?!!window.UADAVModulePolicy.disabled(key,window.PlatformModules):(routes[key] || []).some(module => window.PlatformModules[module] === false);
  const up = (sel, attr, val) => {
    if (val === undefined || val === null) return;
    document.querySelectorAll(sel).forEach(el => attr ? el.setAttribute(attr,val) : el.textContent = val);
  };
  const safeURL = value => {
    if (!value) return '';
    try { const url = new URL(value,location.href); return /^https?:$/.test(url.protocol) ? url.href : ''; }
    catch (_) { return ''; }
  };
  const meta = (name,value,property=false) => {
    if (!value) return;
    let el = document.head.querySelector('meta['+(property?'property':'name')+'="'+name+'"]');
    if (!el) { el=document.createElement('meta'); el.setAttribute(property?'property':'name',name); document.head.appendChild(el); }
    el.content = String(value);
  };
  const link = (rel,value) => {
    const href = value && safeURL(value); if (!href) return;
    let el = document.head.querySelector('link[rel="'+rel+'"]');
    if (!el) { el=document.createElement('link'); el.rel=rel; document.head.appendChild(el); }
    el.href=href;
  };
  async function read(path,local=false) {
    const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),10000);
    try { const r=await fetch(local?path:API+path,{cache:'no-store',signal:ctl.signal}); return r.ok?unwrap(await r.json()):{}; }
    catch (_) { return {}; } finally { clearTimeout(timer); }
  }
  function applyNavigation(root=document) {
    root.querySelectorAll('a[href],[data-route],[data-platform-module],[data-module]').forEach(el => {
      if(el.matches('.brand'))return;
      let off=false;
      const explicit=el.getAttribute('data-platform-module')||el.getAttribute('data-module');
      if (explicit) off=window.PlatformModules[explicit]===false;
      if(el.hasAttribute('data-route'))off=off||disabled(pageKey(new URL(el.getAttribute('data-route'),location.href).pathname));
      if (el.matches('a[href]')) {
        try { const url=new URL(el.getAttribute('href'),location.href); if(url.origin===location.origin) off=off||disabled(pageKey(url.pathname)); } catch (_) {}
      }
      if(off) { el.hidden=true;el.style.setProperty('display','none','important'); el.setAttribute('aria-hidden','true'); el.setAttribute('data-platform-disabled','true'); }
      else if(el.hasAttribute('data-platform-disabled')) { el.hidden=false;el.style.removeProperty('display'); el.removeAttribute('aria-hidden'); el.removeAttribute('data-platform-disabled'); }
    });
    const mobile=root.getElementById?.('mobile');if(mobile&&!mobile.querySelector('[data-nav-visibility]')){const count=[...mobile.querySelectorAll('button')].filter(b=>!b.hidden&&!b.hasAttribute('data-nav-off')&&b.style.display!=='none').length;mobile.style.setProperty('grid-template-columns','repeat('+Math.max(1,count)+',minmax(0,1fr))','important')}
  }
  function unavailable(brand) {
    // Build with DOM APIs: brand names are text, never executable markup.
    const main=document.createElement('main'); main.style.cssText='max-width:560px;margin:15vh auto;padding:28px;text-align:center;color:#fff;font-family:system-ui';
    const title=document.createElement('h1');title.textContent='Módulo no disponible';
    const text=document.createElement('p');text.textContent='Esta función no está habilitada en '+brand.name+'.';
    const back=document.createElement('a');back.href='/app.html';back.textContent='Volver al inicio';back.style.cssText='display:inline-block;padding:11px 16px;border-radius:999px;background:var(--platform-primary);color:white';
    main.append(title,text,back);document.body.replaceChildren(main);document.body.style.background='#050608';
  }
  async function boot() {
    const [head,cfg,instance]=await Promise.all([read('seo/head'),read('config'),read('/platform-instance.json',true)]);
    const configured=cfg.branding||cfg.platform||{};
    const b={...(head.brand||{}),...(instance.branding||{}),...configured},seo=head.seo||cfg.seo||{};
    if((!b.name||b.name==='PLATFORM')&&instance.branding?.name&&(!configured.name||configured.name==='PLATFORM'))b.name=instance.branding.name;
    const color=/^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i.test(b.primary_color||'')?b.primary_color:'#2f6df6';
    const brand={name:String(b.name||'PLATFORM'),icon:String(b.icon??'★'),logo_url:safeURL(b.logo_url||''),favicon_url:safeURL(b.favicon_url||''),tagline:String(b.tagline||''),primary_color:color,support_email:String(b.support_email||''),seo};
    window.PlatformBrand=brand;window.UADAVBrand=brand;
    window.PlatformModules={...defaults};
    const flags={...(head.modules||{}),...(cfg.modules||{})};
    for(const key of Object.keys(defaults)) if(typeof flags[key]==='boolean') window.PlatformModules[key]=flags[key];
    for(const name of ['--platform-primary','--brand-primary','--accent','--blue']) document.documentElement.style.setProperty(name,color);
    up('[data-brand-name]',null,brand.name);up('[data-brand-icon]',null,brand.icon);up('[data-brand-full]',null,[brand.icon,brand.name].filter(Boolean).join(' '));
    if(/^UADAV STREAM$/i.test(brand.name.replace(/^★\s*/,''))){document.querySelectorAll('.brand,[data-brand-full]').forEach(el=>{el.classList.add('uadav-wordmark');const star=document.createElement('span');star.dataset.brandIcon='';star.textContent='★';const name=document.createElement('span');name.dataset.brandName='';name.textContent='UADAV STREAM';if(el.id==='shellBrand'){star.setAttribute('aria-hidden','true');const stream=document.createElement('span');stream.className='shell-brand-stream';stream.textContent='STREAM';name.replaceChildren(document.createTextNode('UADAV '),stream)}el.replaceChildren(star,name)})}
    if(brand.logo_url)up('[data-brand-logo]','src',brand.logo_url);
    if(seo.title)document.title=seo.title;
    meta('description',seo.description);meta('keywords',seo.keywords);
    meta('google-site-verification',seo.google_site_verification);meta('msvalidate.01',seo.msvalidate_01);
    meta('og:title',seo.title,true);meta('og:description',seo.description,true);meta('og:image',seo.og_image,true);
    link('icon',brand.favicon_url);
    const origin=seo.canonical_origin&&safeURL(seo.canonical_origin);
    if(origin)link('canonical',new URL(location.pathname+location.search,origin).href);
    document.dispatchEvent(new CustomEvent('platformbrand',{detail:brand}));
    document.dispatchEvent(new CustomEvent('platformmodules',{detail:window.PlatformModules}));
    if(disabled(pageKey(location.pathname))) { unavailable(brand); return; }
    applyNavigation();
    // Views insert links asynchronously. Observe inserted elements, not our own attributes.
    const observer=new MutationObserver(entries => {
      if(entries.some(entry=>entry.addedNodes.length))applyNavigation();
    });
    observer.observe(document.body,{childList:true,subtree:true});
  }
  window.PlatformBrandReady = document.readyState==='loading'
    ? new Promise(resolve=>document.addEventListener('DOMContentLoaded',()=>resolve(boot()),{once:true}))
    : boot();
})();
