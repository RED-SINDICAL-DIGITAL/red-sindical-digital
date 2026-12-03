(function(root){
 'use strict';
 const doc=root.document;
 const ids=value=>[...new Set(String(value||'').split(',').map(v=>v.trim()).filter(v=>/^[\w-]{1,80}$/.test(v)))].slice(0,4);
 const denied=/^(suspendido|bloqueado|oculto|pendiente|borrador|reclamado|rechazado|eliminado)$/i;
 const photoHosts=new Set(['yt3.ggpht.com','yt3.googleusercontent.com','i.ytimg.com']);
 function safePhoto(value,origin){
  const raw=String(value||'').trim();
  if(/^\/assets\/[\w.\/-]+$/i.test(raw)&&!raw.split('/').includes('..'))return raw;
  try{const u=new URL(raw);if(u.protocol==='https:'&&!u.username&&!u.password&&(u.origin===origin||photoHosts.has(u.hostname)))return u.href;}catch{}
  return '';
 }
 function profile(row,id,origin,provinceOf){
  if(!row||row.visible!==true||id!==String(row.id)||denied.test(String(row.estado||'').trim()))return null;
  if(row.pais&&!/^(argentina|ar|arg)$/i.test(String(row.pais).trim()))return null;
  const name=String(row.nombre_artistico||row.nombre||'').trim().slice(0,80);
  const genre=String(row.genero||row.genre||row.rubro||'').trim().slice(0,45);
  const photo=safePhoto(row.foto,origin),province=provinceOf(row);
  return name&&genre&&photo&&province?{id,name,genre,photo,province}:null;
 }
 let current='',version=0,controller;
 function loadPhoto(src){
  return new Promise(resolve=>{
   const img=new Image();img.alt='';img.referrerPolicy='no-referrer';
   const finish=result=>{clearTimeout(timer);img.onload=img.onerror=null;resolve(result)};
   const timer=setTimeout(()=>finish(null),3200);
   img.onload=()=>img.naturalWidth>=72?finish(img):finish(null);
   img.onerror=()=>finish(null);img.src=src;
  });
 }
 function card(artist,img){
  const el=doc.createElement('a'),name=doc.createElement('strong'),p=doc.createElement('span');
  el.className='scene-performer';el.setAttribute('data-enter','');
  el.href='/app.html?view='+encodeURIComponent('/artista.html?id='+encodeURIComponent(artist.id));
  name.textContent=artist.name;p.textContent=artist.province;el.append(img,name,p);return el;
 }
 function sync(base,value,enabled){
  const section=doc?.getElementById('scenePerformers'),track=doc?.getElementById('scenePerformerTrack'),prov=root.UADAVArtistRegions?.artistProvince;
  const requested=base&&enabled&&prov?ids(value):[],next=requested.join(',');
  if(!section||!track||next===current)return;
  current=next;const mine=++version;controller?.abort();track.replaceChildren();section.hidden=true;
  if(!requested.length)return;
  controller=new AbortController();const signal=controller.signal;
  const timer=setTimeout(()=>controller?.signal===signal&&controller.abort(),6500);
  Promise.all(requested.map(async id=>{
   try{
    const r=await fetch(base+'public/artista?id='+encodeURIComponent(id),{signal,credentials:'omit',cache:'no-store'});
    if(!r.ok)return null;
    const json=await r.json(),selected=profile(json?.data||json,id,root.location.origin,prov);
    if(!selected)return null;
    const img=await loadPhoto(selected.photo);
    return img?{selected,img}:null;
   }catch{return null;}
  })).then(items=>{
   if(mine!==version)return;
   for(const [genre,group]of MapSet(items.filter(Boolean))){
    const col=doc.createElement('section'),label=doc.createElement('h3'),displays=doc.createElement('div');
    col.className='scene-performer-group';label.textContent=genre;displays.className='scene-performer-set';
    for(const {selected,img}of group)displays.append(card(selected,img));
    col.append(label,displays);track.append(col);
   }
   section.hidden=!track.children.length;
  }).finally(()=>clearTimeout(timer));
 }
 function MapSet(items){
  const groups=new Map();
  for(const item of items){const key=item.selected.genre;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(item);}
  return groups;
 }
 const api={ids,safePhoto,profile,sync};root.UADAVLandingScene=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof window==='object'?window:globalThis);
