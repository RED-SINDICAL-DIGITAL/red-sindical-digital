(function(g){'use strict';
// Comparison only: keep this host recognizable in the staging build too.
const brandHost=['uadavstream','com','ar'].join('.');
const publicHosts=new Set([brandHost,'www.'+brandHost]);
function url(value,origin,allowRelative){
 const raw=String(value||'').trim();
 if(!raw||raw.startsWith('//')||raw.includes('\\'))return null;
 const relative=raw.startsWith('/');
 if(!relative&&!/^https?:[/][/]/i.test(raw)||relative&&!allowRelative)return null;
 try{const parsed=new URL(raw,origin);return ['http:','https:'].includes(parsed.protocol)&&!parsed.username&&!parsed.password?{raw,parsed,relative}:null}catch{return null}
}
function eventId(value,origin){
 const link=url(value,origin,true);
 if(!link||!link.relative&&link.parsed.origin!==origin&&!publicHosts.has(link.parsed.hostname)||!/^[/](?:evento|cartelera)(?:[.]html)?[/]?$/i.test(link.parsed.pathname))return '';
 return String(link.parsed.searchParams.get('id')||'').trim()
}
function draft(row,prior,origin){
 const title=String(row.title||'').trim(),image=String(row.image||'').trim(),destination=String(row.link||'').trim();
 const id=String(row.eventId||'').trim();
 if(!title)return {error:'Ingresá un título.'};
 if(image&&image!==String(prior?.image||'').trim()&&!url(image,origin,false))return {error:'La imagen debe empezar con https:// o http://, sin usuario ni contraseña.'};
 if(row.kind==='event'&&!id)return {error:'Elegí un evento para vincular el banner.'};
 const retained=prior&&eventId(prior.link,origin)===id&&id;
 const link=row.kind==='event'?(retained?prior.link:'/evento.html?id='+encodeURIComponent(id)):destination;
 if(link&&link!==prior?.link&&!url(link,origin,true))return {error:'El destino debe ser una ruta del sitio o una dirección https:// o http://.'};
 if(row.kind!=='event'&&eventId(link,origin))return {error:'Para un enlace a un evento de UADAV, elegí «Vinculado a un evento».'};
 return {slide:{...prior,title,image,link,description:String(row.description||'').trim(),button:String(row.button||'').trim()||'Conocer más',active:row.active!==false}};
}
function matches(expected,actual){if(!actual||expected.mode!==actual.mode||Number(expected.seconds)!==Number(actual.seconds)||!Array.isArray(actual.slides)||actual.slides.length!==expected.slides.length)return false;
 const same=(a,b)=>['title','image','link','description','button','active'].every(key=>a[key]===b?.[key]);
 return expected.slides.every((a,i)=>same(a||{},actual.slides[i]));
}
g.UADAVBannerEditor={url,eventId,draft,matches};
})(globalThis);
