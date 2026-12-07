const test=require('node:test'),assert=require('node:assert/strict');
const home=require('../uadav-home-banners.js'),delivery=require('../uadav-commercial-delivery.js');
const policyFixture={id:'QA-fixture',entity_id:'QA-fixture',entity_type:'brand',label:'Publicidad',placement:'infeed',banner_slot:'infeed',starts_at:'2020-01-01',ends_at:'2040-01-01',creative_image_url:'https://fixtures.invalid/campaign.jpg',creative_target_url:'https://fixtures.invalid/campaign'};
test('public campaign delivery requires a versioned, no-cache response and omits browser credentials',async()=>{
 const previous=global.fetch,seen=[];
 try{
  global.fetch=async (url,opts)=>{seen.push({url,opts});return new Response(JSON.stringify([policyFixture]),{headers:seen.length===1?{}:{'X-UADAV-Campaign-Delivery':'territory-v1'}})};
  assert.deepEqual(await delivery.load('https://qa.invalid/api/'),[]);
  assert.deepEqual(await delivery.load('https://qa.invalid/api/'),[policyFixture]);
  for(const x of seen){assert.equal(x.opts.credentials,'omit');assert.equal(x.opts.cache,'no-store');assert.equal(new URL(x.url).searchParams.get('delivery'),'territory-v1')}
 }finally{global.fetch=previous}
});
test('a campaign cannot replace a real general banner or an explicitly disabled space',()=>{
 const mount=home.mount, doc={querySelectorAll:()=>[]},calls=[],general={image_url:'https://fixtures.invalid/general.jpg'},disabled={...general,active:false},placeholder={image_url:'https://fixtures.invalid/assets/editorial/espacio-publicidad.svg'};
 try{
  home.mount=(...args)=>calls.push(args);
  for(const [saved,expect] of [[general,general.image_url],[disabled,disabled.image_url],[placeholder,policyFixture.creative_image_url]]){
   const config={infeed:saved};delivery.mountHome([policyFixture],config,doc);
   assert.equal(calls.at(-1)[0].infeed.image_url,expect);
   assert.equal(calls.at(-1)[2],config);
  }
 }finally{home.mount=mount}
});
test('returning from browser history discards territorial delivery until refreshed',async()=>{
 const ev=new EventTarget(),ticks=()=>new Promise(r=>setImmediate(r)),seen=[];
 const env={document:new EventTarget(),setTimeout,clearTimeout,setInterval,clearInterval,addEventListener:ev.addEventListener.bind(ev),removeEventListener:ev.removeEventListener.bind(ev)};
 let selected=[policyFixture],calls=0;
 const stop=delivery.watch('https://qa.invalid/',x=>seen.push(x.map(i=>i.id)),{env,load:async()=>{calls++;return selected}});
 try{
  await ticks();assert.deepEqual(seen.at(-1),['QA-fixture']);
  const fire=type=>{const event=new Event(type);Object.defineProperty(event,'persisted',{value:true});ev.dispatchEvent(event)};
  fire('pagehide');assert.deepEqual(seen.at(-1),[]);selected=[];fire('pageshow');await ticks();assert.deepEqual(seen.at(-1),[]);assert.equal(calls,2);
 }finally{stop()}
});
