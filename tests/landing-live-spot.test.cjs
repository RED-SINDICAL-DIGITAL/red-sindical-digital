'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {create}=require('../uadav-landing-live-spot.js');
const clockZero=Date.parse('2026-12-03T20:00:00.000Z');
const iso=minutes=>new Date(clockZero+minutes*60e3).toISOString();
const id=process.env.STAGE_QA_VIDEO_ID||'ABCDEFGHIJK';
const flags={live:true,radios:true};
const liveRow=(changes={})=>({kind:'artist',source:'youtube',video_id:id,title:'Señal de prueba · no oficial',approved:true,confirmed:true,starts_at:iso(0),ends_at:iso(30),...changes});
function harness(){
 let now=clockZero,task=null;
 const element=(tag)=>({tag,attrs:{},children:[],hidden:true,setAttribute(k,v){this.attrs[k]=v;},removeAttribute(k){delete this.attrs[k];},replaceChildren(...x){this.children=x;},get firstChild(){return this.children[0]||null;}});
 const host=element('section'),events={},doc={getElementById:k=>k==='landingManualLive'?host:null,createElement:element,addEventListener:(k,v)=>{events[k]=v;}};
 const widget=create(doc,()=>now,(fn,ms)=>(task={fn,time:now+ms}),()=>{task=null;});
 const tick=minutes=>{now=clockZero+minutes*60e3;if(task&&task.time<=now)task.fn();};
 return {host,widget,events,tick};
}
test('hidden by default and whenever master publication switch is false, including configured test sources',()=>{
 const h=harness();h.widget.sync({},flags);assert.equal(h.host.hidden,true);assert.equal(h.host.firstChild,null);
 h.widget.sync({landing_live_spots:[liveRow()]},{live:false,radios:true});assert.equal(h.host.hidden,true);
 h.widget.sync({landing_live_spots:[liveRow()]},null);assert.equal(h.host.firstChild,null);
});
test('confirmed alternate renders literal title and internal route, then yields to official and expires',()=>{
 const h=harness(),official=liveRow({kind:'uadav',title:'Señal oficial simulada',starts_at:iso(10),ends_at:iso(20)});
 h.widget.sync({landing_live_spots:[official,liveRow()]},flags);
 assert.equal(h.host.hidden,false);
 assert.equal(h.host.children[1].textContent,'Señal de prueba · no oficial');
 assert.equal(h.host.children[2].attrs.href,'/app.html?view='+encodeURIComponent('/reproducir.html?v='+id));
 h.tick(10);assert.equal(h.host.children[1].textContent,'Señal oficial simulada');
 h.tick(20);assert.equal(h.host.children[1].textContent,'Señal de prueba · no oficial');
 h.tick(30);assert.equal(h.host.hidden,true);assert.equal(h.host.children.length,0);
});
test('refresh removes a withdrawn authorization, and reopens only after a fresh permitted interval',()=>{
 const h=harness();
 h.widget.sync({landing_live_spots:[liveRow({starts_at:iso(5)})]},flags);assert.equal(h.host.hidden,true);
 h.tick(5);assert.equal(h.host.hidden,false);
 h.widget.sync({landing_live_spots:[liveRow({confirmed:false})]},flags);assert.equal(h.host.hidden,true);
 h.widget.sync({landing_live_spots:[liveRow({title:'<b>Mensaje literal</b>'})]},flags);
 assert.equal(h.host.children[1].textContent,'<b>Mensaje literal</b>');
 h.widget.sync({landing_live_spots:[liveRow()]},{live:false,radios:true});assert.equal(h.host.hidden,true);
});

test('the actual promo has one hidden live marker ahead of the ordinary shelves',()=>{
 const fs=require('node:fs'),path=require('node:path'),read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
 const page=read('promo.html'),runtime=read('uadav-landing-2026.js'),css=read('uadav-landing-live-spot.css');
 assert.equal((page.match(/id="landingManualLive"/g)||[]).length,1);
 assert.match(page,/<section id="landingManualLive"[^>]* hidden><\/section><div class="revista-pending-shelves" hidden>/);
 assert.ok(page.indexOf('/uadav-landing-live.js?')<page.indexOf('/uadav-landing-live-spot.js?'));
 assert.ok(page.indexOf('/uadav-landing-live-spot.js?')<page.indexOf('/uadav-landing-2026.js?'));
 assert.match(runtime,/sync\(document,liveConfig,visibilityKnown\?visibility:null\)/);
 assert.match(css,/landing-live-spot\[hidden\]\{display:none!important\}/);
});
