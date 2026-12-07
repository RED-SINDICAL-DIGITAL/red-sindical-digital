(function(root){'use strict';
 const legal=value=>{try{const u=new URL(String(value||''));return u.protocol==='https:'&&!u.username&&!u.password&&!u.port?u.href:''}catch{return''}};
 const checked=new WeakMap();
 function mountPublic(host,id,read){
  if(!host||!id||typeof read!=='function')return;
  const revision=Symbol();checked.set(host,revision);host.querySelector('[data-artist-store]')?.remove();
  Promise.resolve().then(()=>read('public/artist-store?artist_id='+encodeURIComponent(id))).then(d=>{
    if(!host.isConnected||checked.get(host)!==revision||d?.enabled!==true)return;
    const href=legal(d.url);if(!href)return;
    const a=host.ownerDocument.createElement('a');a.className='btn';a.href=href;a.target='_blank';a.rel='noopener noreferrer nofollow';a.dataset.artistStore='true';a.textContent='Tienda';a.setAttribute('aria-label','Tienda del artista (sitio externo)');host.append(a);
  }).catch(()=>{});
 }
 function add(doc,host,tag,text){const e=doc.createElement(tag);if(text)e.textContent=text;host.append(e);return e}
 async function mountEditor(host,request){
  if(!host||typeof request!=='function')return;
  const version=Symbol();checked.set(host,version);host.querySelector('[data-artist-store-editor]')?.remove();
  const still=()=>host.isConnected&&checked.get(host)===version;
  let row;try{row=await request()}catch{return}if(!still()||!Number.isInteger(row?.revision))return;
  const d=host.ownerDocument,box=add(d,host,'section');box.className='section';box.dataset.artistStoreEditor='';
  add(d,box,'h2','Mi tienda');add(d,box,'p','Agregá el enlace a tu tienda externa. UADAV no procesa compras ni cobros.');
  const field=add(d,box,'label','Enlace de la tienda (HTTPS)');field.htmlFor='artistStoreURL';const input=add(d,box,'input');input.id='artistStoreURL';input.type='url';input.placeholder='https://…';input.maxLength=1500;input.value=row.url||'';
  const mark=add(d,box,'p'),label=add(d,mark,'label'),on=add(d,label,'input');on.type='checkbox';on.checked=row.enabled===true;label.append(' Mostrar Tienda en mi perfil público');
  const button=add(d,box,'button','Guardar tienda');button.type='button';button.className='btn';const status=add(d,box,'p',on.checked?'Tienda visible en el perfil.':'Tienda oculta en el perfil.');status.setAttribute('role','status');
  let busy=false;button.addEventListener('click',async()=>{
   if(!still()||busy)return;const url=input.value.trim();if((on.checked||url)&&!legal(url)){status.textContent='Ingresá un enlace HTTPS válido.';return}
   busy=true;button.disabled=on.disabled=input.disabled=true;status.textContent='Guardando…';
   try{const r=await request({url,enabled:on.checked,revision:row.revision});if(!still())return;if(r?.success!==true||!Number.isInteger(r.revision))throw Error('No se confirmó el guardado. Volvé a abrir la sección antes de reintentar.');row=r;input.value=r.url||'';on.checked=r.enabled===true;status.textContent=on.checked?'Tienda visible en el perfil.':'Tienda oculta en el perfil.'}
   catch(e){if(still())status.textContent=e?.message||'No se confirmó el guardado.'}
   finally{busy=false;if(still())button.disabled=on.disabled=input.disabled=false}
  });
 }
 root.UADAVArtistStore={mountPublic,mountEditor};
})(window);
