(function(root){
 'use strict';
 const WEEK=7*24*60*60*1000,ARGENTINA_MONDAY=(4*24+3)*60*60*1000;
 function rotate(items,now=Date.now()){
  if(items.length<2)return items.slice();
  const week=Math.floor((now-ARGENTINA_MONDAY)/WEEK),offset=((week%items.length)+items.length)%items.length;
  return items.slice(offset).concat(items.slice(0,offset));
 }
 function parseIds(value){return [...new Set(String(value||'').split(',').map(x=>x.trim()).filter(x=>/^[\w-]{1,80}$/.test(x)))].slice(0,4);}
 const norm=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 const invalidStatus=new Set(['suspendido','bloqueado','oculto','pendiente','borrador','reclamado','rechazado','eliminado']);
 function eligible(record,id,provinceOf){
  if(!record||record.visible!==true||String(record.id)!==id||invalidStatus.has(norm(record.estado)))return null;
  if(record.pais&&!['argentina','ar','arg'].includes(norm(record.pais)))return null;
  const province=provinceOf(record);
  if(!province||!/\b(musica|musico|musicos|cantante|cantantes|canto|banda|bandas|folclore|folklore|tango|cumbia|cuarteto|dj|orquesta|coro)\b/.test(norm(record.rubro)))return null;
  const name=String(record.nombre_artistico||record.nombre||'').trim().slice(0,80);
  return name&&name.toLowerCase()!=='artista'?{id,name,province}:null;
 }
 const doc=root.document,track=()=>doc?.getElementById('cineArtsTrack');
 let signature='',revision=0,inFlight;
 function profileCard(artist){
  const card=doc.createElement('a'),kind=doc.createElement('span'),title=doc.createElement('strong');
  card.className='cinema-thumb cinema-channel-card cinema-channel-profile';
  card.setAttribute('data-music-profile','');card.setAttribute('data-enter','');
  card.href='/app.html?view='+encodeURIComponent('/artista.html?id='+encodeURIComponent(artist.id));
  card.setAttribute('aria-label',artist.name+', ver perfil artístico en UADAV Stream');
  kind.className='cinema-channel-type';kind.textContent='PERFIL EN UADAV STREAM · '+artist.province.toUpperCase();
  title.textContent=artist.name;card.append(kind,title);return card;
 }
 function sync(apiBase,value,enabled){
  const rail=track(),provinceOf=root.UADAVArtistRegions?.artistProvince;
  const ids=apiBase&&enabled&&provinceOf?parseIds(value):[],next=ids.join(',');
  if(!rail||next===signature)return;
  signature=next;
  const mine=++revision;
  inFlight?.abort();
  rail.querySelectorAll('[data-music-profile]').forEach(card=>card.remove());
  if(!ids.length)return;
  inFlight=new AbortController();
  const signal=inFlight.signal,timer=setTimeout(()=>inFlight?.signal===signal&&inFlight.abort(),7500);
  Promise.all(rotate(ids).map(async id=>{
   try{
    const response=await fetch(apiBase+'public/artista?id='+encodeURIComponent(id),{credentials:'omit',cache:'no-store',signal});
    if(!response.ok)return null;
    const parsed=await response.json();
    return eligible(parsed?.data||parsed,id,provinceOf);
   }catch{return null;}
  })).then(entries=>{
   if(mine!==revision)return;
   const anchor=rail.querySelector('[data-music-source]');
   for(const artist of entries.filter(Boolean))rail.insertBefore(profileCard(artist),anchor);
  }).finally(()=>clearTimeout(timer));
 }
 if(track()){
  const rail=track(),anchor=rail.querySelector('.cinema-music-genre');
  for(const card of rotate([...rail.querySelectorAll('[data-music-source]')]))rail.insertBefore(card,anchor);
 }
 const api={rotate,parseIds,eligible,sync};root.UADAVLandingMusic=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof window==='object'?window:globalThis);
