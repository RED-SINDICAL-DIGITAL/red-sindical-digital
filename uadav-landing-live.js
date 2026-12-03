((root,factory)=>{
 const contract=factory();
 if(typeof module==='object'&&module.exports)module.exports=contract;
 else root.UADAVLandingLive=contract;
})(typeof globalThis==='object'?globalThis:this,()=>{
 'use strict';
 const FIELD='landing_live_spots';
 const kinds=new Set(['uadav','artist','radio']);
 function instant(value){
  if(typeof value!=='string')return NaN;
  const parts=value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{3})?)?(Z|[+-](?:0\d|1[0-4]):[0-5]\d)$/);
  if(!parts)return NaN;
  const [,year,month,day,hour,minute,seconds]=parts.map((v,i)=>i>0&&i<7?Number(v||0):v);
  if(year<2000||month<1||month>12||day<1||day>new Date(Date.UTC(year,month,0)).getUTCDate()||hour>23||minute>59||seconds>59)return NaN;
  return Date.parse(value);
 }
 function normalize(row){
  if(!row||typeof row!=='object'||!kinds.has(row.kind)||row.approved!==true||row.confirmed!==true)return null;
  const title=typeof row.title==='string'?row.title.trim():'';
  if(!title||title.length>100)return null;
  const startsAt=instant(row.starts_at),endsAt=instant(row.ends_at);
  if(!Number.isFinite(startsAt)||!Number.isFinite(endsAt)||startsAt>=endsAt)return null;
  let href;
  if(row.source==='youtube'&&row.kind!=='radio'&&typeof row.video_id==='string'&&/^[A-Za-z0-9_-]{11}$/.test(row.video_id)){
   href='/app.html?view='+encodeURIComponent('/reproducir.html?v='+row.video_id);
  }else if(row.source==='radio'&&row.kind!=='artist'&&typeof row.radio_id==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(row.radio_id)){
   href='/app.html?view='+encodeURIComponent('/radio.html?id='+row.radio_id);
  }else return null;
  return {kind:row.kind,source:row.source,title,startsAt,endsAt,href};
 }
 function slots(config){
  const rows=Array.isArray(config?.[FIELD])?config[FIELD].slice(0,2):[];
  return [rows.find(row=>row?.kind==='uadav')||null,rows.find(row=>row?.kind==='artist'||row?.kind==='radio')||null];
 }
 function select(config,now=Date.now(),visibility){
  if(visibility?.live!==true||!Number.isFinite(now)||!Array.isArray(config?.[FIELD]))return null;
  const eligible=slots(config).map(normalize).filter(row=>row&&(row.source!=='radio'||visibility.radios===true)&&row.startsAt<=now&&now<row.endsAt);
  eligible.sort((a,b)=>Number(b.kind==='uadav')-Number(a.kind==='uadav')||b.startsAt-a.startsAt);
  return eligible[0]||null;
 }
 return Object.freeze({FIELD,slots,normalize,select});
});
