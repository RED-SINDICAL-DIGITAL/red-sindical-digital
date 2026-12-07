(function(root){'use strict';
function safeHTTPS(value){try{const u=new URL(String(value||''));return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return''}}
function bannerModel(value){if(!value||typeof value!=='object'||Array.isArray(value)||value.activo===false||value.active===false)return null;
// Regional campaigns require their own audience resolver; never broaden them here.
if(value.provincia||value.province||value.ciudad||value.city||value.pais||value.country||value.targeting||value.segmentacion)return null;
const image=safeHTTPS(value.image_url),target=value.target_url?safeHTTPS(value.target_url):'';
if(!image||(value.target_url&&!target))return null;
return{image,target,placeholder:new URL(image).pathname==='/assets/editorial/espacio-publicidad.svg'};
}
function mount(config,doc,fallback,onlySlot){doc=doc||root.document;const anchors={top:'worldsSection',infeed:'artistsSection',footer:'siteFooter'};
for(const slot of Object.keys(anchors)){if(onlySlot&&onlySlot!==slot)continue;const existing=doc.getElementById('homeBanner-'+slot),model=bannerModel(config?.[slot]),anchor=doc.getElementById('homeAdAnchor-'+slot)||doc.getElementById(anchors[slot]),signature=model?JSON.stringify(model):'';if(existing&&existing.dataset.bannerSignature===signature&&model&&anchor)continue;existing?.remove();if(!model||!anchor)continue;
const section=doc.createElement('aside');section.id='homeBanner-'+slot;section.dataset.bannerSignature=signature;section.className='homeBanner shell';section.setAttribute('data-placeholder',String(model.placeholder));section.setAttribute('aria-label','Publicidad');
const label=doc.createElement('small');label.textContent=model.placeholder?'PUBLICIDAD · ESPACIO DISPONIBLE':'PUBLICIDAD';section.appendChild(label);
if(model.placeholder){const link=doc.createElement('a');link.href=model.target||'/consultar-publicidad.html';link.className='placement-promo';link.setAttribute('aria-label','Consultar espacios publicitarios en UADAV STREAM');const copy=doc.createElement('span');const brand=doc.createElement('span');brand.className='ad-brand';brand.textContent='★ UADAV STREAM · SANTA FE';const title=doc.createElement('strong');title.textContent='Tu marca puede estar acá.';const caption=doc.createElement('span');caption.className='ad-caption';caption.textContent='Conectá con artistas, público y nuevas oportunidades.';const cta=doc.createElement('span');cta.className='ad-cta';cta.textContent='Consultar espacios →';copy.append(brand,title,caption);link.append(copy,cta);section.append(link);anchor.before(section);continue}
const image=doc.createElement('img');image.src=model.image;image.alt=model.placeholder?'Tu marca puede estar acá. Espacio publicitario disponible.':'Publicidad';image.loading=slot==='top'?'eager':'lazy';if(slot==='top')image.fetchPriority='high';image.decoding='async';image.addEventListener('error',()=>{if(!section.isConnected)return;section.remove();const original=fallback?.[slot];if(bannerModel(original))mount({[slot]:original},doc,null,slot)},{once:true});
if(model.target){const link=doc.createElement('a');link.href=model.target;link.target='_blank';link.rel='noopener noreferrer';link.appendChild(image);section.appendChild(link)}else section.appendChild(image);
anchor.before(section);
}}
root.UADAVHomeBanners={safeHTTPS,bannerModel,mount};if(typeof module==='object'&&module.exports)module.exports=root.UADAVHomeBanners;
})(typeof window==='object'?window:globalThis);
