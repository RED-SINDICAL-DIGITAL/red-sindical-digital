((root,factory)=>{
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./uadav-landing-live.js'));
 else if(root.UADAVLandingLive)root.UADAVLandingLiveAdmin=factory(root.UADAVLandingLive);
})(typeof globalThis==='object'?globalThis:this,live=>{
 'use strict';
 const rows=host=>[...host.querySelectorAll('[data-live-spot]')];
 const get=(host,id)=>host.querySelector('[data-spot-field="'+id+'"]');
 const dateField=value=>{
  if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))return '';
  const iso=value+':00-03:00',parsed=Date.parse(iso);
  return Number.isFinite(parsed)&&dateValue(iso)===value?new Date(parsed).toISOString():'';
 };
 const dateValue=value=>{
  const parsed=Date.parse(value);
  return Number.isFinite(parsed)?new Date(parsed-3*3600e3).toISOString().slice(0,16):'';
 };
 function readSlot(node,index){
  const val=key=>get(node,key).value.trim();
  const kind=index?val('kind'):'uadav',source=index?(kind==='radio'?'radio':'youtube'):val('source');
  const title=val('title'),ref=val('ref'),start=val('starts'),end=val('ends');
  const approved=get(node,'approved').checked===true,confirmed=get(node,'confirmed').checked===true;
  if(!title&&!ref&&!start&&!end&&!approved&&!confirmed)return null;
  return {kind,source,title,[source==='radio'?'radio_id':'video_id']:ref,starts_at:dateField(start),ends_at:dateField(end),approved,confirmed};
 }
 function read(host){
  return host?rows(host).map(readSlot):[];
 }
 function capture(host,config={}){
  if(!host||host.dataset.liveDirty!=='true')return config;
  const value=read(host);
  return {...config,[live.FIELD]:value.some(Boolean)?value:[]};
 }
 function validate(host){
  for(const row of read(host)){
   if(!row?.confirmed)continue;
   if(!row.approved)throw Error('En vivo: antes de confirmar, marcá que tenés autorización.');
   if(!live.normalize(row))throw Error('En vivo: revisá título, identificador de la señal y horarios de inicio y fin.');
  }
 }
 function mount(host,config={}){
  if(!host)return;
  const doc=host.ownerDocument,past=live.slots(config);
  const el=(tag,body)=>{const n=doc.createElement(tag);if(body)n.textContent=body;return n;};
  host.replaceChildren();
  delete host.dataset.liveDirty;
  const group=el('details'),intro=el('p','Solo se muestra si confirmás una señal autorizada y está dentro de su horario (hora argentina). UADAV tiene prioridad. Si no hay una señal confirmada, no aparece el espacio.');
  group.append(el('summary','En vivo en la portada'),intro);
  for(const [i,label]of ['Señal oficial de UADAV','Artista o radio acordada'].entries()){
   const data=past[i]||{},frame=el('fieldset');frame.dataset.liveSpot=String(i);frame.className='form-grid';
   frame.append(el('legend',label));
   const control=(key,title,type,value,options)=>{
    const field=el('label',title),input=el(options?'select':'input');field.className='field';input.className='input';input.dataset.spotField=key;
    if(options)for(const [v,t]of options){const option=el('option',t);option.value=v;input.append(option)}else input.type=type;
    if(type==='checkbox')input.checked=value===true;else input.value=value||'';
    if(key==='title')input.maxLength=100;
    field.append(input);frame.append(field);
    return {field,input};
   };
   const choice=i
    ?control('kind','Quién transmite','',data.kind||'artist',[['artist','Artista acordado'],['radio','Radio acordada']])
    :control('source','Tipo de señal','',data.source||'youtube',[['youtube','Video de YouTube'],['radio','Radio del directorio']]);
   control('title','Título que verá el público','text',data.title);
   const ref=control('ref','', 'text',data.video_id||data.radio_id);
   const hint=el('small');ref.field.prepend(hint);
   function syncRef(){
    const radio=choice.input.value==='radio';
    hint.textContent=radio?'ID de la radio del directorio':'ID exacto del video de YouTube (11 caracteres)';
    ref.input.placeholder=radio?'Ej. RADIO_12':'Ej. ABCDEFGHIJK';
    ref.input.maxLength=radio?100:11;
   }
   syncRef();
   choice.input.addEventListener('change',()=>{ref.input.value='';syncRef()});
   control('starts','Inicio (Argentina)','datetime-local',dateValue(data.starts_at));
   control('ends','Fin (Argentina)','datetime-local',dateValue(data.ends_at));
   control('approved','Tengo autorización para mostrar esta señal','checkbox',data.approved);
   control('confirmed','Confirmar publicación solo dentro de la franja','checkbox',data.confirmed);
   const clear=el('button','Limpiar este espacio');clear.type='button';clear.className='btn btn-secondary';
   clear.addEventListener('click',()=>{for(const input of frame.querySelectorAll('input'))if(input.type==='checkbox')input.checked=false;else input.value='';host.dataset.liveDirty='true';});
   frame.append(clear);group.append(frame);
  }
  for(const event of ['input','change'])group.addEventListener(event,()=>{host.dataset.liveDirty='true';});
  if(past.some(Boolean))group.open=true;
  host.append(group);
 }
 return {capture,validate,mount};
});
