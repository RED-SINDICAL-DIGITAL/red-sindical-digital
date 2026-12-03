'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict');
const {FIELD,select:pick}=require('../uadav-landing-live.js');
const select=(config,now)=>pick(config,now,{live:true,radios:true});
const settings=(...rows)=>({[FIELD]:rows});
const now=Date.parse('2026-12-03T21:15:00Z');
const row=(changes={})=>({kind:'artist',source:'youtube',video_id:'ABCDEFGHIJK',title:'Artista de prueba',approved:true,confirmed:true,starts_at:'2026-12-03T18:00:00-03:00',ends_at:'2026-12-03T18:30:00-03:00',...changes});
test('no manual spot means no first-row label despite automatic live flags',()=>{
 for(const config of [null,{},settings(),{senales_oficiales:[{principal:true,is_live:true}],discovered:[{detected_at:'2026-12-03T21:14:00Z'}]},settings(row({approved:false})),settings(row({confirmed:false})),settings(row({approved:'true'})),settings(row({confirmed:undefined})),settings(row({kind:undefined}))])assert.equal(select(config,now),null);
});
test('manual official signal wins over a newer agreed artist or radio',()=>{
 const official=row({kind:'uadav',title:'Canal oficial de prueba'});
 const artist=row({starts_at:'2026-12-03T21:10:00Z'});
 const radio=row({kind:'radio',source:'radio',radio_id:'RADIO_1',title:'Radio de prueba'});
 assert.equal(select(settings(artist,official),now).title,official.title);
 assert.equal(select(settings(artist),now).title,artist.title);
 assert.equal(select(settings(radio,official),now).title,official.title);
 assert.equal(select(settings(radio),now).href,'/app.html?view=%2Fradio.html%3Fid%3DRADIO_1');
});
test('signal goes visible at start and hidden at exact end, using Argentina offset',()=>{
 const slot=settings(row());
 assert.equal(select(slot,Date.parse('2026-12-03T20:59:59Z')),null);
 assert.equal(select(slot,Date.parse('2026-12-03T21:00:00Z')).href,'/app.html?view=%2Freproducir.html%3Fv%3DABCDEFGHIJK');
 assert.equal(select(slot,Date.parse('2026-12-03T21:30:00Z')),null);
 assert.equal(select(slot,NaN),null);
 const official=row({kind:'uadav',ends_at:'2026-12-03T21:10:00Z'});
 assert.equal(select(settings(official,row()),now).kind,'artist');
});
test('invalid protocol, unsupported source, identifiers and times cannot become links',()=>{
 for(const bad of [{video_id:'https://example.invalid'},{video_id:'ABCDEFGHIJK '},{source:'m3u8'},{source:'radio',kind:'radio',radio_id:'../danger'},{source:'radio',radio_id:'RADIO_1'},{kind:'radio'},{starts_at:'2026-12-03T18:00:00'},{starts_at:'2026-02-30T10:00:00Z'},{starts_at:'2026-12-03T24:00:00Z'},{ends_at:'2026-12-03T20:59:00Z'},{starts_at:'not-a-date'},{title:''}])assert.equal(select(settings(row(bad)),now),null);
 assert.equal(select(settings(row({href:'https://example.invalid'})),now).href,'/app.html?view=%2Freproducir.html%3Fv%3DABCDEFGHIJK');
});

const admin=require('../uadav-landing-live-admin.js');
function mockedEditor({dirty=true,checked=true,allowed=true,start='2026-12-03T18:00'}={}){
 const make=(values={})=>({querySelector(sel){
  const key=sel.match(/field="([^"]+)"/)[1];
  const val=values[key];
  return typeof val==='boolean'?{checked:val}:{value:val||''};
 }});
 return {dataset:{liveDirty:String(dirty)},querySelectorAll:()=>[make({source:'youtube',title:'UADAV de prueba',ref:'ABCDEFGHIJK',starts:start,ends:'2026-12-03T18:30',approved:allowed,confirmed:checked}),make({kind:'artist'})]};
}
test('Admin capture is inert if untouched and preserves existing outer settings when changed',()=>{
 const config={landing_page:{version:1,values:{hero_1:'Mantener'}},another:'sin cambios'};
 assert.equal(admin.capture(mockedEditor({dirty:false}),config),config);
 const draft=admin.capture(mockedEditor(),config);
 assert.equal(draft.landing_page,config.landing_page);
 assert.equal(draft.another,config.another);
 assert.equal(draft[FIELD][0].starts_at,'2026-12-03T21:00:00.000Z');
 assert.equal(select(draft,now).kind,'uadav');
 assert.equal(admin.validate(mockedEditor()),undefined);
});
test('confirmed Admin draft rejects missing approval or invalid calendar dates',()=>{
 assert.throws(()=>admin.validate(mockedEditor({allowed:false})),/autorización/);
 assert.throws(()=>admin.validate(mockedEditor({start:'2026-02-30T18:00'})),/horarios/);
 assert.equal(admin.validate(mockedEditor({allowed:false,checked:false})),undefined);
});

test('public visibility must explicitly authorize En vivo and independent radio access',()=>{
 const official=row({kind:'uadav'}),radio=row({kind:'radio',source:'radio',radio_id:'TEST_RADIO'});
 for(const flags of [null,{}, {live:false,radios:true},{live:'true',radios:true}])assert.equal(pick(settings(official,radio),now,flags),null);
 assert.equal(pick(settings(radio),now,{live:true,radios:false}),null);
 assert.equal(pick(settings(radio),now,{live:true}),null);
 assert.equal(pick(settings(official),now,{live:true,radios:false}).kind,'uadav');
});
